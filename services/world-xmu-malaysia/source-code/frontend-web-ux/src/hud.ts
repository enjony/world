import type { createWorld } from "./world";
import type { Guide } from "./guide";
import {
  bearing,
  angleDelta,
  composition,
  findPlace,
  nearby,
  areaOf,
  groups,
  type Area,
  destinations,
  places,
  surroundings,
  route,
  search,
  type Place,
} from "./places";
import { type Explorer } from "./player";
import type { Journal, Photo } from "./progress";
import { distance, type Point } from "./survey";

const art = {
  building: '<path d="M2 9h20M4 9l8-5 8 5M5 12v6m4-6v6m6-6v6m4-6v6M3 21h18"/>',
  map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15"/>',
  album:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.15"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1.5v2M12 20.5v2M1.5 12h2m17 0h2M4.6 4.6 6 6m12 12 1.4 1.4m0-14.8L18 6M6 18l-1.4 1.4"/>',
  moon: '<path d="M21 13a9 9 0 0 1-10-10A9.3 9.3 0 1 0 21 13Z"/><path d="M17 3v5m-2.5-2.5h5"/>',
  camera:
    '<path d="M4 7h3l1.7-3h6.6L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  plane:
    '<path d="m3 15 7-5 .4-6c.5-2.4 2.7-2.4 3.2 0l.4 6 7 5v2l-7-2-.5 4 2.5 2v1l-4-1-4 1v-1l2.5-2-.5-4-7 2z"/>',
  bike: '<circle cx="5.2" cy="16.5" r="3.9"/><circle cx="18.8" cy="16.5" r="3.9"/><path d="M5 16.5 9 9h7l-5 7.5H5M7.5 6H11m-2.7.2L11 16.5M19 16.5 15 4h-2"/>',
  walk: '<circle cx="14" cy="4" r="1.6"/><path d="m5 22 5-5 2-9-4 2-2 4m7-6 2 4 5 1m-9 1 4 3 1 5"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  pointer: '<path d="M12 3 21 21l-9-4-9 4Z" fill="currentColor" stroke-width="1"/>',
  search: '<circle cx="10" cy="10" r="6.7"/><path d="m15 15 6 6"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  rotate: '<path d="M3 12c0-4.4 18-4.4 18 0 0 3.9-11 4.4-16.5 2.5M8 13l-4 1.5L6 18M12 4v5m0 6v5"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  down: '<path d="M12 3v18m-7-7 7 7 7-7"/>',
  up: '<path d="M12 21V3m-7 7 7-7 7 7"/>',
  pin: '<path d="M12 22s7.5-7.4 7.5-12.3a7.5 7.5 0 1 0-15 0C4.5 14.6 12 22 12 22Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4"/>',
  aim: '<circle cx="12" cy="12" r="7.7"/><path d="M3 12h4m10 0h4M12 3v4m0 10v4"/>',
  check: '<path d="m4 12 5 5 11-11"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01"/>',
};
type SymbolName = keyof typeof art;
export const svg = (name: SymbolName) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${art[name]}</svg>`;
export const key = (name: string) => `<kbd>${name}</kbd>`;
export function button(action: string, label: string, icon: SymbolName, cls = "", suffix = "") {
  return `<button class="${cls}" type="button" aria-label="${label}" title="${label}" data-action="${action}">${svg(icon)}${suffix}</button>`;
}
export type Action =
  | "map"
  | "close"
  | "camera"
  | "retryStatue"
  | "album"
  | "time"
  | "bike"
  | "fly"
  | "enter"
  | "help"
  | "zoomIn"
  | "zoomOut"
  | "center"
  | "districts"
  | "locate"
  | "rotate"
  | "tilt"
  | "walk"
  | "resume"
  | "navigate"
  | "cancelRoute"
  | "direct"
  | "inspect"
  | "pause"
  | "feedback"
  | "perspective"
  | "audio"
  | "recenter";
export type Panel = "walk" | "map" | "album" | "help" | "pause" | "feedback";
export const element = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id)! as E;
// Bundle each optional panel's CSS with its lazy JS. A failed request can
// then be retried as one unit, without mounting unstyled corner controls.
export function panelStyles(css: string) {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
}
const text = (id: string, value: string) => {
  const el = element(id);
  if (el.textContent !== value) el.textContent = value;
};
const labels = new Map<Place, HTMLButtonElement>();

function frame() {
  const ui = element("ui");
  ui.innerHTML = `
 <div class="field" id="field" hidden></div>
 <section id="atlas" hidden aria-label="三维校园地图">
  <svg id="route-line" aria-hidden="true"><path/><path/><circle id="route-end" r="6" hidden/></svg>
  <div id="markers"><div id="here" aria-label="当前位置">${svg("pointer")}</div></div>
  <div class="directory">
   <h2>厦门大学马来西亚分校<small lang="en">Xiamen University Malaysia</small></h2>
   <button id="dismiss-search" type="button" aria-label="收起搜索结果">收起</button>
   <div class="place-filters" role="group" aria-label="地点分类">
     ${Object.values(groups)
       .map(
         (name) =>
           `<button data-filter="${name}" aria-pressed="${name === "校园"}">${name}</button>`,
       )
       .join("")}
   </div>
   <label>${svg("search")}<input id="query" type="search" placeholder="地点、楼号或校外店铺" aria-label="查找地点或楼号" aria-controls="results" autocomplete="off" autocorrect="off" enterkeyhint="go" /></label>
   <div id="results"></div>
  </div>
  ${button("resume", "返回漫游", "walk", "map-button resume", "<span>返回漫游</span>")}
  <aside class="tools glass">
   ${button("locate", "我的位置", "aim")}${button("center", "全览", "expand")}
   ${button("rotate", "旋转地图", "rotate")}
   <button type="button" id="plan-view" data-action="tilt" title="切换到俯视" aria-label="切换到俯视">2D</button>
   ${button("zoomIn", "放大", "plus")}${button("zoomOut", "缩小", "minus")}
  </aside>
  <div id="itinerary" class="glass" hidden>
   <div><strong id="route-destination"></strong><span id="route-length" role="status"></span></div>
   <button type="button" data-action="resume" id="route-start">沿路走</button>
   <button type="button" data-action="direct">直达</button>
   ${button("cancelRoute", "结束路线", "close")}
  </div>
  <div class="map-tip glass">右键旋转 · 滚轮缩放 · 双击空地前往</div>
 </section>
 <dialog id="collection" aria-labelledby="dialog-title">
  <div class="dialog-head"><div><small>XMUM &nbsp; / &nbsp; CAMPUS WALK</small><h2 id="dialog-title"></h2></div>
  ${button("close", "关闭", "close", "round")}</div>
  <div id="contents"></div>
 </dialog>
 <div id="flash"></div>
 <div id="notice" role="status" hidden></div>`;
  for (const p of destinations) {
    const pin = document.createElement("button");
    pin.className = "pin";
    pin.hidden = true;
    if (p.category === "街区") {
      pin.classList.add("block-pin");
      pin.textContent = p.name.split(" · ")[0]!;
      pin.title = p.name + " · " + p.en;
      pin.setAttribute("aria-label", p.name);
    } else {
      pin.innerHTML = svg("pin") + p.name;
      pin.title = p.en;
    }
    pin.dataset.place = p.code;
    element("markers").append(pin);
    labels.set(p, pin);
  }
}
type PhotoScene = Pick<
  Awaited<ReturnType<typeof createWorld>>,
  "walk" | "statueState" | "hallPlan"
>;
export function createHud(
  player: Explorer,
  journal: Journal,
  scene: PhotoScene,
  action: (key: Action, place?: Place) => void,
) {
  frame();
  let panel: Panel = "walk";
  let walk: ReturnType<typeof import("./walk-controls").walkControls> | undefined;
  let toastTimer: number | undefined,
    viewId = 0;
  let forceHidden = false;
  let goal: Place | undefined;
  let preview: Photo | undefined;
  let previousTime: boolean | undefined;
  let target: Place | undefined;
  const dialog = element<HTMLDialogElement>("collection");
  const query = element<HTMLInputElement>("query");
  function notify(message: string) {
    text("notice", message);
    element("notice").hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      element("notice").hidden = true;
    }, 2800);
  }
  let filter: Area = "campus";
  const categories = document.querySelectorAll<HTMLButtonElement>(".place-filters button");
  function filtered() {
    if (query.value.trim()) return search(query.value);
    if (filter === "campus") return places;
    return surroundings.filter((p) => areaOf(p) === filter);
  }
  function directory() {
    const list = filtered();
    for (const b of categories)
      b.setAttribute(
        "aria-pressed",
        String(!query.value.trim() && b.dataset.filter === groups[filter]),
      );
    // Give each query a fresh scroll container. Setting scrollTop on
    // the old list cannot stop a touch fling already in the compositor.
    const result = document.createElement("div");
    result.id = "results";
    result.innerHTML =
      list
        .map(
          (p) => `<div class="result">
   <button data-preview="${p.code}" aria-label="查看${p.name}详情" title="查看${p.name}详情"><span>${p.category === "街区" ? p.code.toUpperCase() : p.category && p.category !== "建筑" ? p.category : /^[A-Z]/.test(p.code) ? p.code : svg(p.category ? "building" : "pin")}</span></button>
   <button data-place="${p.code}" title="前往${p.name}"><span>${p.name}<small>${p.en}</small></span></button>
   <button class="directions" aria-label="步行至${p.name}" title="步行至${p.name}" data-guide="${p.code}">${svg("walk")}</button>
  </div>`,
        )
        .join("") || "<p>没有匹配地点</p>";
    element("results").replaceWith(result);
    element("atlas").classList.toggle(
      "searching",
      !!query.value ||
        document.activeElement === query ||
        !!document.activeElement?.closest(".place-filters"),
    );
  }
  function browse(area: Area) {
    filter = area;
    query.value = "";
    directory();
  }
  const areas = Object.keys(groups) as Area[];
  categories.forEach((button, i) => {
    button.onclick = () => {
      browse(areas[i]!);
      element("atlas").classList.add("searching");
      action(filter === "campus" ? "center" : "districts");
    };
  });
  query.oninput = directory;
  query.onfocus = directory;
  query.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      // Opening the travel dialog moves focus to Cancel before the browser
      // dispatches Enter's default click. Consume just this search key.
      e.preventDefault();
      if (e.repeat) return;
      const place = filtered()[0];
      if (place) action("walk", place);
    }
  };
  element("ui").addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.preview) {
      action("inspect", findPlace(b.dataset.preview));
      return;
    }
    if (b.dataset.guide) {
      action("navigate", findPlace(b.dataset.guide));
      return;
    }
    if (b.dataset.place) {
      action("walk", findPlace(b.dataset.place));
      return;
    }
    if (b.dataset.action) action(b.dataset.action as Action, target);
    if (e.detail !== 0) b.blur();
  });
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    action("close");
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) action("close");
  });
  function view(mode: Panel, keepMap = false, feedback?: import("./feedback").FeedbackScene) {
    const current = ++viewId;
    if (panel === "feedback") element("contents").replaceChildren();
    panel = mode;
    document.body.dataset.panel = mode;
    element("field").hidden = mode !== "walk" || forceHidden;
    element("atlas").hidden = (mode !== "map" && !keepMap) || forceHidden;
    element("notice").hidden = true;
    if (dialog.open) dialog.close();
    if (mode === "map" && !keepMap) {
      browse(areaOf(nearby(player)));
    }
    if (mode === "pause" || mode === "feedback") {
      text("dialog-title", mode === "pause" ? "漫游已暂停" : "反馈问题");
      const contents = element("contents");
      if (mode === "pause") walk?.pauseMenu(contents);
      else if (feedback) {
        contents.textContent = "正在打开反馈…";
        void import("./feedback")
          .then(({ openFeedback }) => {
            if (current === viewId) openFeedback(contents, player, feedback);
          })
          .catch(() => {
            if (current === viewId) contents.textContent = "反馈未能载入，请关闭后重试。";
          });
      }
      dialog.showModal();
    }
    if (mode === "help" || mode === "album") {
      const count = journal.album.size;
      text(
        "dialog-title",
        mode === "help"
          ? keepMap
            ? "鸟瞰操作指南"
            : "操作指南"
          : `校园明信片　${count} / ${route.length}`,
      );
      element("contents").innerHTML =
        mode === "help" && keepMap
          ? `<div class="guide">
     <p>在白模中看清校舍轮廓，切到沙盘查看地貌与色彩。切换时保留当前视角。</p>
     <dl>
      <dt>移动地图</dt><dd>在左下角选择平移或旋转后拖动。用滚轮或双指捏合缩放，双指扭转可转向。鼠标右键拖动可随时旋转和俯仰。</dd>
      <dt>辨认方向</dt><dd>点指南针朝北俯视，点 2D 或 3D 切换俯角。点全览回到整个校区，点准星找到自己。</dd>
      <dt>查看地点</dt><dd>搜索中文、英文或楼号。点楼号或屋顶看详情，选「步行路线」从当前位置出发，选「进入漫游」直接到达。</dd>
      <dt>探索校外</dt><dd>选择「街区」查看 8 个方位。1 和 2 分别代表近、远两片街区。选择「建筑」，点地名左侧的楼形图标查看三视图。选择「生活」找餐馆、诊所和商店。手机上先点搜索框。</dd>
      <dt>前往校园</dt><dd>点地名或双击空地可直接前往。点「返回漫游」回到原处。浏览地图不会改动存档。</dd>
      <dt>分享视角</dt><dd>链条按钮复制视角链接，相机按钮保存不含控件的校园图。链接不包含玩家存档。</dd>
     </dl>
     <p>校外地图及店铺依据 OpenStreetMap 和公开资料重建。街区划分、招牌、未测楼高及外观为示意，商家与实际营业状态可能有变化。</p>
     <p>键盘可用 WASD 平移，− 和 + 缩放，V 切换俯角，M 返回漫游。</p>
    </div>`
          : mode === "help"
            ? `<div class="guide">
     <p>跟着金色箭头靠近取景点，对准地标按快门。集齐七张明信片，也可以随时打开地图，自由探索校园。</p>
     <dl>
      <dt>移动</dt><dd>WASD 或摇杆，按住 Shift 或「冲刺」加速，空格跳跃</dd>
      <dt>环顾</dt><dd>拖动、方向键或单击锁定鼠标，Esc 释放</dd>
      <dt>人称</dt><dd>按 V 或点右上角的人称按钮切换第一、第三人称。遇到遮挡时镜头会自动靠近。拍明信片时自动隐藏角色。</dd>
      <dt>骑行</dt><dd>E 上车或下车。右上角显示实际地面时速，倒行时标有 R。</dd>
      <dt>百姓大楼</dt><dd>步行靠近正门，按 R 或点按提示开门。沿小地图金线找出口，点「正门出口」对准下一段路，到转角再点一次。出门后门会自动关闭。</dd>
      <dt>飞行</dt><dd>F 起降，空格上升，Q 下降，在空地降落</dd>
      <dt>拍照</dt><dd>C 拍照，P 打开相册。把地标移到画面中央，出现“已对准”后拍照即可集章。</dd>
      <dt>视角回正</dt><dd>点右上角准星回正视角。靠近取景点时对准地标，沿路线行进时对准下一段路。</dd>
      <dt>地图</dt><dd>点左上角小地图，按 M 或 Esc。点楼号或屋顶查看详情，点地名或双击空地前往。</dd>
      <dt>校外生活</dt><dd>点地图搜索框，在「街区」「建筑」「生活」中选择目的地。店铺和入口为示意，位置与营业状态以现场为准。</dd>
      <dt>地图图层</dt><dd>切换建筑白模和彩色沙盘。点图层按钮切换树木和地名，也可复制当前视角的链接。</dd>
      <dt>查看建筑</dt><dd>右键拖动或双指旋转地图。按 V 切换俯视，点全览恢复初始角度。</dd>
      <dt>步行路线</dt><dd>在地图列表中选择右侧的行走图标。金色箭头会指向下一个转弯处。打开地图可结束引导或直接前往。</dd>
      <dt>画面</dt><dd>T 切换日照，H 隐藏或显示界面</dd>
     </dl>
     <p>校外地图 © OpenStreetMap contributors（ODbL 1.0），建筑轮廓补充自 Microsoft Global ML Building Footprints。</p>
     <p>存档只留在本浏览器。照片可在相册下载，重拍会更新同一地点的明信片。</p></div>`
            : '<p class="hint">正在打开相册…</p>';
      if (mode === "album")
        void import("./album")
          .then(({ openAlbum }) => {
            if (current === viewId)
              openAlbum(element("contents"), journal, preview, {
                camera: svg("camera"),
                save: svg("save"),
              });
          })
          .catch(() => {
            if (current === viewId) text("contents", "相册载入失败，请重新打开。");
          });
      dialog.showModal();
    }
  }
  function itinerary(guide: Guide) {
    const p = guide.target;
    element("itinerary").hidden = !p;
    element("atlas").classList.toggle("guiding", !!p);
    if (!p) return;
    text("route-destination", p.name);
    text(
      "route-length",
      guide.searching
        ? "正在规划…"
        : guide.path
          ? "步行约 " + Math.ceil(guide.path.remaining) + " m"
          : "暂无路线",
    );
    element("route-start").hidden = !guide.path;
  }
  function update(evening: boolean, guide: Guide) {
    if (panel !== "walk" || forceHidden) return;
    if (evening !== previousTime) {
      const toggle = element("field").querySelector<HTMLButtonElement>(".time-toggle")!;
      toggle.innerHTML = svg(evening ? "moon" : "sun");
      toggle.title = evening ? "切换到白天" : "切换到黄昏";
      toggle.setAttribute("aria-label", toggle.title);
      previousTime = evening;
    }
    const closest = nearby(player);
    element("open-door").hidden = !player.atDoor;
    const flight = player.ride === "fly",
      bike = player.ride === "bike";
    text("bike-label", bike ? "下车" : "骑行");
    text("fly-label", player.landing ? "复飞" : flight ? "降落" : "飞行");
    text("counter", journal.album.size + " / " + route.length);
    if (document.body.dataset.ride !== player.ride) document.body.dataset.ride = player.ride;
    element("altitude").hidden = !flight;
    if (flight) text("height", Math.max(0, player.height).toFixed(0) + " m");
    const next = route.find((p) => !journal.album.has(p.code));
    const near = route.find((p) => !composition(p, player).remaining && !journal.album.has(p.code));
    const chosen = guide.target ?? near ?? goal ?? next;
    target = chosen;
    const exit = walk?.update(guide, closest, chosen, scene.hallPlan);
    const mission = element("mission");
    const pending =
      !guide.target && near?.code === "statue" && player.canShoot && scene.statueState !== "ready";
    mission.toggleAttribute("disabled", pending && scene.statueState === "loading");
    function indicator(icon: "pointer" | "check" | "camera" | "down", angle = 0, ready = false) {
      const arrow = element("arrow");
      if (arrow.dataset.icon !== icon) {
        arrow.innerHTML = svg(icon);
        arrow.dataset.icon = icon;
      }
      arrow.style.transform = icon === "pointer" ? "rotate(" + angle + "rad)" : "";
      mission.classList.toggle("ready", ready);
    }
    function pointTo(waypoint: Point) {
      indicator("pointer", angleDelta(player.yaw, bearing(player, waypoint)));
    }
    if (exit) {
      pointTo(exit.next);
      mission.dataset.action = "recenter";
      mission.setAttribute("aria-label", "转向正门出口");
      text("mission-title", "点按转向");
      text("objective", "正门出口　" + Math.ceil(exit.remaining) + " m");
      return;
    }
    if (!chosen) {
      text("mission-title", "校园明信片");
      text("objective", "已集齐 · 打开相册");
      if (mission.dataset.action !== "album") {
        indicator("check");
        mission.dataset.action = "album";
        mission.setAttribute("aria-label", "查看校园明信片");
      }
      return;
    }
    const { remaining, look, vertical, turn, ready } = composition(chosen, player, scene.walk);
    if (guide.target) {
      pointTo(guide.path?.next ?? chosen.spawn);
      mission.dataset.action = "navigate";
      mission.setAttribute("aria-label", "查看前往" + chosen.name + "的路线");
      text(
        "mission-title",
        guide.path
          ? "步行路线 · " + Math.ceil(guide.path.remaining) + " m"
          : guide.searching
            ? "正在规划路线"
            : "点按重新规划",
      );
      text("objective", chosen.name);
      return;
    }
    if (pending) {
      const loading = scene.statueState === "loading";
      indicator("camera");
      mission.dataset.action = "retryStatue";
      mission.setAttribute("aria-label", loading ? "正在载入陈嘉庚像" : "重新载入陈嘉庚像");
      text("mission-title", loading ? "正在载入" : "未能载入 · 点按重试");
      text("objective", chosen.name);
      return;
    }
    const canCapture = ready && player.canShoot;
    const heading = remaining ? angleDelta(bearing(player, chosen.spawn), player.yaw) : look;
    indicator(
      canCapture ? "camera" : flight && !remaining ? "down" : "pointer",
      -heading,
      canCapture,
    );
    mission.dataset.action = canCapture ? "camera" : "navigate";
    mission.setAttribute(
      "aria-label",
      canCapture ? "拍摄" + chosen.name : "查看" + chosen.name + "取景点",
    );
    text("mission-title", canCapture ? "已对准 · 按快门" : "校园明信片 · 取景点");
    const hint = remaining
      ? Math.round(distance(player, chosen.spawn)) + " m"
      : flight
        ? "请降落"
        : canCapture
          ? "拍照"
          : !player.canShoot
            ? "落地后拍照"
            : turn
              ? look > 0
                ? "向左看"
                : "向右看"
              : vertical > 0
                ? "抬头"
                : "低头";
    text("objective", chosen.name + "　" + hint);
  }
  function snap(item: Photo) {
    const match = player.canShoot && route.find((p) => composition(p, player, scene.walk).ready);
    const flash = element("flash");
    flash.animate([{ opacity: 0.84 }, { opacity: 0 }], { duration: 270 });
    if (!match) {
      preview = item;
      notify("已拍摄 · 可在相册下载，靠近并对准地标可集章");
      return;
    }
    if (match.code === "statue" && scene.statueState !== "ready") {
      preview = item;
      notify("已拍摄 · 雕像未入镜，请在相册查看最近随拍");
      return;
    }
    const again = journal.album.has(match.code);
    const saved = journal.take(match.code, item);
    if (goal === match) goal = undefined;
    const count = journal.album.size;
    notify(
      !saved
        ? "已拍摄 · 无法存入本机，请在相册下载"
        : again
          ? "已更新 · " + match.name
          : count === route.length
            ? "七张明信片已集齐！"
            : `已收集 · ${match.name}　${count} / ${route.length}`,
    );
  }
  function hide(value: boolean) {
    forceHidden = value;
    element("ui").hidden = value;
    element("field").hidden = panel !== "walk" || forceHidden;
    element("atlas").hidden = panel !== "map" || forceHidden;
  }
  return {
    view,
    notify,
    update,
    snap,
    labels,
    browse,
    get area() {
      return filter;
    },
    hide,
    itinerary,
    get walk() {
      return walk;
    },
    mount(module: typeof import("./walk-controls"), plan: import("./radar").Chart) {
      walk ??= module.walkControls(plan, player, notify);
    },
    goal(p?: Place) {
      goal = p && route.includes(p) && !journal.album.has(p.code) ? p : undefined;
    },
    get panel() {
      return panel;
    },
    get hidden() {
      return forceHidden;
    },
  };
}
