/** @jsxImportSource ../../shared/dom */
import type { PrepareArrival } from "./atlas";
import { Vector3, type Scene, type DirectionalLight, type PerspectiveCamera } from "three";
import { campusPlaces, publicMap, searchPlaces, walkStart, type Place } from "./campus-index";
import { eastKey, eastOutline, eastNotice } from "./east-slope";
import { museumVisit } from "./museum-tour";
import { mobileOverview } from "./mobile-overview";
import { birdCamera } from "./bird-camera";
import { distance, type Game, type Point, type WalkTarget } from "./game";
import { sunVector } from "./light-study";
import { terrainHeight } from "./relief";
import "./bird-view.css";

const el = (id: string) => document.getElementById(id)!;
// Both the building and the dining POI lead to the same public door.
const approaches: Record<string, [string, string]> = {
  科学艺术中心: ["西广场大阶", "从映雪楼一侧的西广场上宽阶，左手是芙蓉湖。到顶后可横穿门廊。"],
  科艺中心侧梯: ["芙蓉路南梯", "从芙蓉路直上二楼门廊。去西广场大阶，请搜「科艺中心西梯」。"],
  芙蓉餐厅: ["一至三楼", "从中庭左侧上二楼，在平台向右折返上三楼，再右转进入连廊。"],
  南光餐厅: ["一至二楼", "从东门直走上楼，在半层平台向右折返到二楼。"],
};
function Explorer() {
  return (
    <section id="bird" hidden aria-label="思明校区鸟瞰">
      <div className="birdFind">
        <div className="birdSearch">
          <button
            id="birdDirectory"
            title="全部地点"
            aria-label="打开地点目录"
            aria-expanded="false"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m3 8 9-5 9 5M3 10h18M5 13v5m5-5v5m4-5v5m5-5v5M3 21h18" />
            </svg>
          </button>
          <input
            id="birdSearch"
            type="search"
            autocomplete="off"
            spellcheck="false"
            placeholder="搜索思明校区楼宇、院系、景点"
            aria-label="搜索校园地点"
          />
          <button id="birdStarred" title="我的收藏" aria-label="只看收藏" aria-pressed="false">
            ☆
          </button>
        </div>
        <div id="birdResults" hidden>
          <div className="birdFilter">
            <select aria-label="筛选地点类别" id="birdFilter">
              <option value="">全部类别</option>
            </select>
            <small id="birdCount" role="status" />
            <button id="birdFold">收起</button>
          </div>
          <div id="birdList" aria-label="匹配地点"></div>
        </div>
      </div>
      <button id="birdExit">
        返回游戏 <kbd>Esc</kbd>
      </button>
      <svg id="birdBoundary" aria-hidden="true">
        <path id="birdTrace" />
      </svg>
      <div id="birdLabels"></div>
      <div className="birdTools">
        <button id="birdNorth" aria-label="朝北" title="朝北">
          <span>北</span>
          <svg viewBox="0 0 24 24">
            <path d="M12 2 4 21l8-4 8 4Z" />
          </svg>
        </button>
        <button id="birdRotate" aria-label="转动视角" title="转动视角">
          ↻
        </button>
        <button id="birdZoomIn" aria-label="放大" title="放大">
          ＋
        </button>
        <button id="birdZoomOut" aria-label="缩小" title="缩小">
          −
        </button>
        <button id="birdReset" aria-label="全景复位" title="复位">
          <svg viewBox="0 0 24 24">
            <path d="M8 3H3v5m0 8v5h5m8 0h5v-5m0-8V3h-5" />
            <circle cx="12" cy="12" r="4" />
          </svg>
        </button>
        <button id="birdNames" aria-label="显示地名" title="地名" aria-pressed="true">
          名
        </button>
      </div>
      <div id="birdDetails" hidden>
        <div className="birdTitle">
          <div>
            <small id="birdKind" />
            <h2 id="birdName"></h2>
          </div>
          <button id="birdStar" aria-label="收藏地点" aria-pressed="false">
            ☆
          </button>
          <button id="birdClear" aria-label="取消选择">
            ×
          </button>
        </div>
        <p id="birdAlias"></p>
        <div className="birdLinks">
          <button id="birdWalk">在此步行</button>
          <button id="birdPoint">指引方向</button>
          <button id="birdScene">取景</button>
          <button id="birdMuseum" hidden>
            展馆
          </button>
          <a id="birdSource" target="_blank" rel="noopener noreferrer">
            校图 ↗
          </a>
        </div>
      </div>
      <div id="birdTip">拖动平移 · 滚轮缩放 · 右键拖动环视</div>
      <small id="birdCredit">
        思明校区 · 游戏示意　
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OSM
        </a>
      </small>
    </section>
  );
}

const bookmarkKey = "world-xmu:stars:v1";
function bookmarks() {
  try {
    const data = JSON.parse(localStorage.getItem(bookmarkKey) ?? "[]");
    if (Array.isArray(data)) return new Set<string>(data.filter((v) => typeof v === "string"));
  } catch {
    /* local storage may be unavailable in private tabs */
  }
  return new Set<string>();
}

export function birdView(
  camera: PerspectiveCamera,
  sun: DirectionalLight,
  scene: Scene,
  game: Game,
  sunlight: (sun: DirectionalLight, extent: number) => void,
  close: () => void,
  follow: (point: WalkTarget, walked: boolean) => void,
  requestStations: () => void,
  prepareArrival: PrepareArrival,
) {
  document.body.append(Explorer());
  const detail = el("world").dataset.quality === "mobile" ? mobileOverview(scene, sun) : undefined;
  const root = el("bird"),
    labels = el("birdLabels"),
    results = el("birdResults");
  const active = () => !root.hidden;
  const search = el("birdSearch") as HTMLInputElement;
  const filter = el("birdFilter") as HTMLSelectElement;
  for (const k of new Set(campusPlaces.map((p) => p.kind))) filter.add(new Option(k, k));
  const stars = bookmarks();
  let selected: Place | undefined;
  let favorites = false,
    names = true;
  const ranked = campusPlaces.slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const view = birdCamera(camera, active, (x, y) => {
    if (!results.hidden) {
      fold(true);
      return;
    }
    let closest: Place | undefined;
    let best = 24;
    for (const p of ranked) {
      const q = project(p);
      const d = Math.hypot(x - q.x, y - q.y);
      if (q.depth >= -1 && q.depth <= 1 && d < best) {
        best = d;
        closest = p;
      }
    }
    choose(closest);
  });
  const scratch = new Vector3();
  function project(p: Point) {
    // The central ridge leaves the frame when the camera faces the west
    // steps. Anchor the selected label above the same flight the player
    // looks at. Keep the survey pin for the campus overview.
    const aim = selected?.key === "b382415" && p === selected ? selected.look : undefined;
    const x = aim?.[0] ?? p.x,
      z = aim?.[1] ?? p.z;
    const h = terrainHeight(x, z);
    const roof = game.roofHeight?.(x, z);
    scratch.set(x, Math.max(h + 3, roof ?? 0), z).project(camera);
    return {
      x: ((scratch.x + 1) * innerWidth) / 2,
      y: ((1 - scratch.y) * innerHeight) / 2,
      depth: scratch.z,
    };
  }
  function fold(hidden: boolean) {
    results.hidden = hidden;
    el("birdDirectory").setAttribute("aria-expanded", String(!hidden));
    if (hidden) search.blur();
    root.classList.toggle("searching", !hidden);
  }
  function star(id: string, value: boolean) {
    el(id).textContent = value ? "★" : "☆";
    el(id).setAttribute("aria-pressed", String(value));
  }
  const landscapeRange = 510;
  // Frame the approach from the same side as the pedestrian. A camera
  // over the opposite bank hides the entire west flight behind the roof.
  let inset = 0;
  function frameApproach(p: Place) {
    const { x, z, yaw } = walkStart(p);
    view.focus({ x, z }, 164);
    view.state.yaw = 0.2 - yaw;
    view.state.pitch = 0.61;
    inset = 0;
  }
  function clearCard(p: Place) {
    // Metres to the left of the entrance at the overview scale. Apply
    // only the difference on rotation to preserve manual panning and zoom.
    const shift = innerHeight <= 540 && innerWidth > innerHeight ? 26 : 0;
    if (shift === inset) return;
    const { yaw } = walkStart(p);
    view.state.x += (inset - shift) * Math.cos(yaw);
    view.state.z += (inset - shift) * Math.sin(yaw);
    inset = shift;
  }
  function choose(p?: Place) {
    fold(true);
    selected = p;
    el("birdDetails").hidden = !p;
    el("birdTip").hidden = !!p;
    if (!p) return;
    if (p.kind === "交通") requestStations();
    if (p.access || approaches[p.name]) frameApproach(p);
    else view.focus(p, p.kind === "校园风光" ? landscapeRange : 330);
    el("birdName").textContent = p.name;
    const metres = Math.round(distance(game.subject, walkStart(p)));
    el("birdKind").textContent =
      p.kind +
      "  /  " +
      (p.access?.label ??
        approaches[p.name]?.[0] ??
        (p.key.startsWith("b") ? "校图区域" : "地点")) +
      "  ·  直线 " +
      metres +
      " 米";
    const hint = el("birdAlias");
    const medical = p.name.startsWith("AED");
    hint.textContent = medical
      ? "游戏仅标示附近楼宇，急救设备位置请查看厦大校图和现场标识。"
      : (p.access?.hint ?? approaches[p.name]?.[1] ?? p.aliases?.join(" · ") ?? "");
    if (p.key === eastKey) hint.textContent = eastNotice;
    if (p.kind === "交通")
      hint.textContent =
        p.key === "p389912"
          ? "校图为名仕旧址，游戏在现行往珍珠湾方向站台候车。"
          : p.key === "p389909"
            ? "游戏在胡里山路边站候车，前往厦大白城。"
            : "游戏按公交图中的模拟站台定位。实际出行请查公交公告。";
    hint.hidden = !hint.textContent;
    const link = el("birdSource") as HTMLAnchorElement;
    const origin = p.origin?.url ?? publicMap(p);
    link.textContent = (p.origin?.label ?? "校图") + " ↗";
    link.hidden = !origin;
    if (origin) link.href = origin;
    const exhibit = museumVisit(p.key);
    el("birdScene").hidden = !p.view;
    el("birdScene").textContent = exhibit && exhibit === p.view ? "展馆取景" : "取景";
    el("birdMuseum").hidden = !exhibit || exhibit === p.view;
    el("birdWalk").textContent = medical ? "在楼外步行" : "在此步行";
    if (p.key === eastKey) el("birdWalk").textContent = "在坡顶步行";
    el("birdPoint").hidden = medical;
    el("birdPoint").textContent = game.walkingOnGround ? "步行导航" : "指引方向";
    star("birdStar", stars.has(p.key));
  }
  function find() {
    const rows = searchPlaces(search.value, filter.value).filter(
      (p) => !favorites || stars.has(p.key),
    );
    const list = el("birdList");
    list.scrollTop = 0;
    el("birdCount").textContent = rows.length + " 处";
    const buttons = rows.map((p) => {
      const item = document.createElement("button"),
        meta = document.createElement("small");
      item.dataset.key = p.key;
      const label =
        p.access?.label ?? (p.key.startsWith("p") ? undefined : approaches[p.name]?.[0]);
      meta.textContent = p.kind + " · " + (label ?? (p.key.startsWith("b") ? "区域" : "地点"));
      item.append((stars.has(p.key) ? "★  " : "") + p.name, meta);
      item.onclick = () => choose(p);
      return item;
    });
    list.replaceChildren(...buttons);
    if (!rows.length)
      list.textContent = favorites ? "暂无匹配的收藏地点" : "没有匹配的地点，请换个名字试试";
    fold(false);
  }
  const clear = () => choose();
  const reset = () => {
    clear();
    view.reset();
  };
  el("birdDirectory").onclick = () => (results.hidden ? find() : fold(true));
  el("birdFold").onclick = () => fold(true);
  search.onfocus = search.oninput = filter.onchange = find;
  search.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) el("birdList").querySelector("button")?.click();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      el("birdList").querySelector("button")?.focus();
    }
  };
  el("birdStarred").onclick = () => {
    favorites = !favorites;
    star("birdStarred", favorites);
    find();
  };
  el("birdStar").onclick = () => {
    if (!selected) return;
    const key = selected.key;
    if (stars.has(key)) stars.delete(key);
    else stars.add(key);
    star("birdStar", stars.has(key));
    try {
      localStorage.setItem(bookmarkKey, JSON.stringify([...stars]));
    } catch {
      el("birdKind").textContent = "当前浏览器只能在本次漫游中收藏";
    }
  };
  el("birdClear").onclick = clear;
  el("birdExit").onclick = close;
  el("birdReset").onclick = reset;
  el("birdNorth").onclick = () => {
    view.state.yaw = 0;
  };
  el("birdRotate").onclick = () => view.turn(Math.PI / 6);
  el("birdZoomIn").onclick = () => view.zoom(0.72);
  el("birdZoomOut").onclick = () => view.zoom(1 / 0.72);
  el("birdNames").onclick = () => {
    names = !names;
    el("birdNames").setAttribute("aria-pressed", String(names));
  };
  function visit(walk: boolean) {
    if (!selected) return;
    const place = selected;
    const p = walkStart(place);
    const arrive = () => {
      if (!active() || selected !== place) return;
      if (walk && !game.walkTo(p, p.yaw, place.pitch)) {
        el("birdKind").textContent = "附近没有安全落点，可以改用方向指引";
        return;
      }
      close();
      const entrance =
        place.access && place.look ? { x: place.look[0]!, z: place.look[1]! } : undefined;
      const point = { x: p.x, z: p.z, name: place.name, entrance, pitch: place.pitch };
      follow(point, walk);
    };
    if (walk) prepareArrival(p, arrive);
    else arrive();
  }
  el("birdWalk").onclick = () => visit(true);
  el("birdPoint").onclick = () => visit(false);
  el("birdScene").onclick = () => showView(selected?.view);
  el("birdMuseum").onclick = () => showView(selected && museumVisit(selected.key));
  function showView(url?: string) {
    if (!url) return;
    const query = new URLSearchParams(url);
    const key =
      query.get("place") ??
      (query.has("scene")
        ? "scene-" + query.get("scene")
        : query.has("gate")
          ? "gate-" + query.get("gate")
          : "college-" + query.get("college"));
    const place = el("placeStudy") as HTMLSelectElement;
    if (!Array.from(place.options).some((o) => o.value === key)) return;
    close();
    place.value = key;
    el("photos").click();
    for (let i = 1; i < Number(query.get("angle")); i++) el("nextView").click();
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!active() || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!results.hidden) fold(true);
        else close();
        return;
      }
      if (e.target === search || e.target === filter) return;
      const keys: Record<string, () => void> = {
        ArrowUp: () => view.pan(0, 56),
        ArrowDown: () => view.pan(0, -56),
        ArrowLeft: () => view.pan(56, 0),
        ArrowRight: () => view.pan(-56, 0),
        "+": () => view.zoom(0.87),
        "=": () => view.zoom(0.87),
        "-": () => view.zoom(1.15),
        "/": () => search.focus(),
      };
      if (Object.hasOwn(keys, e.key)) {
        e.preventDefault();
        keys[e.key]!();
      }
    },
    true,
  );

  const markers = new Map<string, HTMLButtonElement>();
  let last = "";
  function refresh() {
    const { x, z, range, yaw, pitch } = view.state;
    // The canvas ResizeObserver can update the projection one frame after
    // the viewport changes. Reproject pins when its aspect catches up.
    const sig = [
      x,
      z,
      range,
      yaw,
      pitch,
      camera.aspect,
      innerWidth,
      innerHeight,
      names,
      selected?.key,
    ].join("/");
    if (sig === last) return;
    last = sig;
    el("birdNorth").style.transform = "rotate(" + yaw + "rad)";
    // This site has only a plan outline. Follow the terrain in screen
    // space while selected, without inserting a roof into the game.
    const trace = el("birdTrace");
    if (selected?.key === eastKey) {
      const poly = eastOutline.map(([x, z]) => {
        const p = scratch.set(x, terrainHeight(x, z) + 0.25, z).project(camera);
        return p.z >= -1 && p.z <= 1
          ? [Math.round(((1 + p.x) * innerWidth) / 2), Math.round(((1 - p.y) * innerHeight) / 2)]
          : undefined;
      });
      if (poly.every(Boolean)) trace.setAttribute("d", "M" + poly.join("L") + "Z");
      else trace.removeAttribute("d");
    } else trace.removeAttribute("d");
    const kept = new Set<string>();
    const bounds: { x: number; y: number; w: number }[] = [];
    if (selected && (selected.access || approaches[selected.name])) {
      // Keep neighbouring roof labels off the entrance and its approach.
      const { x, y, depth } = project(walkStart(selected));
      if (depth >= -1 && depth <= 1) bounds.push({ x, y, w: 58 }, { x, y: y - 55, w: 58 });
    }
    const mobile = innerWidth < 680;
    const cap = mobile ? 7 : 17;
    for (const p of selected ? [selected, ...ranked] : ranked) {
      if (kept.size === cap) break;
      if (
        (!names && p !== selected) ||
        (p !== selected && p.name.startsWith("AED")) ||
        kept.has(p.key) ||
        (!p.order && range > 680 && p !== selected)
      )
        continue;
      const { x, y, depth } = project(p);
      if (
        depth > 1 ||
        depth < -1 ||
        x < 18 ||
        x > innerWidth - 18 ||
        y < 23 ||
        y > innerHeight - 15
      )
        continue;
      const text = p.name.replace(/（.*?）/g, "").split("、")[0] || p.name;
      const w = 7 * text.length + 19;
      if (
        p !== selected &&
        (x < w ||
          x > innerWidth - w - 50 ||
          y < 110 ||
          y > innerHeight - (selected ? 158 : 70) ||
          bounds.some((b) => Math.abs(x - b.x) < w + b.w && Math.abs(y - b.y) < 49))
      )
        continue;
      bounds.push({ x, y, w });
      let tag = markers.get(p.key);
      if (!tag) {
        tag = document.createElement("button");
        tag.textContent = text;
        tag.onclick = () => choose(p);
        tag.title = p.name;
        tag.dataset.key = p.key;
        markers.set(p.key, tag);
        labels.append(tag);
      }
      kept.add(p.key);
      tag.classList.toggle("selected", p === selected);
      tag.style.left = x + "px";
      tag.style.top = y + "px";
    }
    for (const [key, tag] of markers)
      if (!kept.has(key)) {
        tag.remove();
        markers.delete(key);
      }
  }
  return {
    active,
    focus() {
      return view.state.range <= landscapeRange ? sun.target.position : undefined;
    },
    open(site?: string, category?: string) {
      root.hidden = false;
      last = "";
      search.value = "";
      filter.value = category ?? "";
      favorites = false;
      star("birdStarred", false);
      reset();
      if (category) find();
      if (site)
        choose(
          campusPlaces.find((p) => p.key === site || p.name === site) ?? searchPlaces(site, "")[0],
        );
      if (navigator.maxTouchPoints > 0) el("birdTip").textContent = "拖动平移 · 双指缩放或旋转";
    },
    hide() {
      detail?.(0);
      root.hidden = true;
      fold(true);
      view.reset();
      delete el("viewfinder").dataset.bird;
      camera.far = 2400;
    },
    update() {
      if (selected && (selected.access || approaches[selected.name])) clearCard(selected);
      const centre = view.update();
      const extent = Math.min(890, view.state.range * 0.74);
      sunlight(sun, extent);
      sun.target.position.copy(centre);
      sun.position.copy(centre).addScaledVector(sunVector, extent * 3.18);
      detail?.(view.state.range);
      refresh();
    },
  };
}
