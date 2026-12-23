import { mapCentre } from "./office-axis";
import { clamp, type Place, type Point, type Pose } from "../geography";
import { allPlaces, custom, inTown, regions, stopAt } from "./stops";
import { districtAt, type Cell } from "./survey";
import { overview } from "./overview";
import { Projection, renderMap } from "./cartography";
import "../map.css";
import "./atlas.css";

type Area = (typeof regions)[number];
const icon = (d: string) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const distance = (p: Pose, site: Place) => {
  const m = Math.hypot(p.x - site.x, p.z - site.z);
  return m < 1 ? "当前位置" : m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
};
const members = (a: Area) =>
  allPlaces.filter((s) => s.district === a.name || (a.id === "gusu" && inTown(s)));
const anchors: Point[] = [
  [-2500, 625],
  [12300, -1550],
  [-4200, -15000],
  [-16900, -1600],
  [-16700, 13300],
  [2100, 36300],
];

export function drawCity(
  atlas: HTMLDialogElement,
  p: Pose,
  travel: (place: Place, signal: AbortSignal) => Promise<void>,
  switchMap: () => void,
  area?: string,
) {
  const standalone = location.pathname.startsWith("/map");
  if (standalone) document.title = "六区游览图 · 苏州漫游";
  atlas.innerHTML = `
 <div class="chart-header">
 <h2 tabindex="-1" autofocus><img src="/favicon.svg" alt="" width="32" height="32">苏州六区</h2>
 <button class="to-town" type="button">平江路详图 ${icon("m10 6 6 6-6 6")}</button>
 <button class="close" aria-label="关闭游览图">${icon("M6 6l12 12M6 18 18 6")}</button>
 </div>
 <div class="chart">
  <div class="chart-status" role="status" aria-atomic="true">载入苏州地图…</div>
  <div class="chart-stage">
   <canvas class="chart-field" role="img" tabindex="0" aria-label="苏州六区地图，点击选区，方向键平移，加减键缩放"></canvas>
   <div class="chart-north" aria-hidden="true">北<svg viewBox="0 0 24 30"><path fill="#a73e2c" d="M12 1 21 26 12 20z"/><path fill="#19443c" d="M12 1 3 26 12 20z"/></svg></div>
   <div class="labels"></div>
   <div class="chart-me" aria-label="当前位置与朝向" role="img" style="transform:rotate(${p.yaw}rad)"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 2 21 21 12 17 3 21Z"/></svg></div>
   <button class="drop" hidden>从这里出发</button>
   <div class="chart-tools">
    <button aria-label="回到当前位置">${icon("M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 2v4m0 12v4M2 12h4m12 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0")}</button>
    <button aria-label="放大地图">${icon("M5 12h14M12 5v14")}</button>
    <button aria-label="缩小地图">${icon("M5 12h14")}</button>
   </div>
   <div class="chart-credit"><div class="chart-scale"></div><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap 贡献者</a></div>
  </div>
 </div>
 <section class="areas-list"><div class="area-heading"></div><div class="area-entries"></div><p class="area-caption"></p></section>`;
  const get = <T extends HTMLElement = HTMLElement>(s: string) => atlas.querySelector<T>(s)!;
  const field = get<HTMLCanvasElement>(".chart-field"),
    status = get(".chart-status"),
    labels = get(".labels"),
    me = get(".chart-me"),
    drop = get<HTMLButtonElement>(".drop");
  const head = get(".area-heading"),
    entries = get(".area-entries"),
    caption = get(".area-caption");
  const buttons = atlas.querySelectorAll<HTMLButtonElement>(".chart-tools button");
  const view = new Projection();
  let active = regions.find((r) => r.id === area || r.name === area);
  let survey: Cell | undefined,
    nearby: Cell[] = [],
    key = "",
    frame = 0,
    delay = 0,
    free = false,
    closed = false;
  let pending: AbortController | undefined, tiles: AbortController | undefined;
  let pin: Place | undefined, highlight: Place | undefined;
  let pins: { x: number; z: number; el: HTMLButtonElement; site?: Place }[] = [];
  const observer = new ResizeObserver(resize);
  const abort = () => {
    pending?.abort();
    pending = undefined;
  };
  function cleanup() {
    closed = true;
    abort();
    tiles?.abort();
    observer.disconnect();
    clearTimeout(delay);
    cancelAnimationFrame(frame);
    atlas.removeEventListener("close", closedAtlas);
  }
  function close() {
    cleanup();
    atlas.close();
  }
  async function choose(place: Place) {
    abort();
    const ticket = (pending = new AbortController());
    status.textContent = "正在前往" + place.name + "…";
    try {
      let destination = place;
      if (place.id === "pin" && inTown(place)) {
        const { walkable } = await import("../walking");
        if (!walkable(place.x, place.z)) {
          const { nearest } = await import("../geography");
          const target = nearest([place.x, place.z]);
          if (Math.hypot(place.x - target.x, place.z - target.z) > 320) throw Error("没有陆地");
          destination = target;
        }
      } else if (place.id === "pin") {
        const [{ readCell, tileIds }, { Surface }] = await Promise.all([
          import("./tiles"),
          import("./surface"),
        ]);
        const ground = new Surface(
          await Promise.all(
            tileIds(place.x, place.z, 340).map((id) => readCell(id, ticket.signal)),
          ),
          [],
        );
        const land = ground.nearestLand(place.x, place.z);
        if (!land) throw Error("没有陆地");
        destination = custom(...land);
      }
      ticket.signal.throwIfAborted();
      await travel(destination, ticket.signal);
    } catch (e) {
      if (ticket !== pending || closed) return;
      status.textContent =
        e instanceof Error && ["没有陆地", "请在陆地或桥面上选择位置"].includes(e.message)
          ? "这里没有落脚点，请选择附近陆地或桥面"
          : "未能载入，请重新选择目的地";
    } finally {
      if (pending === ticket) pending = undefined;
    }
  }
  function placePins() {
    const { width: w, height: h } = view;
    const taken: number[][] = [
      [w - 70, h - 164, w, h],
      [0, h - 46, 138, h],
      [0, 0, 48, 74],
    ];
    const [px, py] = view.pixel(p.x, p.z);
    me.hidden = px < 0 || py < 0 || px > w || py > h;
    if (!me.hidden) taken.push([px - 19, py - 19, px + 19, py + 19]);
    me.style.left = px + "px";
    me.style.top = py + "px";
    const featured = highlight ?? stopAt(p);
    for (const { x, z, el, site } of [...pins].sort(
      (a, b) => Number(b.site === featured) - Number(a.site === featured),
    )) {
      const [u, v] = view.pixel(x, z);
      el.hidden = true;
      if (u < 0 || u > w || v < 0 || v > h) continue;
      el.classList.toggle("chosen", !!site && site === featured);
      const full = !site || site === featured || view.scale > 0.026;
      el.classList.toggle("number-only", !full);
      const box = site
        ? full
          ? site.name.length * 13 + 43
          : 32
        : el.textContent!.length * 14 + 22;
      const left = clamp(u - box / 2, 3, w - box - 3);
      for (const off of site ? [0, -39, 39, -78, 78] : [0, -41, 41, -82, 82]) {
        const top = v + off - 17;
        if (
          top < 2 ||
          top + 34 > h - 2 ||
          taken.some(
            ([x1, y1, x2, y2]) =>
              left < x2! + 2 && left + box > x1! - 2 && top < y2! + 2 && top + 34 > y1! - 2,
          )
        )
          continue;
        el.style.left = left + "px";
        el.style.top = top + "px";
        el.style.width = box + "px";
        const dx = u - left - box / 2;
        el.style.setProperty("--leader", Math.hypot(dx, off) + "px");
        el.style.setProperty("--angle", Math.atan2(-off, dx) + "rad");
        el.hidden = false;
        taken.push([left, top, left + box, top + 34]);
        break;
      }
    }
    drop.hidden = !pin;
    if (pin) {
      const [x, z] = view.pixel(pin.x, pin.z);
      drop.hidden = x < 0 || z < 0 || x > w || z > h;
      drop.style.left = clamp(x, 62, w - 62) + "px";
      drop.style.top = clamp(z, 60, h - 2) + "px";
    }
  }
  function paint() {
    if (!survey || !view.width || closed) return;
    renderMap(field, view, survey, active?.name, nearby);
    placePins();
    const rule = view.ruler(),
      bar = get(".chart-scale");
    bar.style.width = rule.pixels + "px";
    bar.textContent = rule.text;
    buttons[1]!.disabled = view.scale >= view.maximum;
    buttons[2]!.disabled = view.scale <= view.minimum;
  }
  function draw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
    clearTimeout(delay);
    if (view.scale < 0.12) {
      key = "";
      tiles?.abort();
      nearby = [];
      return;
    }
    delay = window.setTimeout(async () => {
      const { cellsNear, readCell } = await import("./tiles");
      if (closed || view.scale < 0.12) return;
      const ids = cellsNear(
        view.x,
        view.z,
        view.width / 2 / view.scale + 170,
        view.height / 2 / view.scale + 170,
      );
      if (key === ids.join(",")) return;
      key = ids.join(",");
      tiles?.abort();
      const controller = (tiles = new AbortController());
      try {
        const cells = await Promise.all(ids.map((id) => readCell(id, controller.signal)));
        if (!controller.signal.aborted) {
          nearby = cells;
          paint();
        }
      } catch {
        if (tiles === controller) key = "";
      }
    }, 135);
  }
  function fit() {
    view.fit(survey?.districts.find((d) => d.name === active?.name));
    draw();
  }
  function resize() {
    if (!field.clientWidth || !field.clientHeight || !atlas.open) return;
    view.resize(field.clientWidth, field.clientHeight);
    if (!free) fit();
    else draw();
  }
  function focus(a?: Area) {
    abort();
    status.textContent = "";
    active = a;
    pin = undefined;
    free = false;
    highlight = undefined;
    pins = [];
    labels.replaceChildren();
    entries.replaceChildren();
    entries.scrollTop = 0;
    if (standalone) {
      const url = new URL(location.href);
      url.searchParams.set("area", a?.id ?? "all");
      history.replaceState(null, "", url);
    }
    if (a) {
      head.innerHTML = `<button type="button" class="all-areas">${icon("m14 6-6 6 6 6")}六区</button><strong>${a.name}</strong>`;
      get(".all-areas").onclick = () => focus();
    } else
      head.innerHTML = "<strong>选择区域</strong><small>" + allPlaces.length + " 处直达</small>";
    const text = a
      ? "选择景点进入街景，也可在地图上点选落脚处。"
      : "在图上选择区域，或从列表进入各区游览图。";
    caption.textContent = text;
    for (const [i, d] of (a ? members(a) : regions).entries()) {
      const button = document.createElement("button"),
        el = document.createElement("button");
      el.className = "area-marker";
      const site = "x" in d ? d : undefined;
      if (site) {
        const title = "<b>" + (i + 1) + "</b><strong>" + site.name + "</strong>";
        el.innerHTML = title;
        el.classList.add("site");
        el.dataset.pin = site.id;
        el.setAttribute("aria-label", "地图标记 " + site.name);
        button.innerHTML = title + "<span>" + distance(p, site) + "</span>";
        button.setAttribute("aria-label", site.name);
        button.dataset.stop = site.id;
        button.onclick = el.onclick = () => void choose(site);
        button.onpointerenter = button.onfocus = () => {
          highlight = site;
          caption.textContent = site.description;
          placePins();
        };
        button.onpointerleave = button.onblur = () => {
          highlight = undefined;
          caption.textContent = text;
          placePins();
        };
        const { x, z } = mapCentre(site);
        pins.push({ x, z, site, el });
      } else if ("lead" in d) {
        el.textContent = d.short;
        el.setAttribute("aria-label", "地图区域 " + d.name);
        button.dataset.region = d.id;
        button.setAttribute("aria-label", d.name);
        button.innerHTML = `<span><strong>${d.name}</strong><small>${d.lead}</small></span>${icon("m10 6 6 6-6 6")}`;
        button.onclick = el.onclick = () => focus(d);
        const [x, z] = anchors[i]!;
        pins.push({ x, z, el });
      }
      entries.append(button);
      labels.append(el);
    }
    fit();
  }
  function pick(u: number, v: number) {
    if (!survey) return;
    const [x, z] = view.point(u, v);
    const district = regions.find((a) => a.name === districtAt(survey!, x, z));
    if (!district) {
      status.textContent = "请选择六区范围内的位置";
      pin = undefined;
      draw();
      return;
    }
    if (district !== active) {
      focus(district);
      return;
    }
    abort();
    status.textContent = "";
    pin = custom(x, z);
    free = true;
    view.x = x;
    view.z = z;
    view.scale = Math.max(0.22, view.scale);
    draw();
  }
  function change() {
    free = true;
    pin = undefined;
    if (survey && !pending) status.textContent = "";
    draw();
  }
  function zoom(factor: number, x?: number, y?: number) {
    view.zoom(factor, x, y);
    change();
  }
  get(".to-town").onclick = () => {
    cleanup();
    if (standalone) {
      const url = new URL(location.href);
      url.searchParams.delete("area");
      history.replaceState(null, "", url);
    }
    switchMap();
  };
  get(".close").onclick = close;
  atlas.oncancel = cleanup;
  atlas.onclick = (e) => {
    if (e.target === atlas) close();
  };
  atlas.onkeydown = (e) => {
    if (e.code === "KeyM") {
      e.stopPropagation();
      if (!e.repeat) close();
      return;
    }
    if (e.target !== field) return;
    const moves: Record<string, Point> = {
      ArrowUp: [0, 60],
      ArrowDown: [0, -60],
      ArrowLeft: [60, 0],
      ArrowRight: [-60, 0],
    };
    if (moves[e.key]) {
      e.preventDefault();
      view.pan(...moves[e.key]!);
      change();
    }
    if (e.key === "+" || e.key === "=") zoom(1.6);
    if (e.key === "-") zoom(1 / 1.6);
    if (e.key === "Enter") pick(view.width / 2, view.height / 2);
  };
  buttons[0]!.onclick = () => {
    if (!survey) return;
    focus(regions.find((a) => a.name === districtAt(survey!, p.x, p.z)));
    view.x = p.x;
    view.z = p.z;
    view.scale = 0.28;
    change();
  };
  buttons[1]!.onclick = () => zoom(1.7);
  buttons[2]!.onclick = () => zoom(1 / 1.7);
  drop.onclick = () => {
    if (pin) void choose(pin);
  };
  field.onwheel = (e) => {
    e.preventDefault();
    const box = field.getBoundingClientRect();
    zoom(Math.exp(-0.0016 * e.deltaY), e.clientX - box.left, e.clientY - box.top);
  };
  const pointers = new Map<number, Point>();
  let tap: Point | undefined;
  const pixel = (e: PointerEvent): Point => {
    const rect = field.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  field.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size >= 2) return;
    field.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, pixel(e));
    tap = pointers.size === 1 ? pixel(e) : undefined;
  };
  field.onpointermove = (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const pt = pixel(e);
    if (tap && Math.hypot(tap[0] - pt[0], tap[1] - pt[1]) < 5) return;
    tap = undefined;
    const other = [...pointers.values()].find((a) => a !== last);
    if (other) {
      const r = (a: Point) => Math.hypot(other[0] - a[0], other[1] - a[1]);
      if (r(last) > 2) zoom(r(pt) / r(last), ...other);
    } else {
      view.pan(pt[0] - last[0], pt[1] - last[1]);
      change();
    }
    pointers.set(e.pointerId, pt);
  };
  field.onpointerup = (e) => {
    if (tap && pointers.has(e.pointerId)) pick(...tap);
    tap = undefined;
    pointers.delete(e.pointerId);
  };
  field.onlostpointercapture = (e) => {
    pointers.delete((e as PointerEvent).pointerId);
    tap = undefined;
  };
  function closedAtlas() {
    if (!atlas.open || !atlas.contains(field)) cleanup();
  }
  atlas.addEventListener("close", closedAtlas);
  observer.observe(field);
  function load() {
    void overview()
      .then((cell) => {
        if (closed) return;
        survey = cell;
        if (!area && !inTown(p))
          active = regions.find((a) => a.name === districtAt(cell, p.x, p.z));
        focus(active);
        resize();
      })
      .catch(() => {
        if (closed) return;
        status.innerHTML = "地图载入失败 <button>重试</button>";
        get(".chart-status button").onclick = load;
      });
  }
  load();
}
