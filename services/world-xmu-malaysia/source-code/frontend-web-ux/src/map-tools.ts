import { districtMap, frameDistrict } from "./district-map";
import { mapSurface } from "./map-ground";
import css from "./map-tools.css?inline";
import { element, panelStyles, svg, type Action } from "./hud";
import type { Place } from "./places";
import { px } from "./survey";
import type { createWorld } from "./world";
import type { Atlas } from "./atlas";
import { modelHeight, pickBuilding } from "./map-picking";

type World = Awaited<ReturnType<typeof createWorld>>;

const icon = (d: string) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const layersIcon = icon("m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5");
const cross = icon("M6 6l12 12M18 6 6 18");
const closeup = icon("M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M9 12h6m-3-3v6");
const outline = icon("m3 6.5 9-4 9 4v11l-9 4-9-4z M3 6.5l9 4 9-4m-9 4v11");
const paint = icon("M3 19V5h18v14z M3 15l5-5 6 6 3-3 4 4 M15 8h1");
const arrow = icon("M4 12h16m-6-6 6 6-6 6");
const chain = icon("M8 14l8-5M9 6l2-2a5 5 0 0 1 7 7l-2 2M8 11l-2 2a5 5 0 0 0 7 7l2-2");
const pan = icon("M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3");

// Keep a horizontal distance readable while rotating the oblique view.
// Tilt affects distances into the screen, not the horizontal axis.
export function scaleBar(zoom: number) {
  const pixelsPerMetre = px * zoom;
  const nominal = 82 / pixelsPerMetre;
  const step = 10 ** Math.floor(Math.log10(nominal));
  const metres = step * (nominal >= step * 5 ? 5 : nominal >= step * 2 ? 2 : 1);
  return { metres, width: pixelsPerMetre * metres };
}

export function mapTools(
  game: World,
  atlas: Atlas,
  action: (key: Action, p?: Place) => void,
  mode: (white: boolean) => void,
  viewChanged: () => void,
  notify: (message: string) => void,
  capture: () => HTMLCanvasElement,
) {
  game.land.prepareMap(mapSurface);
  const root = element("atlas");
  panelStyles(css);
  root.insertAdjacentHTML(
    "beforeend",
    `
  <a class="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" title="校外地图数据与许可">© OpenStreetMap contributors</a>
  <div class="map-display" role="group" aria-label="地图显示">
   <button id="white-model" aria-label="建筑白模" title="建筑白模">${outline}白模</button>
   <button id="color-model" aria-label="彩色沙盘" title="彩色沙盘">${paint}沙盘</button>
   <button id="map-layers" aria-label="图层与链接" aria-expanded="false" aria-controls="layers" title="图层与链接">${layersIcon}</button>
  </div>
  <button id="retry-map" hidden></button>
  <button class="map-bearing" id="north" aria-label="朝北俯视" title="朝北俯视">
   <span><b>N</b><svg viewBox="0 0 20 23" aria-hidden="true"><path fill="#bc482e" d="M10 1 3 12l7-2 7 2z"/><path fill="#78958c" d="m10 22 7-10-7 2-7-2z"/></svg></span>
  </button>
  <nav class="sky-actions" aria-label="鸟瞰工具">
   <button id="share-view" aria-label="分享当前视角" title="分享当前视角">${chain}</button>
   <button id="save-view" aria-label="保存校园图片" title="保存校园图片">${svg("camera")}</button>
   <button id="map-help" data-action="help" aria-label="鸟瞰操作指南" title="鸟瞰操作指南 (/)">${svg("help")}</button>
  </nav>
  <div class="map-navigation">
   <div id="drag-mode" role="group" aria-label="拖动地图">
    <button id="pan-drag" aria-pressed="true" title="拖动平移" aria-label="拖动平移">${pan}平移</button>
    <button id="orbit-drag" aria-pressed="false" title="拖动旋转" aria-label="拖动旋转">${svg("rotate")}旋转</button>
   </div>
   <div class="map-scale"><span id="distance-label"></span><i id="ruler"></i></div>
  </div>
  <section id="layers" aria-label="地图图层" hidden>
   <button id="names-layer">地名标注<i></i></button>
   <button id="trees-layer">校园植被<i></i></button>
   <button id="view-link">复制视角链接${chain}</button>
   <input id="link-text" aria-label="地图视角链接" readonly hidden/>
  </section>
  <section id="inspection" aria-label="地点详情" hidden>
   <button id="unselect" aria-label="关闭地点详情">${cross}</button>
   <small id="site-meta"></small>
   <button id="open-plates" hidden>三视图</button>
   <strong id="site-title"></strong>
   <span id="site-english" lang="en"></span>
   <div>
    <button id="frame-site" aria-label="聚焦选中地点" title="聚焦选中地点">${closeup}</button>
    <button id="route-site">步行路线</button>
    <button id="visit-site">进入漫游${arrow}</button>
   </div>
  </section>`,
  );
  root.querySelector(".sky-actions")!.append(root.querySelector(".resume")!);
  const panel = element("inspection");
  const retry = element<HTMLButtonElement>("retry-map");
  const layers = element("layers");
  const link = element<HTMLInputElement>("link-text");
  const state = game.atlas;
  const drawDistricts = districtMap(root, atlas);
  const pressed = (id: string, on: boolean) => element(id).setAttribute("aria-pressed", String(on));
  function layout() {
    drawDistricts(state.blocks);
    const { metres, width } = scaleBar(atlas.view.zoom);
    const label = element("distance-label");
    if (label.textContent !== metres + " m") label.textContent = metres + " m";
    element("ruler").style.width = width + "px";
    element("north").style.setProperty("--north", atlas.north + "rad");
  }
  atlas.onLayout = layout;
  let layerOrigin = "map-layers";
  function showLayers(open: boolean, origin = "map-layers") {
    const restore = !open && layers.contains(document.activeElement);
    if (open) layerOrigin = origin;
    layers.hidden = !open;
    element("map-layers").setAttribute("aria-expanded", String(open));
    link.hidden = true;
    if (restore) element(layerOrigin).focus({ preventScroll: true });
    atlas.dirty = true;
  }
  const plates = element<HTMLButtonElement>("open-plates");
  plates.onclick = async () => {
    const at = atlas.selected;
    if (!at || at.category !== "建筑") return;
    plates.disabled = true;
    try {
      const { showPlates } = await import("./site-plates");
      if (atlas.selected === at && !root.hidden) showPlates(at);
    } catch {
      notify("图纸查看器载入失败，请重试");
    } finally {
      plates.disabled = false;
    }
  };
  function description(p: Place) {
    plates.hidden = p.category !== "建筑";
    const height = modelHeight(game, p);
    const origin =
      p.category === "建筑"
        ? "校外建筑 · Blender"
        : p.category
          ? "校园周边 · " + p.category
          : p.id
            ? "厦大校园地图 · " + p.id
            : "校园游览点";
    element("site-meta").textContent = origin + (height ? " · 模型约 " + height + " 米" : "");
  }
  function frame(p: Place, zoom?: number) {
    if (!frameDistrict(atlas, p, state, zoom)) atlas.frame(p, zoom);
  }
  function select(p?: Place, focus = false) {
    showLayers(false);
    if (focus || p !== atlas.selected) viewChanged();
    panel.hidden = !p;
    atlas.selected = p;
    state.selection = p?.code ?? "";
    root.classList.toggle("inspecting", !!p);
    if (p) {
      description(p);
      element("site-title").textContent = (/^[A-Z]/.test(p.code) ? p.code + "  " : "") + p.name;
      element("site-english").textContent = p.en;
      element("query").blur();
      root.classList.remove("searching");
      if (focus) frame(p);
    }
    atlas.dirty = true;
  }
  function sync() {
    if (atlas.selected) description(atlas.selected);
    pressed("white-model", state.white);
    pressed("color-model", !state.white);
    pressed("names-layer", atlas.showNames);
    pressed("trees-layer", state.trees);
    atlas.dirty = true;
  }
  // Mobile search temporarily hides the model tabs and return button.
  // Restore them when keyboard focus leaves the search results.
  root.addEventListener("focusin", (e) => {
    if (
      e.target instanceof Element &&
      !e.target.closest(".directory") &&
      root.classList.contains("searching")
    ) {
      root.classList.remove("searching");
      atlas.dirty = true;
    }
  });
  function close() {
    if (
      root.classList.contains("searching") &&
      (document.activeElement === element("query") ||
        matchMedia("(pointer:coarse),(max-width:740px)").matches)
    ) {
      root.classList.remove("searching");
      element(state.white ? "white-model" : "color-model").focus({ preventScroll: true });
      atlas.dirty = true;
      return true;
    }
    if (!layers.hidden) {
      showLayers(false);
      return true;
    }
    if (atlas.selected) {
      select();
      return true;
    }
    return false;
  }
  function reset() {
    if (!layers.hidden) showLayers(false);
    if (atlas.selected) select();
  }
  function busy(white?: boolean) {
    // Pressed identifies the model on screen. Signal a pending request
    // separately so the player can still switch back on a slow connection.
    element("white-model").setAttribute("aria-busy", String(white === true));
    element("color-model").setAttribute("aria-busy", String(white === false));
    retry.hidden = true;
    atlas.dirty = true;
  }
  function failed(white: boolean) {
    busy();
    retry.hidden = false;
    retry.textContent = (white ? "白模" : "沙盘") + "未完全载入 · 点按重试";
    retry.onclick = () => mode(white);
  }
  function pick(x: number, y: number) {
    if (!layers.hidden) {
      showLayers(false);
      return;
    }
    if (root.classList.contains("guiding")) return;
    select(pickBuilding(game, x, y));
  }
  function viewURL() {
    const url = new URL("/sky-view", location.origin);
    const params = url.searchParams;
    params.set("mode", state.white ? "whitebox" : "sandbox");
    atlas.writeView(params);
    if (!state.trees) params.set("trees", "0");
    return url;
  }
  async function share(origin = "map-layers") {
    if (document.body.dataset.mapReady === "loading") {
      notify("请等地图载入完成后再分享");
      return;
    }
    const url = viewURL().href;
    try {
      await navigator.clipboard.writeText(url);
      showLayers(false);
      notify("地图视角链接已复制");
    } catch {
      showLayers(true, origin);
      link.value = url;
      link.hidden = false;
      link.select();
      link.scrollIntoView({ block: "nearest", inline: "nearest" });
      atlas.dirty = true;
    }
  }
  function saveImage() {
    if (document.body.dataset.mapReady !== "yes") {
      notify("请等地图载入完成后再保存");
      return;
    }
    const name = state.white ? "建筑白模" : "彩色沙盘";
    const place = atlas.selected?.name;
    try {
      capture().toBlob(
        (blob) => {
          if (!blob) {
            notify("图片生成失败，请重试");
            return;
          }
          const save = document.createElement("a");
          save.href = URL.createObjectURL(blob);
          save.download = ["XMUM", name, place].filter(Boolean).join("-") + ".jpg";
          save.click();
          window.setTimeout(() => URL.revokeObjectURL(save.href), 30000);
        },
        "image/jpeg",
        0.94,
      );
    } catch {
      notify("图片生成失败，请重试");
    }
  }
  function drag(orbit: boolean) {
    atlas.rotateDrag = orbit;
    pressed("pan-drag", !orbit);
    pressed("orbit-drag", orbit);
    showLayers(false);
  }
  element("pan-drag").onclick = () => drag(false);
  element("orbit-drag").onclick = () => drag(true);
  element("share-view").onclick = () => void share("share-view");
  element("save-view").onclick = saveImage;
  element("white-model").onclick = () => {
    showLayers(false);
    mode(true);
  };
  element("color-model").onclick = () => {
    showLayers(false);
    mode(false);
  };
  element("map-layers").onclick = (e) => {
    const open = layers.hidden;
    showLayers(open);
    if (open && e.detail === 0) element("names-layer").focus({ preventScroll: true });
  };
  element("view-link").onclick = () => void share();
  element("names-layer").onclick = () => {
    atlas.showNames = !atlas.showNames;
    sync();
    viewChanged();
  };
  element("trees-layer").onclick = () => {
    state.trees = !state.trees;
    sync();
    viewChanged();
  };
  element("north").onclick = () => atlas.faceNorth();
  element("dismiss-search").onclick = close;
  element("query").addEventListener("focus", reset);
  element("unselect").onclick = () => select();
  element("frame-site").onclick = () => {
    if (atlas.selected) {
      frame(atlas.selected);
      viewChanged();
    }
  };
  element("visit-site").onclick = () => {
    if (atlas.selected) action("walk", atlas.selected);
  };
  element("route-site").onclick = () => {
    if (atlas.selected) action("navigate", atlas.selected);
  };
  function restore(query: URLSearchParams, site?: Place) {
    atlas.showNames = query.get("labels") !== "0";
    state.trees = query.get("trees") !== "0";
    if (site) {
      select(site);
      if (!query.has("u") && !query.has("v"))
        frame(site, query.has("zoom") ? atlas.view.zoom : undefined);
    }
    sync();
  }
  sync();
  // A visitor may already be searching when these lazy styles widen
  // the sheet. Place the pins before the browser paints the wider panel.
  if (!root.hidden) atlas.layoutPins();
  return { pick, select, reset, close, sync, restore, busy, failed, depart };
}

// Keep the chosen place visible during the first ground download. A native
// modal holds focus and keeps the map behind it from accepting a second tap.
function depart(place: Place | undefined, cancel: () => void) {
  const dialog = document.createElement("dialog");
  dialog.id = "departure";
  dialog.setAttribute("aria-labelledby", "departure-label");
  dialog.innerHTML = `${svg("walk")}<span id="departure-label" role="status"></span><button type="button">取消</button>`;
  document.body.append(dialog);
  element("departure-label").textContent = place ? "正在前往" + place.name : "正在进入校园…";
  function dismiss() {
    dialog.close();
    dialog.remove();
  }
  function stay() {
    cancel();
    dismiss();
  }
  dialog.querySelector("button")!.onclick = stay;
  dialog.oncancel = (e) => {
    e.preventDefault();
    stay();
  };
  // Do not let a held search/visit shortcut repeat on the new focus.
  dialog.onkeydown = (e) => {
    if (e.repeat) e.preventDefault();
  };
  dialog.showModal();
  return dismiss;
}
