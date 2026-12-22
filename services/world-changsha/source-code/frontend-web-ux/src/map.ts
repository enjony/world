import { localName, places, type Place, type Pose } from "./geography";
import { baseDrawing, islandDrawing, streetLines } from "./map-drawing";
import { gestures } from "./map-gestures";
import {
  MapView,
  areas,
  currentStop,
  districtOf,
  districts,
  distanceLabel,
  pinLayout,
  overlaps,
  type Area,
  type Box,
} from "./map-view";
import "./map.css";

const svg = (path: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const tabs: Area[] = [...areas, "all"];

function itinerary(p: Pose) {
  return areas
    .map((area) => {
      const items = places
        .filter((place) => districtOf(place) === area)
        .map((place) => {
          const distance = distanceLabel(p, place);
          return `<button type="button" data-stop="${place.id}" aria-label="${place.name}" aria-describedby="distance-${place.id}" ${distance === "当前位置" ? 'aria-current="location"' : ""}>
         <b aria-hidden="true">${places.indexOf(place) + 1}</b><strong>${place.name}</strong>
         <span id="distance-${place.id}">${distance}</span>${svg("m9 5 7 7-7 7")}
      </button>`;
        });
      return `<section><h3>${districts[area].heading}</h3>${items.join("")}</section>`;
    })
    .join("");
}

function marker(place: Place, index: number) {
  return `<button class="marker" data-pin="${place.id}" aria-label="地图标记 ${place.name}" hidden>
     <b>${index + 1}</b><span>${place.name}</span>
  </button>`;
}

const names = [
  ["湘江", -53, 10, true],
  ["湘江", -250, -936, true],
  ["湘江", -932, -940, true],
  ["湘江中路", 64, -152, true],
  ["湘江中路", 26, -612, true],
  ["西湖路", 118, 42, false],
  ["解放西路", 200, -757, false],
  ["五一大道", 440, -1144, false],
  ["东岸匝道", 131, -1100, false],
  ["洲上匝道", -709, -1040, true],
] as const;

function annotations(view: MapView, taken: Box[]) {
  const used = new Set<string>();
  let html = "";
  for (const [name, x, z, tall] of names) {
    if (used.has(name)) continue;
    const [px, py] = view.pixel(x, z);
    const long = name.length * 15 + 10;
    const width = tall ? 24 : long,
      height = tall ? long : 24;
    const top = py - height / 2,
      left = px - width / 2;
    if (left < 8 || top < 8 || left + width > view.width - 8 || top + height > view.height - 8)
      continue;
    const box = { left, top, width, height };
    if (taken.some((other) => overlaps(other, box))) continue;
    used.add(name);
    taken.push(box);
    html += `<span class="${tall ? "vertical" : ""} ${name === "湘江" ? "river" : ""}" style="left:${px}px;top:${py}px">${name}</span>`;
  }
  return html;
}

export function drawMap(
  atlas: HTMLDialogElement,
  p: Pose,
  travel: (place: Place, signal: AbortSignal) => Promise<void>,
) {
  if (location.pathname.startsWith("/map")) document.title = "星城游览图 · 星城漫游";
  const current = currentStop(p);
  atlas.innerHTML = `<div class="chart-header">
    <h2 tabindex="-1" autofocus><span aria-hidden="true">湘</span>星城游览图</h2>
    <div class="districts" role="group" aria-label="查看区域">${tabs.map((area) => `<button data-area="${area}" ${area === "bridge" ? 'aria-label="橘子洲区域"' : ""}>${area === "all" ? "全图" : districts[area].title}</button>`).join("")}</div>
    <button class="close" aria-label="关闭游览图">${svg("m5 5 14 14m0-14L5 19")}</button>
  </div>
  <div class="chart" role="group" aria-label="地图，可拖动和缩放">
    <div class="chart-status" role="status" aria-atomic="true"></div>
    <div class="chart-stage">
      <div class="chart-field" tabindex="0" role="img" aria-label="长沙湘江两岸地图，方向键平移，加减键缩放">
        <svg class="chart-base" aria-hidden="true">${baseDrawing()}</svg>
      </div>
      <div class="chart-notes" aria-hidden="true"></div>
      <svg class="chart-leaders" aria-hidden="true"></svg>
      <div class="chart-north" aria-hidden="true">北
        <svg viewBox="0 0 38 42"><circle cx="19" cy="21" r="13" stroke="#8c734c" stroke-width="1" fill="#fff6e4c9"/>
        <path d="M2 21 19 17 36 21 19 25Z" fill="#be9b69"/><path d="M19 2 24 21H14Z" fill="#a33e25"/><path d="M19 40 24 21H14Z" fill="#262e36"/></svg>
      </div>
      <div class="chart-position" hidden>当前位置 · ${localName(p).name}</div>
      <div class="chart-me" role="img" aria-label="当前位置与朝向" style="transform:rotate(${p.yaw}rad)">
        <svg viewBox="0 0 24 24"><path d="M12 2 21 21 12 17 3 21Z"/></svg>
      </div>
      ${places.map(marker).join("")}
      <div class="chart-tools">
        <button aria-label="回到当前位置" title="回到当前位置">${svg("M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 2v4m0 12v4M2 12h4m12 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0")}</button>
        <button aria-label="放大地图">${svg("M5 12h14M12 5v14")}</button>
        <button aria-label="缩小地图">${svg("M5 12h14")}</button>
      </div>
      <div class="chart-credit">
        <div class="chart-scale"></div>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap 贡献者</a>
      </div>
    </div>
  </div>
  <div class="itinerary">
    <div class="list-head"><strong>直达景点</strong><span>直线距离</span></div>
    ${itinerary(p)}
    <p class="chart-caption"></p>
  </div>`;
  const get = <T extends Element = HTMLElement>(selector: string) =>
    atlas.querySelector<T>(selector)!;
  const field = get(".chart-field"),
    base = get(".chart-base"),
    leaders = get(".chart-leaders"),
    notes = get(".chart-notes"),
    me = get(".chart-me"),
    position = get(".chart-position"),
    ruler = get(".chart-scale"),
    caption = get(".chart-caption");
  const buttons = atlas.querySelectorAll<HTMLButtonElement>(".chart-tools button");
  const locate = buttons[0]!,
    plus = buttons[1]!,
    minus = buttons[2]!;
  const markers = places.map((place) => ({
    place,
    pin: get(`[data-pin="${place.id}"]`),
    button: get(`[data-stop="${place.id}"]`),
  }));
  const view = new MapView();
  let mode: Area | "here" | "free" = current ? districtOf(current) : "here";
  let streetsRequested = false;
  let parkRequested = false;
  function addPark() {
    // Keep the detailed park survey off a street-only map. Include some
    // margin around paths and piers that touch the edge of the viewport.
    const halfW = view.width / (2 * view.scale),
      halfH = view.height / (2 * view.scale);
    if (
      parkRequested ||
      view.x + halfW < -780 ||
      view.x - halfW > -535 ||
      view.z + halfH < -1095 ||
      view.z - halfH > -670
    )
      return;
    parkRequested = true;
    import("./park-paths")
      .then((plan) => {
        if (base.isConnected && atlas.open)
          base.querySelector(".map-park")!.innerHTML = islandDrawing(plan);
      })
      .catch(() => {
        parkRequested = false;
      });
  }
  function addStreets() {
    // The main roads and bridge are already in the survey. Only fetch
    // secondary streets when the viewer looks into the east-bank blocks.
    // Near the pavilion the primary paths are sufficient. Farther north
    // the minor streets extend up to the bridge ramp and down to the bank.
    const right = view.x + view.width / (2 * view.scale);
    const north = view.z - view.height / (2 * view.scale);
    if (streetsRequested || right < (north < -350 ? -10 : 135)) return;
    streetsRequested = true;
    import("./district-data")
      .then((m) => m.streetData())
      .then((rows) => {
        if (base.isConnected && atlas.open)
          base.querySelector(".map-streets")!.innerHTML = streetLines(rows);
      })
      .catch(() => {
        streetsRequested = false;
      });
  }

  function describe(place = me.hidden ? undefined : current) {
    caption.textContent = place?.description ?? "";
    for (const pair of markers) {
      pair.pin.classList.toggle("active", pair.place === place);
      pair.button.classList.toggle("active", pair.place === place);
    }
  }

  function paint() {
    const { width, height, x, z, scale } = view;
    const w = width / scale,
      h = height / scale;
    base.setAttribute("viewBox", [x - w / 2, z - h / 2, w, h].join(" "));
    for (const area of tabs)
      get(`[data-area="${area}"]`).setAttribute("aria-pressed", String(mode === area));
    const [mx, my] = view.pixel(p.x, p.z);
    me.style.left = mx + "px";
    me.style.top = my + "px";
    me.hidden = mx < 0 || mx > width || my < 0 || my > height;
    position.hidden = Boolean(current) || me.hidden;
    const { labels, taken } = pinLayout(view, p);
    let lines = "";
    for (const { place, pin } of markers) {
      const box = labels.get(place);
      pin.hidden = !box;
      if (!box) continue;
      pin.style.left = box.left + "px";
      pin.style.top = box.top + "px";
      pin.style.width = box.width + "px";
      pin.classList.toggle("compact", box.compact);
      const [px, py] = view.pixel(place.x, place.z);
      const cx = box.left + box.width / 2,
        cy = box.top + box.height / 2;
      lines += `<path d="M${px} ${py}L${cx} ${cy}"/><circle cx="${px}" cy="${py}" r="4"/>`;
    }
    leaders.innerHTML = lines;
    notes.innerHTML = annotations(view, taken);
    const rule = view.ruler();
    ruler.textContent = rule.metres + " m";
    ruler.style.width = rule.length + "px";
    plus.disabled = scale >= view.maxScale;
    minus.disabled = scale <= view.minScale;
    describe();
    addStreets();
    addPark();
  }
  function frame(area: typeof mode) {
    mode = area;
    if (area === "here") view.locate(p);
    else if (area !== "free") view.focus(area);
    paint();
  }
  function changed() {
    mode = "free";
    paint();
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
      // A failed module or survey makes the remainder of this trip
      // unnecessary. Other users of the same files keep their downloads.
      controller.abort();
      if (pending === controller && atlas.open)
        status.textContent = "场景加载失败，请再次选择" + place.name + "重试";
    } finally {
      if (pending === controller) pending = undefined;
    }
  }
  for (const { place, pin, button } of markers) {
    for (const control of [pin, button]) {
      control.onclick = () => void choose(place);
      control.onpointerenter = control.onfocus = () => describe(place);
      control.onpointerleave = control.onblur = () => describe();
    }
  }
  for (const area of tabs) get(`[data-area="${area}"]`).onclick = () => frame(area);
  locate.onclick = () => frame("here");
  plus.onclick = () => {
    view.zoom(1.5);
    changed();
  };
  minus.onclick = () => {
    view.zoom(1 / 1.5);
    changed();
  };
  get(".close").onclick = close;
  atlas.oncancel = cancel;
  atlas.onclick = (e) => {
    if (e.target === atlas) close();
  };
  atlas.onkeydown = (e) => {
    if (e.code === "KeyM") {
      e.stopPropagation();
      if (!e.repeat) close();
    }
  };
  gestures(field, view, changed);
  const observer = new ResizeObserver(() => {
    if (!atlas.open || !field.clientWidth || !field.clientHeight) return;
    view.resize(field.clientWidth, field.clientHeight);
    frame(mode);
  });
  observer.observe(field);
  atlas.addEventListener(
    "close",
    () => {
      cancel();
      observer.disconnect();
    },
    { once: true },
  );
}
