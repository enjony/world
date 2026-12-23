import { siteOf } from "./landmark-sites";
import type { BufferGeometry } from "three";
import { act, el } from "./elements";
import { project, px, distance, wings, type Point } from "./survey";
import { type Journey } from "./journey";
import type { World } from "./world";
import { CampusCamera, drawingPitch, drawingYaw, north } from "./campus/camera";
import {
  byOwner,
  byPlace,
  groundSpot,
  parts,
  topics,
  viewpoints,
  type Entry,
  type Viewpoint,
  landmarks,
} from "./campus/catalog";
import { Directory } from "./campus/directory";
import { Labels } from "./campus/labels";
import type { campusModel, Layers } from "./campus/model";

const mapKeys = [
  "mode",
  "place",
  "gate",
  "building",
  "angle",
  "view",
  "topic",
  "trees",
  "cut",
  "labels",
  "point",
  "tour",
  "drawing",
];
export function cleanMapURL(query: URLSearchParams) {
  for (const key of mapKeys) query.delete(key);
}
export class Atlas {
  active = false;
  dirty = true;
  // A newer choice or gesture cancels a slow drawing request. A resize,
  // restored tab, route redraw or end of a drag does not change that choice.
  revision = 0;
  selected?: Entry;
  private view = new CampusCamera();
  private layers: Layers = { color: false, trees: true, cut: false, labels: true };
  private list: Directory;
  private labels: Labels;
  private sheet = false;
  private panMode = false;
  private direct = false;
  private detail?: ReturnType<typeof campusModel>;
  private line?: Point[];
  private shots: Viewpoint[] = [];
  private shot = 0;
  private touched = false;
  private settle?: ReturnType<typeof setTimeout>;
  private moving = false;
  private canvas = el<HTMLCanvasElement>("#scene");
  private angle = el<HTMLSelectElement>("#angles");

  constructor(
    private journey: Journey,
    private requestFrame: () => void,
  ) {
    this.labels = new Labels(journey, (p) => this.select(p));
    this.list = new Directory(
      journey,
      (p) => this.select(p),
      (id) => this.topic(id),
    );
    this.angle.onchange = () => {
      this.shot = this.angle.selectedIndex;
      this.revision++;
      this.focus();
    };
    window.addEventListener("pagehide", () => this.sync());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.sync();
      else if (this.active) this.resize();
    });
  }
  async prepare(
    world: World,
    small: boolean,
    initial?: typeof import("./campus/model"),
    mass?: BufferGeometry,
  ) {
    if (this.detail) return;
    const { campusModel } = initial ?? (await import("./campus/model"));
    this.detail = campusModel(
      world.land,
      world.trees,
      world.structures,
      small,
      world.landmarks,
      () => {
        if (this.active && !this.sheet) this.invalidate();
      },
      mass,
    );
  }
  route(line: Point[] | undefined) {
    if (this.active && this.line?.[0] !== line?.[0]) this.invalidate();
    this.line = line;
  }
  private invalidate() {
    this.dirty = true;
    this.requestFrame();
  }
  private adjust() {
    this.revision++;
    this.touched = true;
    this.moving = true;
    clearTimeout(this.settle);
    this.settle = setTimeout(() => {
      this.moving = false;
      if (this.active) {
        this.sync();
        this.invalidate();
      }
    }, 125);
    this.invalidate();
  }
  enter(query?: URLSearchParams) {
    this.active = true;
    this.direct = !!query;
    el("#game").hidden = true;
    el("#atlas").hidden = false;
    this.canvas.setAttribute("aria-label", "漳州校区三维模型");
    document.title = "漳州校区 · 校园全景 | 厦门大学";
    this.panMode = false;
    this.layers = {
      color: !query || query.get("mode") === "sandbox",
      trees: query?.get("trees") !== "0",
      cut: query?.get("cut") === "1",
      labels: query?.get("labels") !== "0",
    };
    this.sheet = false;
    this.selected = undefined;
    this.list.topics.value = "";
    this.list.setCurrent();
    this.touched = false;
    this.updatePanel();
    this.view.fit();
    if (query) {
      const topic = topics.find((t) => t.id === query.get("topic"));
      let p =
        parts.find((p) => p.wing!.id === query.get("building")) ??
        byPlace(query.get("gate") === "gate" ? "gate" : query.get("place"));
      if (topic) {
        if (!p) p = byPlace(topic.ids[0]!);
        if (p?.place && topic.ids.includes(p.place.id)) this.list.topics.value = topic.id;
      }
      const point = query.get("point");
      if (!p && point && /^-?\d{1,4}(\.\d{1,5})?,-?\d{1,4}(\.\d{1,5})?$/.test(point)) {
        const [x, z] = point.split(",").map(Number) as [number, number];
        const at = this.journey.nav.nearest({ x, z }, 1);
        if (at) p = groundSpot(at);
      }
      if (p) this.select(p, true, true, Number(query.get("angle")) - 1);
      if (this.view.restore(query.get("view"))) this.touched = true;
    }
    this.sync();
    this.invalidate();
  }
  leave() {
    this.active = false;
    this.list.close();
    clearTimeout(this.settle);
    this.moving = false;
    el("#atlas").hidden = true;
    el("#game").hidden = false;
    document.title = "厦大漫游 · 漳州校区";
    this.canvas.setAttribute("aria-label", "厦门大学漳州校区三维场景");
    delete this.canvas.dataset.model;
  }
  sync() {
    if (!this.active || !this.direct) return;
    const url = this.shareLink();
    if (url !== location.href) history.replaceState(null, "", url);
  }
  shareLink() {
    const url = new URL(location.href);
    const q = url.searchParams;
    const explicitMode = q.get("mode") === "whitebox" || q.get("mode") === "sandbox";
    cleanMapURL(q);
    url.pathname = "/sky-view";
    if (this.layers.color) q.set("mode", "sandbox");
    else if (explicitMode) q.set("mode", "whitebox");
    if (this.sheet) q.set("drawing", "1");
    if (this.list.topics.value) q.set("topic", this.list.topics.value);
    if (this.selected) {
      const p = this.selected;
      if (p.place) q.set("place", p.place.id);
      else if (p.wing) q.set("building", p.wing.id);
      else q.set("point", [p.x, p.z].map((v) => Number(v.toFixed(4))).join(","));
      if (this.shot > 0) q.set("angle", String(this.shot + 1));
    }
    if (this.touched) q.set("view", this.view.serialize());
    if (!this.layers.trees) q.set("trees", "0");
    if (!this.layers.labels) q.set("labels", "0");
    if (this.layers.cut) q.set("cut", "1");
    return url.href;
  }
  directory(open = !this.list.open, gates = false) {
    if (open) this.list.show(gates);
    else this.list.close();
  }
  get destination() {
    return this.shots[this.shot] ?? (!this.selected?.wing ? this.selected : undefined);
  }
  private dragMode() {
    const pan = this.panMode || this.sheet;
    act("orbit").disabled = this.sheet;
    act("orbit").setAttribute("aria-pressed", String(!pan));
    act("pan").setAttribute("aria-pressed", String(pan));
    const verb = pan ? "平移" : "旋转";
    el("#gestures").textContent = matchMedia("(pointer:coarse)").matches
      ? "单指" + verb + "　双指平移缩放"
      : "拖动" + verb + "　右键平移　滚轮缩放";
  }
  private updatePanel() {
    this.dragMode();
    const { color, trees, cut, labels } = this.layers;
    for (const [key, on] of Object.entries({ color, white: !color, trees, cut, labels }))
      act(key).setAttribute("aria-pressed", String(on));
    act("trees").hidden = !color || this.sheet;
    act("cut").hidden = this.sheet;
    act("drawing").hidden = this.sheet;
    el("#sheet-note").hidden = !this.sheet;
    el("#summary").hidden = !!this.selected;
    el("#summary strong").textContent = this.sheet
      ? "校图视角 · 固定朝向"
      : color
        ? "漳州校区 · " + landmarks.length + " 处地标"
        : wings.length + " 个校园楼翼";
    el("#summary p").textContent = this.sheet
      ? "拖动平移，缩放查看校图细节"
      : "点选建筑看详情，也可在路面选落点";
    el("#selected").hidden = !this.selected;
    if (this.selected) {
      const p = this.selected;
      const w = p.wing;
      const site = siteOf.get(p.owner);
      el("#selected h2").textContent = site && site.main === w && !p.place ? site.name : p.name;
      el("#selected small .district").textContent =
        p.district + " · " + Math.round(distance(p, this.journey.eye)) + " 米";
      el("#selected p").textContent = site && !p.place ? site.reason : p.note;
      el("#model-info").hidden = !w;
      if (w) {
        el("#wing-id").textContent = w.id;
        el("#estimate").textContent =
          "约 " + Number((w.h + w.rise).toFixed(1)) + " 米 · " + w.levels + " 层估算";
      }
      act("guide").hidden = !p.place;
      act("guide").querySelector("span")!.textContent =
        this.journey.goal === p.place ? "停止指路" : "指路";
      act("focus").textContent = w ? "聚焦建筑" : "聚焦地点";
      act("visit").disabled = !this.destination;
      act("visit").title = this.destination
        ? "从当前机位进入漫游"
        : "楼前没有安全落脚点，请点选附近路面";
      this.angle.replaceChildren(
        ...this.shots.map((shot, i) => new Option(shot.label, String(i + 1))),
      );
      this.angle.hidden = this.shots.length < 2;
      this.angle.selectedIndex = this.shot;
      const topic = topics.find((t) => t.id === this.list.topics.value);
      el("#topic-steps").hidden = !topic;
      if (topic) {
        el("#topic-name").textContent = topic.name + " · ";
        el("#stop-count").textContent =
          topic.ids.indexOf(p.place!.id) + 1 + " / " + topic.ids.length;
      }
    }
    this.resize();
  }
  resize(refitSelection = false) {
    const pickers = el("#pickers").getBoundingClientRect();
    const head = el("#campus-head").getBoundingClientRect();
    // On wide displays only the empty wooded flank extends alongside the
    // two rows of tools. Keep the district nearest the toolbar visible.
    const top =
      !this.selected && innerWidth > innerHeight * 1.28
        ? head.bottom + (pickers.bottom - head.bottom) * 0.32
        : pickers.bottom + 8;
    const floor = el("#credit").getBoundingClientRect().top - 10;
    const summary = el("#summary").getBoundingClientRect();
    const bottom = this.selected
      ? floor
      : floor - Math.min(summary.height + 10, (floor - top) * 0.18);
    const right = el("#layers").getBoundingClientRect().left - 8;
    const left = Math.max(10, innerWidth - right - 49);
    const card = el("#selected").getBoundingClientRect();
    const beside = this.selected && innerWidth > innerHeight;
    this.view.resize(innerWidth, innerHeight, {
      left: beside ? card.right + 14 : left,
      right,
      top: innerHeight < 510 && beside ? head.bottom + 40 : top,
      bottom: this.selected && !beside ? card.top - 9 : bottom,
    });
    this.labels.layout();
    if (refitSelection && this.selected && !this.touched) this.focus();
    else this.invalidate();
  }
  select(p?: Entry, focus = true, inTopic = false, index = 0) {
    this.revision++;
    this.list.close();
    if (!inTopic) this.list.topics.value = "";
    if (!p && this.selected) this.touched = true;
    this.list.setCurrent(p);
    this.selected = p;
    el("#selected").classList.remove("show-info");
    act("moreInfo").setAttribute("aria-expanded", "false");
    el("#selected").scrollTop = 0;
    this.shots = p ? viewpoints(p, this.journey.nav) : [];
    this.shot = Number.isInteger(index) && index >= 0 && index < this.shots.length ? index : 0;
    this.updatePanel();
    if (p && focus) this.focus();
    else {
      if (p) this.touched = true;
      this.sync();
    }
  }
  focus() {
    const p = this.selected;
    if (!p) return;
    const shot = this.shots[this.shot];
    const w = p.wing;
    const span = w
      ? Math.max(w.w, w.d, w.h + w.rise, 40) * 2.3
      : p.place?.id === "gate"
        ? 145
        : 220;
    const site = siteOf.get(p.owner);
    if (site && site.main === w && !this.sheet)
      this.view.focusSite(site, (shot?.yaw ?? 0) + 0.32, 0.63);
    else
      this.view.focus(
        p,
        w ? w.h * 0.54 : 0,
        span,
        this.sheet ? drawingYaw : (shot?.yaw ?? 0) + 0.32,
        this.sheet ? drawingPitch : 0.71,
      );
    this.touched = this.sheet;
    this.sync();
    this.invalidate();
  }
  private topic(id: string, step = 0) {
    const t = topics.find((t) => t.id === id);
    if (!t) return this.select();
    const at = step ? t.ids.indexOf(this.selected?.place?.id ?? "") : 0;
    this.select(byPlace(t.ids[(at + step + t.ids.length) % t.ids.length]!), true, true);
  }
  drawing() {
    this.layers.color = true;
    this.sheet = true;
    el("#selected small .detail").textContent = "";
    this.view.align(drawingYaw, drawingPitch);
    this.touched = true;
    this.updatePanel();
    this.sync();
  }
  command(key: string) {
    switch (key) {
      case "pan":
      case "orbit":
        if (!this.sheet) {
          this.panMode = key === "pan";
          this.dragMode();
        }
        return;
      case "moreInfo": {
        const show = el("#selected").classList.toggle("show-info");
        act("moreInfo").setAttribute("aria-expanded", String(show));
        this.resize(true);
        return;
      }
      case "gates":
        this.directory(true, true);
        return;
      case "closeList":
        this.directory(false);
        return;
      case "list":
        this.directory();
        return;
      case "clear":
        this.select();
        return;
      case "focus":
        this.focus();
        return;
      case "next":
      case "previous":
        this.topic(this.list.topics.value, key === "next" ? 1 : -1);
        return;
      case "zoomIn":
      case "zoomOut":
        // A single button press has no intermediate motion frames.
        this.view.zoom(key === "zoomIn" ? 1.55 : 1 / 1.55);
        this.touched = true;
        this.sync();
        this.invalidate();
        return;
      case "white":
      case "color":
      case "exitDrawing":
        this.layers.color = key !== "white";
        this.sheet = false;
        break;
      case "trees":
      case "labels":
      case "cut":
        this.layers[key] = !this.layers[key];
        break;
      case "north":
        this.sheet = false;
        this.view.align(north);
        this.touched = true;
        break;
      case "plan":
      case "overview":
        this.sheet = false;
        this.select();
        this.view.fit(key === "plan" ? "top" : "overview");
        this.touched = key === "plan";
        break;
      case "lake":
        this.sheet = false;
        this.select(byPlace("lotus"));
        return;
      case "center":
        this.select();
        this.view.focus(this.journey.eye, 0, 340);
        this.touched = true;
        break;
      default:
        return;
    }
    this.updatePanel();
    this.sync();
  }
  pan(dx: number, dy: number) {
    this.view.pan(dx, dy);
    this.adjust();
  }
  drag(dx: number, dy: number) {
    if (this.sheet || this.panMode) return this.pan(dx, dy);
    this.view.rotate(dx, dy);
    this.adjust();
  }
  zoom(factor: number, x?: number, y?: number) {
    this.view.zoom(factor, x, y);
    this.adjust();
  }
  pick(x: number, y: number) {
    if (!this.detail) return false;
    const hit = this.sheet ? { id: 0, point: this.view.plane(x, y) } : this.detail.pick(x, y);
    if (hit.id) {
      const entry = byOwner(hit.id);
      if (entry) {
        this.select(entry, false);
        return true;
      }
    }
    const p = hit.point && this.journey.nav.nearest(hit.point, 13);
    this.select(p ? groundSpot(p) : undefined);
    return !!p;
  }
  paint(world: World, capture = false) {
    const moving = this.moving && !capture;
    this.dirty = false;
    const view = this.view;
    if (this.sheet) {
      const p = view.screenCenter;
      world.draw({ ...project(p.x, p.z), scale: view.frame.scale / px }, 0, 0, "scene", moving);
    } else {
      world.resolution(moving);
      const detail = this.detail!.draw(
        world.renderer,
        view,
        this.layers,
        this.selected?.owner ?? 0,
        moving,
      );
      if (new URLSearchParams(location.search).has("inspect")) this.canvas.dataset.detail = detail;
      const status = el("#selected small .detail");
      const site = siteOf.get(this.selected?.owner ?? 0);
      const tag = site
        ? detail === site.id
          ? "精细模型"
          : detail === "massing"
            ? "地图白模"
            : this.layers.color
              ? "全景沙盘"
              : "建筑白模"
        : "";
      if (status.textContent !== tag) status.textContent = tag;
    }
    this.canvas.dataset.model = this.sheet ? "drawing" : this.layers.color ? "sandbox" : "whitebox";
    if (new URLSearchParams(location.search).has("inspect"))
      this.canvas.dataset.view = view.serialize();
    el("#north").style.setProperty("--north", view.compass + "rad");
    const bar = view.scaleBar;
    el("#scale").style.width = bar.width + "px";
    const label = bar.metres + " m";
    if (el("#scale").textContent !== label) el("#scale").textContent = label;
    this.labels.paint(view, this.layers, this.selected, this.line);
  }
}
