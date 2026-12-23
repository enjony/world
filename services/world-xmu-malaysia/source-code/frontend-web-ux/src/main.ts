import { Guide } from "./guide";
import { pageName, updatePage } from "./pages";
import { FrameLoop } from "./frame-loop";
import { downloads } from "./downloads";
import "./style.css";
import { createWorld, mapDetail, type Eye } from "./world";
import { clamp, tilt, type Point } from "./survey";
import { support } from "./landform";
import { areaOf, readArea, findPlace, nearby, type Place, type Viewpoint } from "./places";
import { navigation, onCampus } from "./navigation";
import { Explorer, nearestFooting } from "./player";
import { createHud, element, type Action, type Panel } from "./hud";
import { bind } from "./input";
import { Atlas, atlasScale, siteScale } from "./atlas";
import { Journal, localStore, photograph, saveKey } from "./progress";

async function main() {
  const canvas = element<HTMLCanvasElement>("world");
  const initial = pageName(new URL(location.href));
  const mapPage = initial !== "walk";
  updatePage(initial);
  const openingWalk = mapPage ? undefined : import("./walk-controls");
  const openingTools = mapPage ? import("./map-tools") : undefined;
  const query = new URLSearchParams(location.search);
  const destination = findPlace(query.get("place"));
  const clean = query.get("clean") === "1";
  const read = (key: string, fallback: number, min = -10000, max = 10000) => {
    const raw = query.get(key);
    const n = Number(raw);
    return raw && Number.isFinite(n) ? clamp(n, min, max) : fallback;
  };
  const area = readArea(query.get("area"));
  const site = mapPage ? findPlace(query.get("site")) : undefined;
  const fitSite = site && !query.has("u") && !query.has("v");
  const overview =
    !site && !destination && !["u", "v", "zoom", "turn", "elevation"].some((key) => query.has(key));
  const mapZoom = mapPage
    ? read("zoom", fitSite ? siteScale(site) : atlasScale(!!destination, overview), 0.025, 3.5)
    : 0;
  const white = initial === "whitebox";
  const trees = !mapPage || query.get("trees") !== "0";
  const game = await createWorld(
    canvas,
    white ? "white" : mapPage ? (mapZoom >= mapDetail ? "detail" : "map") : "walk",
    undefined,
    trees,
  );
  // Restore only once the geometry that validates an off-campus save is
  // present. A broken or stale save is still handled by Journal.read.
  const store = clean ? undefined : localStore();
  let saved: Point | undefined;
  try {
    saved = JSON.parse(store?.getItem(saveKey) ?? "null")?.position;
  } catch {
    /* Journal handles invalid JSON */
  }
  const beyond = !!(
    saved &&
    Number.isFinite(saved.x) &&
    Number.isFinite(saved.z) &&
    !onCampus(saved.x, saved.z)
  );
  const linkedOutside = !onCampus(read("x", 0), read("z", 0));
  if (beyond || destination?.category || site?.category || linkedOutside) await game.loadRegion();
  const nav = navigation(game.obstacles, game.region);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const player = new Explorer(nav, reduced.matches);
  const journal = new Journal(store);
  let evening = clean ? false : journal.read(player);
  if (query.has("time")) evening = query.get("time") === "dusk";
  let dusk = evening ? 1 : 0;
  if (destination) player.travel(destination.spawn);
  // A link previews a location or time without overwriting an earlier save.
  // Keep that choice on a panel switch until the player actually changes it.
  const linked = new URLSearchParams();
  if (destination) linked.set("place", destination.code);
  if (query.has("time")) linked.set("time", evening ? "dusk" : "day");
  if (query.has("x") || query.has("z"))
    for (const key of ["x", "z", "y", "yaw", "pitch"]) {
      const value = query.get(key);
      if (value && Number.isFinite(Number(value))) linked.set(key, value);
    }
  if (linked.size && query.get("prefetch") === "0") linked.set("prefetch", "0");
  let bookmark = linked.size ? "?" + linked : "";
  const frames = new FrameLoop(loop);
  reduced.addEventListener("change", (e) => {
    player.steady = e.matches;
    frames.wake();
  });
  const hud = createHud(player, journal, game, onAction);
  const atlas = new Atlas(hud.labels, player, frames.wake);
  let tools: ReturnType<typeof import("./map-tools").mapTools> | undefined;
  async function mapControls() {
    if (!tools) {
      const module = await (openingTools ?? import("./map-tools"));
      tools ??= module.mapTools(
        game,
        atlas,
        onAction,
        mapMaterials,
        viewChanged,
        hud.notify,
        () => {
          // The WebGL drawing buffer is transient. Read it immediately after
          // drawing a clean frame at the same zoom, without touching the album.
          game.render(custom ?? player.eye, atlas.view, sceneTime, dusk);
          return canvas;
        },
      );
    }
    return tools;
  }
  let pendingView = false;
  const guide: Guide = new Guide(
    player,
    (fit) => {
      atlas.directions(guide, fit);
      hud.itinerary(guide);
      if (pendingView && !guide.searching) queueMicrotask(writeView);
      frames.wake();
    },
    hud.notify,
  );
  player.onNotice = hud.notify;
  let custom: Eye | undefined;
  if (query.has("x") || query.has("z")) {
    const x = read("x", player.x, -1335, 1175),
      z = read("z", player.z, -1280, 1060);
    const yaw = read("yaw", player.yaw),
      pitch = read("pitch", player.pitch, -1.46, 1.46);
    const p = nearestFooting(nav, { x, z });
    if (p) player.travel({ ...p, yaw, pitch });
    if (clean || query.has("y"))
      custom = { x, z, y: read("y", support(x, z) + 1.69, -1, 550), yaw, pitch };
  }
  game.light.uniforms.uLayer.value = Math.trunc(read("layer", 0, 0, 7));
  const resizePins = new ResizeObserver(() => (atlas.dirty = true));
  const search = element("query");
  // Search is interactive even while the optional map controls load.
  // Reflow labels in the same turn as the HUD replaces its result list.
  const updatePins = () => {
    if (!element("atlas").hidden) atlas.layoutPins();
  };
  search.addEventListener("focus", updatePins);
  search.addEventListener("input", updatePins);
  resizePins.observe(search.closest(".directory")!);
  resizePins.observe(element("itinerary"));
  const controls = bind({
    canvas,
    player,
    atlas,
    panel: () => hud.panel,
    action: onAction,
    teleport,
    pick: (x, y) => {
      if (!hud.hidden) tools?.pick(x, y);
    },
    hide: () => {
      hud.hide(!hud.hidden);
      atlas.dirty = true;
    },
    change,
    pause: save,
    wake: frames.wake,
  });
  let streaming = false;
  let redraw = true,
    lastUi = 0,
    lastSave = 0,
    sceneTime = 0;
  game.onChange(() => {
    // A still camera also needs a new frame after a texture or model
    // finishes loading. Keep the capture clock and pose unchanged.
    redraw = true;
    frames.wake();
  });
  let lastMessage = "";
  function save() {
    journal.flush(player, evening);
    if (!clean && journal.warning && lastMessage !== journal.warning) {
      hud.notify(journal.warning);
    }
    lastMessage = journal.warning;
  }
  let hasPlayed = false;
  function change() {
    custom = undefined;
    if (clean) return;
    bookmark = "";
    hasPlayed = true;
    journal.touch();
    if (location.search) history.replaceState(null, "", location.pathname);
  }
  let requestedThird = journal.thirdPerson;
  async function perspective(third: boolean, savePreference = false) {
    requestedThird = third;
    if (third) {
      try {
        await game.prepareThirdPerson();
      } catch {
        if (requestedThird) {
          requestedThird = false;
          hud.notify("第三人称未能载入，请重试");
        }
        return;
      }
    }
    if (requestedThird !== third) return;
    player.thirdPerson = third;
    if (savePreference && !journal.rememberView(third)) hud.notify("本次视角仅在当前页面生效");
    redraw = true;
    frames.wake();
  }
  async function prepareWalk(eye = custom ?? player.eye, request?: number) {
    const [module] = await Promise.all([
      openingWalk ?? import("./walk-controls"),
      game.prepareWalk(eye),
      requestedThird && !player.thirdPerson && !clean ? perspective(true) : undefined,
    ]);
    if (request !== undefined && switching !== request) return;
    if (!hud.walk) {
      hud.mount(module, game.land.chart);
      controls.mount();
    }
  }
  let switching = 0,
    details = false,
    mapRequest = 0;
  let mapTrees = trees,
    requestedWhite = game.atlas.white;
  // Help and the album can open over either scene. Keep the current map
  // mounted underneath so closing a dialog neither enters nor loads a walk.
  let scene: "map" | "walk" = mapPage ? "map" : "walk";
  function address(path: string) {
    history.replaceState(null, "", path);
    updatePage(scene === "map" ? (game.atlas.white ? "whitebox" : "sandbox") : "walk");
  }
  function mapAddress() {
    const params = new URLSearchParams();
    params.set("mode", game.atlas.white ? "whitebox" : "sandbox");
    for (const [name, value] of new URLSearchParams(bookmark)) params.set(name, value);
    // A pasted view is a camera bookmark. Keep it distinct from the player's
    // position, including across a mode change followed by a page reload.
    if (params.has("place") || guide.target || atlas.selected || atlas.moved)
      atlas.writeView(params);
    if (!atlas.showNames) params.set("labels", "0");
    if (!game.atlas.trees) params.set("trees", "0");
    if (guide.target) params.set("route", guide.target.code);
    if (query.get("prefetch") === "0") params.set("prefetch", "0");
    return "/sky-view?" + params;
  }
  // Selection, layer and route buttons set a new bookmark. Wait until a
  // reset and its new camera have both run, and let route planning fit the
  // final path. Continuous drags and animation frames never touch history.
  function viewChanged() {
    if (pendingView || clean || scene !== "map" || document.body.dataset.ready !== "yes") return;
    pendingView = true;
    queueMicrotask(writeView);
  }
  function writeView() {
    if (!pendingView || guide.searching) return;
    pendingView = false;
    const path = mapAddress();
    if (path !== location.pathname + location.search)
      history.replaceState(null, "", path + location.hash);
  }
  function hintMap() {
    if (
      streaming &&
      !game.atlas.white &&
      scene === "map" &&
      !details &&
      document.body.dataset.mapReady === "yes"
    ) {
      downloads.nearby(game.light.materials.mapHints(game.atlas.trees));
    }
  }
  // A walk can interrupt a mode switch. Reopen with the last requested
  // mode while it is pending, but keep failed switches on explicit retry.
  function mapMaterials(
    wantWhite = document.body.dataset.mapReady === "loading" ? requestedWhite : game.atlas.white,
  ) {
    const current = ++mapRequest;
    mapTrees = game.atlas.trees;
    requestedWhite = wantWhite;
    const zoom = atlas.view.zoom;
    details = zoom >= mapDetail;
    document.body.dataset.mapReady = "loading";
    tools?.busy(wantWhite);
    void Promise.all([mapControls(), game.prepareMap(zoom, wantWhite, atlas.view)])
      .then(([tools]) => {
        if (current !== mapRequest || scene !== "map") return;
        const changed = wantWhite !== game.atlas.white;
        game.atlas.white = wantWhite;
        if (changed && !clean) {
          address(mapAddress());
          // A linked route can still be fitting its first camera.
          if (guide.searching) pendingView = true;
        }
        tools.busy();
        tools.sync();
        redraw = true;
        frames.wake();
        document.body.dataset.mapReady = "yes";
        hintMap();
      })
      .catch(() => {
        if (current !== mapRequest) return;
        document.body.dataset.mapReady = "no";
        if (scene === "map") {
          if (tools) tools.failed(wantWhite);
          else hud.notify("地图未能载入，请重新打开地图");
        }
      });
  }
  function show(panel: Panel, arrival?: { point: Viewpoint; place?: Place; loaded?: boolean }) {
    const id = ++switching;
    if (
      panel === "walk" &&
      (!game.groundReady || !hud.walk || (arrival?.place?.category && !arrival.loaded))
    ) {
      controls.clear();
      const dismiss = tools!.depart(arrival?.place, () => {
        switching++;
      });
      // Load for the proposed landing without touching the saved walk, current
      // route or URL. A failed or superseded request must leave them intact.
      const p = arrival?.point;
      void prepareWalk(p ? { ...p, y: support(p.x, p.z) + 1.69 } : undefined, id).then(
        () => {
          if (switching !== id) return;
          dismiss();
          show("walk", arrival && { ...arrival, loaded: true });
        },
        () => {
          if (switching !== id) return;
          dismiss();
          hud.notify("未能加载漫游场景，请重试");
        },
      );
      return;
    }
    // Capture the active speed before clearing input and stopping the player.
    const feedback =
      panel === "feedback"
        ? {
            kmh: player.kmh,
            evening,
            capture() {
              game.render(
                custom ?? player.eye,
                null,
                sceneTime,
                dusk,
                custom || clean ? undefined : player,
              );
              return canvas;
            },
          }
        : undefined;
    controls.clear();
    if (arrival) {
      guide.stop();
      player.travel(arrival.point);
      hud.goal(arrival.place);
      change();
    }
    if (document.pointerLockElement) document.exitPointerLock();
    if (hud.hidden) hud.hide(false);
    const oldScene = scene;
    if (panel === "walk" || panel === "map") scene = panel;
    hud.view(panel, scene === "map" && scene === oldScene, feedback);
    if (panel === "walk") atlas.area = "campus";
    if (panel === "walk" && streaming) game.stream(player.eye, true);
    atlas.dirty = true;
    redraw = true;
    if (scene === "map") {
      if (oldScene !== "map") mapMaterials();
      hud.itinerary(guide);
    } else {
      mapRequest++;
      pendingView = false;
      tools?.reset();
      if (panel !== "walk") downloads.nearby([]);
    }
    if (panel === "map" && !clean && location.pathname !== "/sky-view") address(mapAddress());
    if (panel === "walk" && !clean && location.pathname !== "/") address("/" + bookmark);
    if (panel !== "walk" || arrival) {
      // A dialog can open between the last movement and the next HUD update.
      // Publish the stopped pose atomically with the panel, then flush it.
      status();
      save();
    }
    if (arrival?.place) hud.notify(arrival.place.name + " · " + arrival.place.en);
  }
  function teleport(p: Point, place?: Place) {
    const q = nearestFooting(nav, p);
    if (!q) {
      hud.notify("请在道路或草地上选择落脚点");
      return;
    }
    show("walk", {
      point: { ...q, yaw: place?.spawn.yaw ?? player.yaw, pitch: place?.spawn.pitch ?? 0.06 },
      place,
    });
  }
  function onAction(key: Action, p?: Place) {
    frames.wake();
    hud.walk?.audio.action(key);
    switch (key) {
      case "perspective":
        if (hud.panel === "walk") void perspective(!requestedThird, true);
        break;
      case "recenter": {
        const { yaw, pitch } = player;
        hud.walk?.recenter(guide);
        if (yaw !== player.yaw || pitch !== player.pitch) change();
        break;
      }
      case "audio":
        void hud.walk?.audio.change();
        break;
      case "pause":
      case "feedback":
        show(key);
        break;
      case "close":
        if (hud.panel === "album" || hud.panel === "help") {
          show(scene);
          break;
        }
        if (hud.panel === "map" && tools?.close()) break;
        show("walk");
        break;
      case "resume":
        show("walk");
        break;
      case "map":
        if (hud.panel === "map") {
          show("walk");
          break;
        }
        if (scene === "map") {
          show("map");
          break;
        }
        if (guide.target) atlas.directions(guide, true);
        else if (!onCampus(player.x, player.z)) atlas.focus(player, nearby(player));
        else atlas.all();
        show("map");
        break;
      case "navigate":
        if (!p) break;
        tools?.reset();
        if (player.ride === "fly") {
          atlas.focus(p.spawn, p);
          show("map");
          hud.notify("落地后可规划步行路线");
          break;
        }
        if (hud.panel !== "map") show("map");
        element<HTMLInputElement>("query").blur();
        element("atlas").classList.remove("searching");
        void guide.request(p);
        viewChanged();
        break;
      case "cancelRoute":
        guide.stop();
        viewChanged();
        break;
      case "inspect":
        if (p && hud.panel === "map") {
          guide.stop();
          tools?.select(p, true);
        }
        break;
      case "direct":
        if (guide.target) teleport(guide.target.spawn, guide.target);
        break;
      case "walk":
        if (p) teleport(p.spawn, p);
        break;
      case "time":
        evening = !evening;
        change();
        if (hud.panel === "pause") show("walk");
        break;
      case "retryStatue":
        if (game.statueState === "absent") game.stream(player.eye, true);
        break;
      case "camera":
        if (hud.panel !== "walk" || !game.groundReady) break;
        // Capture the view before another input can open the map or album.
        // Omit the rider just for this render, including the handlebars.
        try {
          game.render(custom ?? player.eye, null, clean ? read("clock", 0) : sceneTime, dusk);
          hud.snap(photograph(canvas, evening));
        } catch {
          hud.notify("无法保存照片，请检查存储空间");
        }
        break;
      case "enter":
        if (player.atDoor) {
          const loading = game.prepareHall();
          if (!loading) player.enter();
          else
            void loading
              .then(() => {
                if (hud.panel === "walk") {
                  player.enter();
                  frames.wake();
                }
              })
              .catch(() => hud.notify("门厅尚未载入，请重试"));
        }
        break;
      case "bike":
      case "fly": {
        const { ride, landing } = player;
        if (key === "bike") player.cycle();
        else player.flight();
        if (ride !== player.ride || landing !== player.landing) change();
        break;
      }
      case "album":
      case "help":
        show(hud.panel === key ? scene : key);
        break;
      case "districts":
        tools?.reset();
        atlas.districts(hud.area, findPlace("avenue")!.marker);
        viewChanged();
        break;
      case "center":
        tools?.reset();
        if (hud.area !== "campus") hud.browse("campus");
        atlas.all();
        viewChanged();
        break;
      case "locate":
        tools?.reset();
        atlas.focus();
        viewChanged();
        break;
      case "rotate":
        atlas.orbit(Math.PI / 4);
        break;
      case "tilt":
        atlas.flip();
        break;
      case "zoomIn":
        atlas.zoom(1.44);
        break;
      case "zoomOut":
        atlas.zoom(1 / 1.44);
        break;
    }
  }
  if (mapPage) {
    if (area && area !== "campus") atlas.districts(area, findPlace("avenue")!.marker);
    else if (destination) atlas.focus(destination.spawn, destination, mapZoom);
    else atlas.all(overview ? undefined : mapZoom);
    if (query.has("u") || query.has("v") || query.has("turn") || query.has("elevation")) {
      atlas.restore({
        ...atlas.view,
        zoom: mapZoom,
        u: read("u", atlas.view.u, -25000, 25000),
        v: read("v", atlas.view.v, -25000, 25000),
        turn: read("turn", 0, -Math.PI, Math.PI),
        elevation: read("elevation", 0, -0.17, Math.PI / 2 - tilt),
      });
    }
    const controls = await mapControls();
    controls.restore(query, site);
    details = atlas.view.zoom >= mapDetail;
    try {
      await game.prepareMap(atlas.view.zoom, game.atlas.white, atlas.view);
      document.body.dataset.mapReady = "yes";
    } catch (error) {
      if (game.atlas.white || !details || clean) throw error;
      await game.prepareMap(0, false, atlas.view);
      document.body.dataset.mapReady = "no";
      controls.failed(false);
    }
    controls.sync();
    hud.view("map");
    if (area || site || destination) hud.browse(area ?? areaOf(site ?? destination));
    const route = findPlace(query.get("route"));
    if (route && !site && player.ride !== "fly")
      void guide.request(route, !query.has("u") && !query.has("v"));
  } else {
    await prepareWalk();
    hud.view("walk");
  }
  if (clean) hud.hide(true);
  if (destination) hud.goal(destination);
  else if (query.has("place") && !clean) hud.notify("未找到该地点，请打开校园地图查找");
  window.addEventListener("resize", () => {
    if (scene === "map" && guide.path) atlas.directions(guide, true);
    else if (scene === "map" && !atlas.moved && !atlas.selected) atlas.all();
    atlas.dirty = true;
    redraw = true;
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    save();
    element("loading").hidden = false;
    element("loading").textContent = "正在恢复三维画面…";
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());
  function status() {
    if (hud.panel === "walk") {
      const reached = guide.update();
      if (reached) hud.goal(reached);
    }
    hud.update(evening, guide);
    const d = document.body.dataset;
    const model = scene === "map" ? (game.atlas.white ? "whitebox" : "sandbox") : "walk";
    if (canvas.dataset.model !== model) canvas.dataset.model = model;
    function publish(key: string, value: string) {
      if (d[key] !== value) d[key] = value;
    }
    publish("ride", player.ride);
    publish("perspective", player.thirdPerson ? "third" : "first");
    publish("x", player.x.toFixed(2));
    publish("z", player.z.toFixed(2));
    publish("y", player.feet.toFixed(2));
    publish("yaw", player.yaw.toFixed(3));
    publish("pitch", player.pitch.toFixed(3));
    publish("place", nearby(player).code);
    publish("dusk", dusk.toFixed(2));
    publish("zoom", atlas.view.zoom.toFixed(3));
    publish("turn", atlas.view.turn.toFixed(4));
    publish("elevation", atlas.view.elevation.toFixed(4));
    publish("photos", String(journal.album.size));
    publish("landing", String(player.landing));
    publish("blocked", String(player.blocked));
    publish("door", player.door.toFixed(3));
    publish("guiding", guide.target?.code ?? "");
    publish("remaining", guide.path?.remaining.toFixed(1) ?? "");
  }
  function loop(t: number, dt: number, waterOnly: boolean): "active" | "water" | "still" {
    // Only an uninterrupted ripple interval reaches here. An input, model
    // swap, resize or preference change wakes the full update below.
    if (waterOnly) {
      sceneTime += dt;
      game.render(custom ?? player.eye, null, sceneTime, dusk, custom ? undefined : player, true);
      return game.ripples ? "water" : "still";
    }
    const map = scene === "map";
    const input = controls.intent();
    let active = false;
    if (hud.panel === "walk") {
      sceneTime += dt;
      const steering = input.forward || input.strafe || input.tilt || input.turn;
      const lift = input.lift && player.ride === "fly";
      // Continue saving through coasting and landing. Restoring a low flight
      // can raise it to hover clearance before the player has done anything.
      if (steering || (lift && !custom)) change();
      else if (hasPlayed && player.moving) journal.touch();
      player.update(input, dt);
      if (streaming) game.stream(custom ?? player.eye);
      dusk += clamp((evening ? 1 : 0) - dusk, -dt, dt);
      active = !!(player.moving || steering || lift || dusk !== Number(evening));
      if (!active || t - lastSave > 1650) {
        save();
        lastSave = t;
      }
    } else if (map) {
      if (mapTrees !== game.atlas.trees) mapMaterials();
      else if (
        !game.atlas.white &&
        !details &&
        atlas.view.zoom >= mapDetail &&
        document.body.dataset.mapReady === "yes"
      )
        mapMaterials();
      const x = input.strafe - input.turn,
        y = input.forward + input.tilt;
      if (x || y) active = !dt || atlas.pan(-x * dt * 427, y * dt * 427);
    }
    const now = clean ? read("clock", 0) : sceneTime;
    if (redraw || (map && atlas.dirty) || (hud.panel === "walk" && !clean)) {
      const walking = !map && !custom && !clean;
      game.render(
        custom ?? player.eye,
        map ? atlas.view : null,
        now,
        dusk,
        walking ? player : undefined,
      );
      if (walking && hud.panel === "walk" && game.following) active = true;
      if (map) atlas.layout();
      redraw = false;
    }
    // Publish the final pose before the last callback, even if it falls
    // inside the usual HUD interval. Only the water needs a still-camera tick.
    if (!active || t - lastUi > 80 || !lastUi) {
      status();
      lastUi = t;
    }
    if (active) return "active";
    return !clean && !player.steady && hud.panel === "walk" && game.ripples ? "water" : "still";
  }
  frames.bind();
  frames.start();
  save();
  element("loading").hidden = true;
  document.body.dataset.ready = "yes";
  if (mapPage) performance.mark("campus-interactive");
  performance.mark("xmum-playable");
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      downloads.connect();
      streaming = true;
      if (hud.panel === "walk") game.stream(custom ?? player.eye, true);
      else hintMap();
    }),
  );
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) redraw = true;
  });
}
// A failed first transfer happens before any of the map controls exist.
// Keep the URL intact on retry and offer the lighter model explicitly.
main().catch((error) => {
  console.error(error);
  const loading = element("loading");
  const graphics = error instanceof Error && /WebGL/i.test(error.message);
  loading.classList.add("unavailable");
  loading.hidden = false;
  loading.textContent = graphics
    ? "无法显示三维画面，请使用支持 WebGL 2 的浏览器。"
    : "校园资源载入失败，请检查网络后重试。";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "重新载入";
  retry.onclick = () => location.reload();
  loading.append(retry);
  const url = new URL(location.href);
  if (!graphics && pageName(url) === "sandbox") {
    url.searchParams.set("mode", "whitebox");
    const fallback = document.createElement("a");
    fallback.textContent = "先看建筑白模";
    fallback.href = url.href;
    loading.append(fallback);
  }
});
