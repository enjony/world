import { project, ground, distance, type Point } from "./survey";
import { places, type Place } from "./places";
import { angle, clamp, Journey } from "./journey";
import type { Chart } from "./world";
import { icon } from "./icons";

export const el = <E extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<E>(selector)!;
export const act = (action: string) => el<HTMLButtonElement>('[data-action="' + action + '"]');
const small = () => matchMedia("(max-width:850px),(max-height:510px)").matches;
type Spot = { x: number; z: number; name: string; note: string; district: string };
export class Atlas {
  frame: Chart = { u: 4670, v: 4300, scale: 0.17 };
  active = false;
  dirty = true;
  selected: Place | Spot | undefined;
  private focused = false;
  private showingCampus = false;
  private player = document.createElement("div");
  private pins: HTMLButtonElement[] = [];
  private rows: HTMLButtonElement[] = [];
  private min = 0.04;
  private line: Point[] | undefined;
  route(line: Point[] | undefined) {
    if (this.line?.[0] !== line?.[0]) this.invalidate();
    this.line = line;
  }
  private invalidate() {
    this.dirty = true;
    this.requestFrame();
  }
  constructor(
    private journey: Journey,
    private requestFrame: () => void,
  ) {
    this.player.id = "player";
    this.player.innerHTML = icon("arrow");
    el("#marks").append(this.player);
    places.forEach((place, i) => {
      const mark = document.createElement("button");
      mark.innerHTML = "<span>" + place.name + "</span>";
      mark.setAttribute("aria-label", place.name);
      mark.onclick = () => this.select(place);
      this.pins.push(mark);
      el("#marks").append(mark);
      const row = document.createElement("button");
      row.setAttribute("aria-label", "查看" + place.name);
      row.innerHTML =
        "<b>" + String(i + 1).padStart(2, "0") + "</b>" + place.name + "<small></small>";
      row.onclick = () => this.select(place);
      this.rows.push(row);
      el("#places").append(row);
    });
    const filter = el<HTMLInputElement>("#search");
    filter.oninput = () =>
      places.forEach((p, i) => {
        this.rows[i]!.hidden = !(p.name + p.district).includes(filter.value.trim());
      });
  }
  enter() {
    this.active = true;
    el("#atlas").hidden = false;
    el("#game").hidden = true;
    this.directory(false);
    el<HTMLInputElement>("#search").value = "";
    this.rows.forEach((row) => (row.hidden = false));
    this.select();
    this.fit();
  }
  leave() {
    this.active = false;
    this.directory(false);
    el("#atlas").hidden = true;
    el("#game").hidden = false;
  }
  directory(open = !el("#index").classList.contains("open")) {
    const expanded = small() && open;
    this.invalidate();
    el("#index").classList.toggle("open", expanded);
    act("list").setAttribute("aria-expanded", String(expanded));
    // Mobile pins and the selected-place card sit underneath the directory.
    for (const id of ["#marks", "#selected", "#zoom", "#credit"]) el(id).inert = expanded;
  }
  fit(overview = false) {
    this.showingCampus = overview;
    this.focused = false;
    const side = small() ? 0 : el("#index").getBoundingClientRect().right + 15;
    const w = innerWidth - side - 30,
      h = innerHeight - 62;
    this.min = Math.min(w / 7740, h / 5650);
    const nearby = small() && !overview;
    const scale = nearby ? Math.max(this.min, Math.min(w / 1740, h / 2320)) : this.min;
    const center = nearby ? project(this.journey.eye.x, this.journey.eye.z) : { u: 4590, v: 4380 };
    if (nearby) {
      // The gate is at the south edge of the artwork. Keep the entrance in
      // the lower part of the screen so the lake is visible on tall phones.
      center.v -= clamp((center.v - 4380) * scale, -h * 0.16, h * 0.24) / scale;
    }
    this.frame = { u: center.u - side / (2 * scale), v: center.v, scale };
    this.invalidate();
  }
  select(place?: Place | Spot) {
    this.selected = place;
    el("#selected").hidden = !place;
    if (place) {
      this.directory(false);
      el("#selected h2").textContent = place.name;
      el("#selected small").textContent =
        place.district + "  ·  " + Math.round(distance(place, this.journey.eye)) + " 米";
      el("#selected p").textContent = place.note;
      act("guide").hidden = !("id" in place);
      act("guide").querySelector("span")!.textContent =
        this.journey.goal === place ? "停止指路" : "指路";
      this.center(place);
    }
    this.invalidate();
  }
  center(point = this.journey.eye as { x: number; z: number }) {
    const p = project(point.x, point.z);
    const ratio = Math.max(this.frame.scale, 0.52);
    this.frame = {
      u: p.u - (small() ? 0 : el("#index").getBoundingClientRect().right * 0.43) / ratio,
      v: p.v + (this.selected && small() ? innerHeight * 0.12 : 0) / ratio,
      scale: ratio,
    };
    this.focused = true;
    this.invalidate();
  }
  pan(dx: number, dy: number) {
    const f = this.frame;
    f.u = clamp(f.u - dx / f.scale, 700, 8360);
    f.v = clamp(f.v - dy / f.scale, 1400, 7320);
    this.focused = true;
    this.invalidate();
  }
  zoom(factor: number, x = innerWidth / 2, y = innerHeight / 2) {
    const f = this.frame,
      old = f.scale;
    f.scale = clamp(old * factor, this.min, 1.7);
    this.pan(
      (x - innerWidth / 2) * (1 - f.scale / old),
      (y - innerHeight / 2) * (1 - f.scale / old),
    );
  }
  resize() {
    if (!small()) this.directory(false);
    if (!this.focused) this.fit(this.showingCampus);
    this.invalidate();
  }
  pick(x: number, y: number) {
    const f = this.frame;
    const p = ground(f.u + (x - innerWidth / 2) / f.scale, f.v + (y - innerHeight / 2) / f.scale);
    const near = this.journey.nav.nearest(p, 13);
    if (!near) {
      this.select();
      return false;
    }
    this.select({
      x: near.x,
      z: near.z,
      name: "地图选点",
      district: "自选落点",
      note: "将从附近可以步行的位置出发。",
    });
    return true;
  }
  paint() {
    this.dirty = false;
    const { eye, stamps } = this.journey;
    el("#count").textContent = "纪念章 " + stamps.size + " / " + places.length;
    act("race").querySelector("b")!.textContent = this.journey.best
      ? "最佳 " + this.journey.best.toFixed(2) + " 秒"
      : "开始计时";
    const f = this.frame;
    const place = (x: number, z: number) => {
      const p = project(x, z);
      return {
        x: (p.u - f.u) * f.scale + innerWidth / 2,
        y: (p.v - f.v) * f.scale + innerHeight / 2,
      };
    };
    const here = place(eye.x, eye.z);
    const trace = this.line?.length ? [here, ...this.line.map((p) => place(p.x, p.z))] : [];
    const path = trace
      .map(({ x, y }, i) => (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2))
      .join(" ");
    for (const stroke of document.querySelectorAll("#trail path")) stroke.setAttribute("d", path);
    const forward = place(eye.x + Math.sin(eye.yaw), eye.z - Math.cos(eye.yaw));
    const rotation = angle(Math.atan2(forward.x - here.x, here.y - forward.y));
    Object.assign(this.player.style, { left: here.x + "px", top: here.y + "px" });
    this.player.querySelector("svg")!.style.transform = "rotate(" + rotation + "rad)";
    const compact = small();
    type Rect = { left: number; top: number; right: number; bottom: number };
    const labels: Rect[] = ["#index", "#zoom", "#selected", "#credit"]
      .map((id) => el(id).getBoundingClientRect())
      .filter((r) => r.width > 0);
    const fits = (r: Rect) =>
      r.left > 4 &&
      r.top > 4 &&
      r.right < innerWidth - 4 &&
      r.bottom < innerHeight - 4 &&
      !labels.some(
        (q) =>
          r.left < q.right + 3 &&
          r.right > q.left - 3 &&
          r.top < q.bottom + 4 &&
          r.bottom > q.top - 4,
      );
    labels.push({ left: here.x - 15, right: here.x + 15, top: here.y - 15, bottom: here.y + 15 });
    const order = places.map((p, i) => ({
      p,
      i,
      priority: p === this.selected ? 0 : p.id === "library" ? 1 : p.id === "gate" ? 2 : 3,
    }));
    order.sort((a, b) => a.priority - b.priority);
    for (const { p, i } of order) {
      const at = place(p.x, p.z),
        b = this.pins[i]!,
        row = this.rows[i]!;
      const active = p === this.selected;
      const found = stamps.has(p.id);
      const half = (p.name.length * (compact ? 12 : 14) + 38) / 2;
      const gap = Math.hypot(at.x - here.x, at.y - here.y) < 28 ? 23 : 9;
      const tall = compact ? 29 : 32;
      const upper = {
        left: at.x - half,
        right: at.x + half,
        top: at.y - gap - tall,
        bottom: at.y - gap,
      };
      const lower = { ...upper, top: at.y + gap, bottom: at.y + gap + tall };
      const point = { left: at.x - 9, right: at.x + 9, top: at.y - 9, bottom: at.y + 9 };
      const box = fits(upper) ? upper : fits(lower) ? lower : fits(point) ? point : undefined;
      b.hidden = !box;
      if (box) {
        labels.push(box);
        b.classList.toggle("dot", box === point);
        b.classList.toggle("below", box === lower);
        b.classList.toggle("ticket", found);
        b.classList.toggle("picked", active);
        Object.assign(b.style, {
          left: at.x + "px",
          top: (box === point ? at.y : box === lower ? box.top : box.bottom) + "px",
        });
      }
      row.setAttribute("aria-current", String(active));
      row.querySelector("b")!.innerHTML = found ? icon("check") : String(i + 1).padStart(2, "0");
      row.querySelector("small")!.textContent = Math.round(distance(eye, p)) + " m";
    }
  }
}
