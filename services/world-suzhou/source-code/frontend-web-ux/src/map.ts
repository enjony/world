import { inTown } from "./region/stops";
import { localName, places, type Place, type Point, type Pose } from "./geography";
import { survey } from "./map-drawing";
import {
  currentStop,
  destinations,
  distanceLabel,
  districtOf,
  MapView,
  type District,
} from "./map-view";
import "./map.css";

const areas = { street: "平江街区", park: "拙政园", museum: "苏博" };
const areaIds = Object.keys(areas) as District[];

function icon(path: string) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

function itinerary(title: string, stops: Place[], p: Pose) {
  const buttons = stops.map((place) => {
    const distance = distanceLabel(p, place);
    return `<button type="button" data-stop="${place.id}" aria-label="${place.name}" aria-describedby="distance-${place.id}" ${distance === "当前位置" ? 'aria-current="location"' : ""}>
    <b aria-hidden="true">${places.indexOf(place) + 1}</b>
    <strong>${place.name}</strong>
    <span id="distance-${place.id}">${distance}</span>
    ${icon("m10 6 6 6-6 6")}</button>`;
  });
  return `<section><h3>${title}</h3><div>${buttons.join("")}</div></section>`;
}

function marker(place: Place) {
  const align = ["bridge", "tea", "lotus", "garden", "museum"].includes(place.id) ? "west" : "east";
  return `<button data-pin="${place.id}" data-label="${place.name}" class="marker ${align}" aria-label="地图标记 ${place.name}"><span>${places.indexOf(place) + 1}</span></button>`;
}

export function drawMap(
  atlas: HTMLDialogElement,
  p: Pose,
  travel: (place: Place, signal: AbortSignal) => Promise<void>,
  switchMap: () => void,
) {
  if (location.pathname.startsWith("/map")) document.title = "游览图 · 姑苏漫游";
  const current = currentStop(p);
  atlas.innerHTML = `
    <div class="chart-header">
      <h2 tabindex="-1" autofocus><img src="/favicon.svg" alt="" width="32" height="32">平江路详图</h2>
      <button class="open-regions" type="button">苏州六区</button>
      <div class="districts" role="group" aria-label="查看区域">
        ${areaIds.map((area) => `<button data-area="${area}">${areas[area]}</button>`).join("")}
      </div>
      <button class="close" aria-label="关闭游览图">${icon("M6 6l12 12M6 18 18 6")}</button>
    </div>
    <div class="chart" role="group" aria-label="地图，可拖动和缩放">
      <div class="chart-status" role="status" aria-atomic="true"></div>
      <div class="chart-stage">
        <div class="chart-field" tabindex="0" role="img" aria-label="苏州街区平面图，方向键平移，加减键缩放">
         <svg class="chart-base" aria-hidden="true">${survey()}</svg>
        </div>
        <div class="chart-north" aria-hidden="true">北
         <svg viewBox="0 0 24 30"><path fill="#a73e2c" d="M12 1 21 26 12 20z"/><path fill="#19443c" d="M12 1 3 26 12 20z"/></svg>
        </div>
        <div class="chart-me" role="img" aria-label="当前位置与朝向" style="transform:rotate(${p.yaw}rad)">
          <svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 2 21 21 12 17 3 21Z"/></svg>
        </div>
        <div class="chart-position" hidden>当前位置 · ${localName(p).name}</div>
        ${places.map(marker).join("")}
        <div class="chart-tools">
          <button aria-label="回到当前位置" title="回到当前位置">${icon("M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 2v4m0 12v4M2 12h4m12 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0")}</button>
          <button aria-label="放大地图">${icon("M5 12h14M12 5v14")}</button>
          <button aria-label="缩小地图">${icon("M5 12h14")}</button>
        </div>
        <div class="chart-credit">
          <div class="chart-scale"></div>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap 贡献者</a>
        </div>
      </div>
    </div>
    <div class="itinerary">
      <div class="list-head"><strong>直达景点</strong><span>直线距离</span></div>
      ${itinerary(areas.street, destinations("street"), p)}
      ${itinerary("拙政园 · 东北街", [...destinations("park"), ...destinations("museum")], p)}
      <p class="chart-caption"></p>
    </div>`;
  const get = <T extends Element = HTMLElement>(selector: string) =>
    atlas.querySelector<T>(selector)!;
  const field = get(".chart-field");
  const base = get<SVGSVGElement>(".chart-base");
  const me = get(".chart-me");
  const position = get(".chart-position");
  const caption = get(".chart-caption");
  const ruler = get(".chart-scale");
  const view = new MapView();
  const pins = places.map((place) => ({
    place,
    pin: get<HTMLButtonElement>(`[data-pin="${place.id}"]`),
    button: get<HTMLButtonElement>(`[data-stop="${place.id}"]`),
  }));
  const tabs = areaIds.map((area) => ({
    area,
    tab: get<HTMLButtonElement>(`[data-area="${area}"]`),
  }));
  const buttons = atlas.querySelectorAll<HTMLButtonElement>(".chart-tools button");
  const locate = buttons[0]!,
    larger = buttons[1]!,
    smaller = buttons[2]!;
  let framing: District | "here" | "free" = !inTown(p)
    ? "street"
    : current
      ? districtOf(p.x, p.z)
      : "here";

  function paint() {
    const { width, height, scale, x, z } = view;
    const w = width / scale,
      h = height / scale;
    base.setAttribute("viewBox", [x - w / 2, z - h / 2, w, h].join(" "));
    for (const { area, tab } of tabs) tab.setAttribute("aria-pressed", String(framing === area));
    for (const { place, pin } of pins) {
      const [px, py] = view.pixel(place.x, place.z);
      // Tabs change the camera, not which landmarks exist across a district boundary.
      pin.hidden = px < 4 || px > width - 4 || py < 22 || py > height - 22;
      pin.style.left = px + "px";
      pin.style.top = py + "px";
      // Reserve the lower corners for the scale and zoom controls.
      const compactUI = width <= 540;
      const need = place.name.length * (compactUI ? 14 : 15) + (compactUI ? 60 : 70);
      const spaceLeft = px - (py > height - 52 ? 150 : py > height - 92 ? 74 : py < 94 ? 38 : 6);
      const spaceRight = width - px - (py > height - 174 ? 60 : 6);
      const west = pin.classList.contains("west");
      const compact = Math.max(spaceLeft, spaceRight) < need;
      pin.classList.toggle("compact", compact);
      pin.classList.toggle(
        "reverse",
        west
          ? spaceLeft < need && spaceRight > spaceLeft
          : spaceRight < need && spaceLeft > spaceRight,
      );
      if (compact && Math.max(spaceLeft, spaceRight) < 55) pin.hidden = true;
    }
    const [mx, my] = view.pixel(p.x, p.z);
    me.style.left = mx + "px";
    me.style.top = my + "px";
    const hidden = mx < 0 || mx > width || my < 0 || my > height;
    if (hidden !== me.hidden) {
      me.hidden = hidden;
      describe();
    }
    position.hidden = Boolean(current) || me.hidden;
    const rule = view.ruler();
    ruler.textContent = rule.metres + " m";
    ruler.style.width = rule.length + "px";
    larger.disabled = scale >= view.maxScale;
    smaller.disabled = scale <= view.minScale;
  }

  function frame(mode: typeof framing) {
    framing = mode;
    if (mode === "here") view.locate(p);
    else if (mode !== "free") view.focus(mode);
    paint();
    describe();
    // On short landscape screens only one group fits in the itinerary.
    if (mode !== "here" && mode !== "free") {
      const first = destinations(mode)[0]!;
      get(`[data-stop="${first.id}"]`).closest("section")!.scrollIntoView({ block: "nearest" });
    }
  }
  function change() {
    framing = "free";
    paint();
  }
  function zoom(factor: number) {
    view.zoom(factor);
    change();
  }
  function describe(place = me.hidden ? undefined : current) {
    caption.textContent = place?.description ?? "";
    for (const pair of pins) {
      const selected = pair.place === place;
      pair.button.classList.toggle("active", selected);
      pair.pin.classList.toggle("active", selected);
    }
  }
  const status = get(".chart-status");
  let pending: AbortController | undefined;
  function cancel() {
    pending?.abort();
    pending = undefined;
    status.textContent = "";
  }
  function close() {
    cancel();
    atlas.close();
  }
  async function choose(place: Place) {
    // A new choice supersedes the old one without discarding shared downloads.
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    status.textContent = "正在前往" + place.name + "…";
    try {
      await travel(place, controller.signal);
      if (pending === controller) status.textContent = "";
    } catch {
      if (pending === controller && atlas.open)
        status.textContent = "场景加载失败，请再次选择" + place.name + "重试";
    } finally {
      if (pending === controller) pending = undefined;
    }
  }
  for (const { place, pin, button } of pins) {
    for (const control of [pin, button]) {
      control.onclick = () => void choose(place);
      control.onpointerenter = control.onfocus = () => describe(place);
      control.onpointerleave = control.onblur = () => describe();
    }
  }
  for (const { area, tab } of tabs) tab.onclick = () => frame(area);
  locate.onclick = () => {
    if (inTown(p)) frame("here");
    else get(".open-regions").click();
  };
  larger.onclick = () => zoom(1.5);
  smaller.onclick = () => zoom(1 / 1.5);
  get(".close").onclick = close;
  get(".open-regions").onclick = () => {
    cleanup();
    switchMap();
  };
  atlas.oncancel = cancel;
  atlas.onclick = (event) => {
    if (event.target === atlas) close();
  };
  atlas.onkeydown = (e) => {
    if (e.code === "KeyM") {
      e.stopPropagation();
      if (!e.repeat) close();
    }
    if (e.target !== field) return;
    const directions: Record<string, Point> = {
      ArrowUp: [0, 64],
      ArrowDown: [0, -64],
      ArrowLeft: [64, 0],
      ArrowRight: [-64, 0],
    };
    const delta = directions[e.key];
    if (delta) {
      e.preventDefault();
      view.move(...delta);
      change();
    }
    if (e.key === "+" || e.key === "=") zoom(1.5);
    if (e.key === "-") zoom(1 / 1.5);
  };
  field.onwheel = (e) => {
    e.preventDefault();
    const box = field.getBoundingClientRect();
    view.zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - box.left, e.clientY - box.top);
    change();
  };

  const pointers = new Map<number, Point>();
  field.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size > 1) return;
    field.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  };
  field.onpointermove = (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    const other = Array.from(pointers.values()).find((v) => v !== previous);
    const [x, y] = previous;
    if (other) {
      const [u, v] = other,
        box = field.getBoundingClientRect();
      const before = Math.hypot(x - u, y - v);
      if (before > 2)
        view.zoom(Math.hypot(e.clientX - u, e.clientY - v) / before, u - box.left, v - box.top);
    } else view.move(e.clientX - x, e.clientY - y);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    change();
  };
  field.onlostpointercapture = (e) => {
    pointers.delete((e as PointerEvent).pointerId);
  };
  const observer = new ResizeObserver(() => {
    if (!atlas.open || !field.clientWidth || !field.clientHeight) return;
    view.resize(field.clientWidth, field.clientHeight);
    frame(framing);
  });
  observer.observe(field);
  function cleanup() {
    cancel();
    observer.disconnect();
    atlas.removeEventListener("close", closedAtlas);
  }
  function closedAtlas() {
    if (!atlas.open || !atlas.contains(field)) cleanup();
  }
  atlas.addEventListener("close", closedAtlas);
}
