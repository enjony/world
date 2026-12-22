import { inscription } from "../shared/inscription";
import { startTelemetry } from "../shared/telemetry";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MissingTransfer, yieldForInput } from "../shared/download";
import { campusModels } from "./models";
import { campusRenderer } from "./render";
import { setupGuide, setupTools } from "./tools";
import { readView, writeView, sandbox } from "./view-link";
import { contextOptions, detectTier, profiles, renderRatio } from "../shared/quality";
import {
  academics,
  masterResidences as residencePlan,
  masterStaff as staffPlan,
  type Block,
} from "../pages/home/east-plan";
import { gates } from "../pages/home/gates";
import { gateMeta, setupGates, type Gate } from "./gate-directory";
import { type CampusScene, scenes, setupDirectory, type Topic, topics } from "./scenes";

const el = (id: string) => document.getElementById(id)!;
const canvas = el("viewer") as HTMLCanvasElement;
const status = el("status");
declare const __CAMPUS_GATE_HEIGHTS__: Record<string, number>;

interface Landmark {
  id: string;
  name: string;
  osm_id: number | null;
  x: number;
  z: number;
}

// The colour model combines facades across lots. Keep the estimated pick
// volumes separate from the white meshes and their OSM identifiers.
function haiyunLots() {
  const box = new T.BoxGeometry();
  const material = new T.MeshBasicMaterial();
  const outline = new T.LineSegments(
    new T.EdgesGeometry(box),
    new T.LineBasicMaterial({ color: 0xff873e, depthTest: false }),
  );
  outline.visible = false;
  outline.renderOrder = 1;
  const lots = new Map<T.Mesh, { id: string; title: string; number: number; count: number }>();
  function add(id: string, title: string, plan: Block[], height: (i: number) => number) {
    plan.forEach(([x, z, heading, width, depth], i) => {
      const mesh = new T.Mesh(box, material);
      const h = height(i);
      mesh.position.set(x, h / 2, z);
      mesh.rotation.y = heading;
      mesh.scale.set(width, h, depth);
      mesh.updateMatrixWorld();
      lots.set(mesh, { id, title, number: i + 1, count: plan.length });
    });
  }
  // Include pitched roofs in the pick volumes. These heights are only used
  // for picking and framing, never displayed as surveyed dimensions.
  add("haiyun-student", "海韵学生公寓", residencePlan, (i) =>
    i === 0 ? 7 * 3.22 + 0.28 : (i < 10 ? 6 : 8) * 3.22 + (i < 7 ? 2.5 : 1),
  );
  add("haiyun-staff", "海韵北区教工住宅", staffPlan, (i) => (13 + (i % 3)) * 3.1 + 1);
  add("haiyun-teaching", "海韵园教学实验楼", academics, (i) => (i === 5 ? 24 : i === 0 ? 29 : 27));
  return { lots, outline };
}

const heightSources: Record<string, string> = {
  height: "OSM 标注",
  "building:levels × 3.5 m": "楼层数 × 3.5 米",
  "legacy estimate": "原模型估算",
  "default estimate": "默认估算",
};

function setupMarkers(camera: T.OrthographicCamera, choose: (scene: CampusScene) => void) {
  const layer = el("markers");
  const toggle = el("labels");
  const panels = [...document.querySelectorAll<HTMLElement>(".panel, footer")];
  const locations: [string, CampusScene["name"], number, number, number][] = [
    ["群贤楼群", "群贤楼群", -977, 9, -250],
    ["芙蓉湖", "芙蓉湖与嘉庚楼群", -613, 1, -258],
    ["建南大会堂", "建南大会堂", -728, 14, 26],
    ["情人谷", "情人谷（思源谷）", -30, 43, -390],
    ["白城沙滩", "白城沙滩", -310, 1, 290],
    ["海韵公寓", "海韵学生住宿楼群", 900, 17, -253],
    ["海韵园", "海韵园一期教学与实验楼群", 820, 15, 421],
    ["艺术学院", "艺术学院", 486.6, 20, 438.8],
    ["法学院", "法学院", 270, 12, 267],
  ];
  const pins = locations.map(([title, name, x, y, z]) => {
    const scene = scenes.find((entry) => entry.name === name)!;
    const button = document.createElement("button");
    button.textContent = title;
    button.title = "前往" + name;
    button.onclick = (event) => {
      // Pointer taps are resolved below, after excluding drags. Keep native
      // keyboard and assistive technology activation on the button.
      if (event.detail === 0) choose(scene);
    };
    layer.append(button);
    return { button, point: new T.Vector3(x, y, z) };
  });
  const point = new T.Vector3();
  function update() {
    const visible =
      !toggle.hidden &&
      toggle.getAttribute("aria-pressed") === "true" &&
      el("detail").hidden &&
      canvas.clientWidth / camera.zoom > 1080;
    layer.inert = !visible;
    if (!visible) return;
    const rect = canvas.getBoundingClientRect();
    const blocked = panels
      .filter((panel) => !panel.hidden)
      .map((panel) => panel.getBoundingClientRect());
    const widths = pins.map(({ button }) => button.offsetWidth);
    for (const [index, { button, point: position }] of pins.entries()) {
      point.copy(position).project(camera);
      const width = widths[index]!;
      const x = Math.round(((point.x + 1) * rect.width) / 2 - width / 2);
      const y = Math.round(((1 - point.y) * rect.height) / 2 - 43);
      const area = new DOMRect(rect.left + x - 6, rect.top + y - 6, width + 12, 60);
      const overlaps =
        area.left < rect.left ||
        area.right > rect.right ||
        area.top < rect.top ||
        area.bottom > rect.bottom ||
        blocked.some(
          (box) =>
            area.left < box.right &&
            area.right > box.left &&
            area.top < box.bottom &&
            area.bottom > box.top,
        );
      button.style.visibility = overlaps ? "hidden" : "";
      if (overlaps) continue;
      blocked.push(area);
      button.style.transform = "translate(" + x + "px," + y + "px)";
    }
  }
  toggle.onclick = () => {
    toggle.setAttribute("aria-pressed", String(toggle.getAttribute("aria-pressed") !== "true"));
    update();
  };
  return update;
}

async function start() {
  setupGuide();
  const tier = detectTier();
  const renderer = new T.WebGLRenderer({ canvas, ...contextOptions(tier) });
  canvas.dataset.quality = tier;
  renderer.setClearColor(0xd8e6e5);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 18000);
  // A pinch may begin on a label and end on the underlying model.
  // One pointer surface lets OrbitControls see both fingers.
  const surface = el("surface");
  const orbit = new OrbitControls(camera, surface);
  orbit.maxPolarAngle = Math.PI * 0.44;
  orbit.screenSpacePanning = false;
  orbit.zoomToCursor = true;
  orbit.maxZoom = 50;

  const { lots, outline } = haiyunLots();
  const models = await campusModels(scene);
  const { buildings, bounds, clay } = models;
  const selected = new T.MeshLambertMaterial({ color: 0xe67648 });
  const sandboxBuildings = [...buildings, ...lots.keys()];
  scene.add(outline);
  const center = bounds.getCenter(new T.Vector3());
  const extent = bounds.getSize(new T.Vector3());
  const radius = extent.length() * 0.53;
  const sun = new T.DirectionalLight(0xfff3df, 2.4);
  sun.target.position.copy(center);
  sun.position.copy(center).addScaledVector(new T.Vector3(-0.8, 1.25, 0.45), radius * 2);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    far: radius * 6,
  });
  sun.shadow.camera.updateProjectionMatrix();
  const mapSize = Math.min(renderer.capabilities.maxTextureSize, profiles[tier].campusShadow);
  sun.shadow.mapSize.set(mapSize, mapSize);
  canvas.dataset.shadowSize = String(mapSize);
  sun.shadow.normalBias = 0.45;
  sun.shadow.bias = -0.00008;
  scene.add(sun, sun.target, new T.HemisphereLight(0xe8f3ff, 0xffeddb, 1.65));
  renderer.shadowMap.needsUpdate = true;
  const updateMarkers = setupMarkers(camera, selectScene);
  const entry = new URL(location.href);
  const params = entry.searchParams;
  const sky = entry.pathname === "/sky-view";
  const initialScene = sky && scenes.find((item) => item.name === params.get("place"));
  const initialView =
    gates.find((gate) => gate.id === params.get("gate")) ??
    topics.find((entry) => entry.id === params.get("topic"));
  let wantColor = sandbox(entry, !!initialView);
  let isOverview = false;
  let manual = false;
  let restoring = true;
  let fullRatio = 1,
    movingRatio = 1,
    ratio = 0;
  const { draw, move } = campusRenderer(paint, syncLocation);
  const compass = el("north").querySelector("svg")!;

  const scale = el("scale");
  let scaleZoom = 0;
  function paint(moving: boolean) {
    const next = moving ? movingRatio : fullRatio;
    if (ratio !== next) {
      ratio = next;
      renderer.setDrawingBufferSize(canvas.clientWidth, canvas.clientHeight, ratio);
    }
    // Avoid invalidating label layout while the map rotates or pans.
    if (scaleZoom !== camera.zoom) {
      scaleZoom = camera.zoom;
      const metres = 100 / camera.zoom;
      const unit = 10 ** Math.floor(Math.log10(metres));
      const distance = unit * (metres >= unit * 5 ? 5 : metres >= unit * 2 ? 2 : 1);
      scale.style.width = distance * camera.zoom + "px";
      scale.textContent = Number(distance.toPrecision(3)) + " m";
    }
    compass.style.transform = "rotate(" + orbit.getAzimuthalAngle() + "rad)";
    canvas.dataset.view = cameraView();
    renderer.render(scene, camera);
    updateMarkers();
  }
  // There is no animation loop to repaint a restored context. Terrain may
  // have finished loading while WebGL was suspended in a background tab.
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.shadowMap.needsUpdate = true;
    draw();
  });
  let framing = false;
  orbit.addEventListener("change", () => {
    if (framing) return;
    manual = true;
    pendingReading = false;
    isOverview = false;
    move();
  });

  function cameraView() {
    const { x, y, z } = orbit.target;
    return writeView([
      x,
      y,
      z,
      orbit.getAzimuthalAngle(),
      orbit.getPolarAngle(),
      Math.min(canvas.clientWidth, canvas.clientHeight) / camera.zoom,
    ]);
  }

  function view(target: T.Vector3, direction: T.Vector3, zoom: number) {
    isOverview = false;
    orbit.target.copy(target);
    // A campus-wide orthographic shot sees the trees in front of the
    // square. Move inside the tree line to inspect the plinth.
    camera.position.copy(target).addScaledVector(direction.normalize(), reading ? 4 : 8000);
    camera.zoom = T.MathUtils.clamp(zoom, orbit.minZoom, orbit.maxZoom);
    camera.updateProjectionMatrix();
    framing = true;
    orbit.update();
    framing = false;
    draw();
    syncLocation();
  }

  function overview(plan = false) {
    const size = canvas.getBoundingClientRect();
    manual = plan;
    if (plan) {
      view(
        center,
        new T.Vector3(0, 1, 0.00001),
        Math.min((size.width * 0.93) / extent.x, (size.height * 0.8) / extent.z),
      );
      return;
    }
    // Frame the university parcels in the initial view. The north-up plan
    // includes the entire extract, including buildings outside campus.
    const portrait = size.width < size.height;
    if (wantColor && !portrait) {
      const zoom = Math.min(size.width / 2860, size.height / 1420);
      // The plinth ends at z = 930 m. Keep its near edge below the footer
      // while leaving room for the controls beside the Haiyun residences.
      const south = T.MathUtils.clamp(930 - (size.height / zoom) * 0.66, -280, -68);
      view(new T.Vector3(30, 18, south), new T.Vector3(-0.03, 1.23, 1), zoom);
      isOverview = true;
      return;
    }
    view(
      new T.Vector3(-120, 18, -85),
      portrait ? new T.Vector3(-1, 1, 0.06) : new T.Vector3(-0.15, 1, 1),
      portrait
        ? Math.min(size.width / 1430, size.height / 2880)
        : Math.min(size.width / 2750, size.height / 1460),
    );
    isOverview = true;
  }
  const places = el("places") as HTMLSelectElement;
  const topicPicker = el("topics") as HTMLSelectElement;
  const topicSource = el("topicSource") as HTMLAnchorElement;
  const landmarks: Landmark[] = [];
  const picture = el("picture") as HTMLImageElement;
  const dialog = el("projection") as HTMLDialogElement;
  let current: T.Mesh | undefined;
  let landmark: Landmark | undefined;

  let activeScene: CampusScene | undefined;
  let activeTopic: Topic | undefined;
  let activeGate: Gate | undefined;
  let angle = 1;
  let reading = false;
  let pendingReading =
    sky &&
    params.get("inscription") === "1" &&
    !!initialScene &&
    initialScene.name === "陈嘉庚铜像" &&
    !initialView &&
    wantColor;
  const photo = el("photo") as HTMLAnchorElement;

  function canRead() {
    return activeScene?.name === "陈嘉庚铜像" && wantColor && models.stage(true) === "ready";
  }

  function showInscription(enabled: boolean) {
    reading = enabled;
    canvas.toggleAttribute("data-inscription", reading);
    orbit.maxZoom = reading ? 520 : 50;
  }

  let lastWidth = 0,
    lastHeight = 0;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    // The on-demand desktop viewer can retain full detail on large displays.
    fullRatio =
      tier === "high"
        ? Math.min(devicePixelRatio, profiles.high.dpr)
        : renderRatio(tier, w, h, devicePixelRatio);
    movingRatio = Math.min(fullRatio, Math.sqrt((tier === "mobile" ? 540000 : 1450000) / (w * h)));
    if (lastWidth === w && lastHeight === h && ratio === fullRatio) return;
    const previous = Math.min(lastWidth, lastHeight);
    lastWidth = w;
    lastHeight = h;
    ratio = 0;
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    orbit.minZoom = Math.min(w, h) / (radius * 6);
    if (manual && previous && !reading) {
      camera.zoom = T.MathUtils.clamp(
        (camera.zoom * Math.min(w, h)) / previous,
        orbit.minZoom,
        orbit.maxZoom,
      );
      camera.updateProjectionMatrix();
      draw();
    } else if (activeScene || activeTopic || activeGate || current || landmark) focus();
    else overview();
  }

  el("overview").onclick = () => {
    select();
    overview();
  };
  el("plan").onclick = () => {
    select();
    overview(true);
  };
  el("lake").onclick = () => {
    select();
    manual = true;
    view(
      new T.Vector3(-613, 12, -276),
      new T.Vector3(0.42, 0.82, 1),
      Math.min(canvas.clientWidth / 525, canvas.clientHeight / 390),
    );
  };
  el("north").onclick = () => {
    manual = true;
    view(
      orbit.target,
      new T.Vector3(0, Math.cos(orbit.getPolarAngle()), Math.sin(orbit.getPolarAngle())),
      camera.zoom,
    );
  };
  function zoom(factor: number) {
    const next = T.MathUtils.clamp(camera.zoom * factor, orbit.minZoom, orbit.maxZoom);
    if (camera.zoom === next) return;
    manual = true;
    isOverview = false;
    camera.zoom = next;
    camera.updateProjectionMatrix();
    draw();
    syncLocation();
  }
  el("plus").onclick = () => zoom(1.5);
  el("minus").onclick = () => zoom(1 / 1.5);

  function updateShot(shot?: CampusScene) {
    if (shot?.name === "陈嘉庚铜像")
      el("focus").textContent = reading ? "返回原机位" : canRead() ? "查看铭文" : "聚焦场景";
    const gate = activeGate;
    el("previous").setAttribute("aria-label", gate ? "上一处校门" : "上一机位");
    el("next").setAttribute("aria-label", gate ? "下一处校门" : "下一机位");
    if (gate) {
      photo.hidden = false;
      photo.textContent = "从此门漫游 ↗";
      photo.href = "/?" + new URLSearchParams({ gate: gate.id, quality: "high" });
      el("angle").textContent = "校门 " + (gates.indexOf(gate) + 1) + " / " + gates.length;
      return;
    }
    const place = reading ? inscription : (shot?.name ?? activeTopic?.gamePlace);
    photo.hidden = !place;
    if (place)
      photo.href = "/?" + new URLSearchParams({ place, angle: reading ? "1" : String(angle) });
    else photo.removeAttribute("href");
    if (shot)
      el("angle").textContent = reading ? "铜像铭文" : "机位 " + angle + " / " + shot.views.length;
  }

  // Sharing deliberately excludes unrelated query parameters and fragments.
  // Keep the old /campus bookmark rules local to the old pathname.
  function link(share: boolean) {
    const url = share ? new URL("/sky-view", location.origin) : new URL(location.href);
    const search = url.searchParams;
    if (wantColor) search.set("mode", "sandbox");
    else if (share || (sky && search.has("mode"))) search.set("mode", "whitebox");
    else search.delete("mode");
    for (const name of ["topic", "gate"]) search.delete(name);
    if (activeTopic) search.set("topic", activeTopic.id);
    if (activeGate) search.set("gate", activeGate.id);
    if (sky || share) {
      for (const name of [
        "place",
        "angle",
        "building",
        "block",
        "view",
        "cut",
        "hide",
        "inscription",
      ])
        search.delete(name);
      if (activeScene) {
        search.set("place", activeScene.name);
        search.set("angle", String(angle));
      } else if (current) {
        const lot = lots.get(current);
        if (lot) search.set("block", lot.id + "." + lot.number);
        else search.set("building", String(current.userData.osm_id));
      } else if (landmark) search.set("place", landmark.id);
      const hidden = ["trees", "labels", "perimeter"].filter(
        (name) => el(name).getAttribute("aria-pressed") === "false",
      );
      if (hidden.length) search.set("hide", hidden.join(","));
      if (cut) search.set("cut", "1");
      if (reading || pendingReading) search.set("inscription", "1");
      else if (manual || share) search.set("view", cameraView());
    }
    return url.href;
  }

  function syncLocation() {
    if (restoring) return;
    const href = link(false);
    if (href !== location.href) history.replaceState(null, "", href);
  }

  function select(
    mesh?: T.Mesh,
    place?: Landmark,
    selection?: CampusScene | Topic | Gate,
    keepView = false,
  ) {
    if (reading) {
      showInscription(false);
      if (!selection) focus();
    }
    if (current && !lots.has(current)) current.material = clay;
    current = mesh;
    const estimate = mesh && lots.get(mesh);
    outline.visible = !!estimate;
    if (estimate && mesh) {
      outline.position.copy(mesh.position);
      outline.rotation.copy(mesh.rotation);
      outline.scale.copy(mesh.scale);
      el("serial").textContent = "第 " + estimate.number + " 栋 / 共 " + estimate.count + " 栋";
      el("dimensions").textContent = mesh.scale.x + " × " + mesh.scale.z + " 米";
      place = landmarks.find((entry) => entry.id === estimate.id);
    }
    const item = selection && "views" in selection ? selection : undefined;
    const topic = selection && "eye" in selection ? selection : undefined;
    activeGate = selection && "yaw" in selection ? selection : undefined;
    gateDirectory.mark(activeGate);
    el("gateInfo").hidden = !activeGate;
    if (activeGate) {
      el("gateMeta").textContent = gateMeta(activeGate);
      el("gateNote").textContent = activeGate.note;
    }
    activeScene = item;
    if (item !== initialScene) pendingReading = false;
    activeTopic = topic;
    topicPicker.value = topic?.id ?? "";
    el("topicInfo").hidden = !topic;
    if (topic) {
      el("topicNote").textContent = topic.note;
      topicSource.href = topic.url;
      topicSource.textContent = topic.source + " ↗";
    }
    if (item?.name === "芙蓉隧道内部") {
      if (!cut) {
        autoCut = true;
        setCutaway(true);
      }
    } else if (autoCut) {
      autoCut = false;
      setCutaway(false);
    }
    landmark = place ?? landmarks.find((entry) => entry.osm_id === Number(mesh?.userData.osm_id));
    places.value = estimate ? "" : (landmark?.id ?? "");
    el("summary").hidden = !!(mesh || landmark || selection);
    el("detail").hidden = !mesh && !landmark && !selection;
    el("sheet").hidden = !landmark;
    el("sheetLabel").textContent = estimate
      ? "楼群代表建筑 · 三视图与参考图"
      : "正交三视图 · 即梦 AI 参考";
    el("attributes").hidden = !mesh || !!estimate;
    el("estimate").hidden = !estimate;
    el("angles").hidden = !item && !activeGate;
    el("focus").textContent = topic || activeGate ? "复位机位" : item ? "聚焦场景" : "聚焦建筑";
    const id = estimate?.id ?? landmark?.id;
    const shot = item ?? (id ? scenes.find((entry) => entry.landmark === id) : undefined);
    photo.textContent = estimate ? "楼群取景 ↗" : "游戏取景 ↗";
    if (!keepView) angle = shot?.angle ?? 1;
    updateShot(shot);
    if (mesh && !estimate) mesh.material = selected;
    const data = mesh?.userData;
    const source = heightSources[data?.height_source] ?? data?.height_source;
    el("name").textContent =
      estimate?.title || selection?.name || landmark?.name || data?.name_zh || "未命名建筑";
    el("osm").textContent = data?.osm_id ?? "未匹配独立轮廓";
    el("height").textContent =
      data?.height_m == null
        ? "—"
        : Number(Number(data.height_m).toFixed(2)) + " m" + (source ? " · " + source : "");
    el("source").textContent = data?.source || (mesh ? "OpenStreetMap" : "—");
    if (!keepView) {
      el("expand").setAttribute("aria-expanded", "false");
      el("expand").textContent = "详情";
      el("detail").closest("section")!.scrollTop = 0;
    }
    if (selection && !keepView) focus();
    else draw();
    syncLocation();
  }

  function frame(target: T.Vector3, direction: T.Vector3, zoom: number) {
    // Frame the subject between the directory and the detail card on phones.
    // In landscape it fits beside the card, above the bottom action strip.
    if (canvas.clientWidth < 720 || canvas.clientHeight < 500) {
      const right = new T.Vector3().crossVectors(camera.up, direction).normalize();
      const up = new T.Vector3().crossVectors(direction, right).normalize();
      const canvasBox = canvas.getBoundingClientRect();
      const picker = document.querySelector(".pickers")!.getBoundingClientRect();
      const card = el("detail").closest("section")!.getBoundingClientRect();
      const footer = document.querySelector("footer")!.getBoundingClientRect();
      const beside = canvasBox.width > canvasBox.height;
      const bottom = beside ? footer.top : card.top;
      const top = beside ? canvasBox.top : picker.bottom;
      const offset = (bottom + top - canvasBox.top - canvasBox.bottom) / 2;
      target.addScaledVector(up, offset / zoom);
    }
    view(target, direction, zoom);
  }

  function focus() {
    manual = false;
    const size = Math.min(canvas.clientWidth, canvas.clientHeight);
    if (reading) {
      // The sandbox's gilded name is only 78 cm wide. Keep the original
      // numbered photographs separate from this front view of the relief.
      const target = new T.Vector3(-986.504, 1.81, -229.655);
      const direction = new T.Vector3(-0.4232, 0.213, 0.906);
      // Find a clear frame above the card on phones or beside it in landscape.
      const rect = canvas.getBoundingClientRect();
      const card = el("detail").closest("section")!.getBoundingClientRect();
      const left = card.right - rect.left + 12;
      const above = card.top - rect.top;
      const side = rect.width - left - 76;
      const beside = Math.min(side / 1.35, (rect.height - 44) / 1.65);
      const over = Math.min(rect.width / 1.38, above / 1.65);
      const zoom = T.MathUtils.clamp(Math.max(beside, over), 1, 390);
      const right = new T.Vector3().crossVectors(camera.up, direction).normalize();
      const up = new T.Vector3().crossVectors(direction, right).normalize();
      const bottom = beside >= over ? 44 : rect.height - above;
      if (beside >= over)
        target.addScaledVector(right, Math.min(0, rect.width / 2 - left - zoom * 0.6) / zoom);
      target.addScaledVector(up, -bottom / (2 * zoom));
      view(target, direction, zoom);
      return;
    }
    if (activeGate) {
      if (cut) setCutaway(false);
      const { x, z, yaw, width, height } = activeGate;
      const target = new T.Vector3(x, __CAMPUS_GATE_HEIGHTS__[activeGate.id]! + height * 0.5, z);
      // Clear the coastal viaduct and the roof opposite the apartment entrance.
      const slope = activeGate.id === "baicheng" || activeGate.id === "apartments" ? 0.98 : 0.46;
      const direction = new T.Vector3(Math.sin(yaw), slope, Math.cos(yaw));
      // Leave enough approach road visible below the opening on short displays.
      const span = Math.max(45, width * 2, height * 4);
      frame(
        target,
        direction,
        Math.min(canvas.clientWidth / span, canvas.clientHeight / (height * 2.6)),
      );
      return;
    }
    if (activeTopic) {
      if (cut) setCutaway(false);
      const target = new T.Vector3(...activeTopic.target);
      const direction = new T.Vector3(...activeTopic.eye).sub(target);
      frame(target, direction, canvas.clientWidth / activeTopic.width);
      return;
    }
    if (activeScene) {
      // Preserve the game's target and bearing, raising the camera above nearby roofs.
      const [x, y, z, tx, ty, tz, fov] = activeScene.views[angle - 1]!;
      const target = new T.Vector3(tx, ty, tz);
      const direction = new T.Vector3(x, y, z).sub(target);
      const height = 2 * direction.length() * Math.tan(T.MathUtils.degToRad(fov / 2));
      const span = T.MathUtils.clamp(height * 1.7, 48, 1050);
      direction.y = Math.max(direction.y, Math.hypot(direction.x, direction.z) * 0.8);
      frame(target, direction, size / span);
      return;
    }
    const box = current ? new T.Box3().setFromObject(current) : undefined;
    const target = box?.getCenter(new T.Vector3()) ?? new T.Vector3(landmark?.x, 6, landmark?.z);
    let span = box ? Math.max(40, box.getSize(new T.Vector3()).length()) : 85;
    const direction = new T.Vector3(0.52, 0.68, 1);
    if (current && lots.has(current)) direction.applyAxisAngle(camera.up, current.rotation.y);
    // Look into the west portal and at the outer face of the gate.
    if (landmark?.id === "furong") {
      direction.set(-1, 0.38, 0.16);
      span = 24;
    } else if (landmark?.id === "danan") {
      direction.set(-1, 0.44, -0.52);
      span = 34;
    }
    frame(target, direction, (size * 0.57) / span);
  }

  function selectScene(item: CampusScene, keepView = false) {
    const place = landmarks.find((entry) => entry.id === item.landmark);
    const mesh = buildings.find((node) => Number(node.userData.osm_id) === place?.osm_id);
    select(mesh, place, item, keepView);
  }
  setupDirectory((item) => {
    selectScene(item);
    if (!wantColor) void switchModel(true);
  });
  const gateDirectory = setupGates((gate) => {
    if (!wantColor) void switchModel(true);
    select(undefined, undefined, gate);
  });
  function stepAngle(delta: number) {
    if (activeGate) {
      const index = (gates.indexOf(activeGate) + delta + gates.length) % gates.length;
      select(undefined, undefined, gates[index]);
      return;
    }
    if (!activeScene) return;
    if (reading) showInscription(false);
    const count = activeScene.views.length;
    angle = ((angle - 1 + delta + count) % count) + 1;
    updateShot(activeScene);
    focus();
  }
  el("previous").onclick = () => stepAngle(-1);
  el("next").onclick = () => stepAngle(1);
  el("close").onclick = () => select();
  setupTools(
    canvas,
    orbit,
    () => link(true),
    draw,
    () => {
      if (el("detail").hidden) overview();
      else focus();
    },
    () => select(),
  );
  el("focus").onclick = () => {
    if (canRead()) {
      showInscription(!reading);
      updateShot(activeScene);
    }
    focus();
  };

  for (const topic of topics) topicPicker.add(new Option(topic.name, topic.id));
  topicPicker.disabled = false;
  topicPicker.onchange = () => {
    const topic = topics.find((entry) => entry.id === topicPicker.value);
    if (topic && !wantColor) void switchModel(true);
    select(undefined, undefined, topic);
    if (!topic) overview();
  };

  let sheet: AbortController | undefined;
  function clearReference() {
    sheet?.abort();
    sheet = undefined;
    picture.hidden = true;
    picture.removeAttribute("src");
  }
  dialog.addEventListener("close", () => {
    if (!dialog.open) clearReference();
  });
  async function showReference(ai: boolean) {
    if (!landmark) return;
    clearReference();
    sheet = new AbortController();
    const { signal } = sheet;
    const path = "/assets/" + (ai ? "seedream-" : "projection-") + landmark.id + ".webp";
    el("title").textContent = landmark.name;
    el("blender").setAttribute("aria-pressed", String(!ai));
    el("seedream").setAttribute("aria-pressed", String(ai));
    el("caption").textContent = ai
      ? "即梦 AI 生成，仅供造型辅助参考，尺寸与细节未经实测核验。"
      : "由现有 Blender 模型正交投影生成。";
    picture.alt = landmark.name + (ai ? "的即梦 AI 生成参考图" : "的模型正交三视图");
    try {
      const { referenceUrl } = await import("../shared/images");
      const url = await referenceUrl(path, signal);
      if (signal.aborted) return;
      picture.src = url;
      await picture.decode();
      if (!signal.aborted) picture.hidden = false;
    } catch {
      if (signal.aborted) return;
      clearReference();
      el("caption").textContent = ai
        ? "该建筑暂未提供即梦 AI 生成图。"
        : "该建筑的 Blender 图纸暂不可用。";
    }
  }
  el("sheet").onclick = () => {
    void showReference(false);
    dialog.showModal();
  };
  el("seedream").onclick = () => void showReference(true);
  el("blender").onclick = () => void showReference(false);
  places.onchange = () => {
    const item = landmarks.find((entry) => entry.id === places.value);
    if (!item) {
      select();
      overview();
      return;
    }
    const mesh = buildings.find((node) => Number(node.userData.osm_id) === item.osm_id);
    select(mesh, item);
    focus();
    if (!mesh && !wantColor) void switchModel(true);
  };

  // Keep the white geometry as the picking layer in both views. The coloured
  // model combines many facades into instanced meshes without building IDs.
  const ray = new T.Raycaster();
  let down: PointerEvent | undefined;
  surface.addEventListener("pointerdown", (event) => {
    down = !reading && event.button === 0 && event.isPrimary ? event : undefined;
  });
  surface.addEventListener("pointermove", (event) => {
    if (
      down &&
      (event.pointerId !== down.pointerId ||
        Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5)
    )
      down = undefined;
  });
  surface.addEventListener("pointercancel", () => {
    down = undefined;
  });
  surface.addEventListener("pointerup", (event) => {
    if (
      !down ||
      event.pointerId !== down.pointerId ||
      Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5
    )
      return;
    const target = down.target;
    down = undefined;
    if (target instanceof HTMLButtonElement) {
      target.click();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (event.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (event.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    const targets = wantColor ? sandboxBuildings : buildings;
    select(ray.intersectObjects<T.Mesh>(targets, false)[0]?.object);
  });

  const trees = el("trees");
  const perimeter = el("perimeter");
  const cutaway = el("cutaway");
  let cut = false;
  let autoCut = false;
  function setCutaway(enabled: boolean) {
    cut = enabled;
    updateLayers();
    cutaway.setAttribute("aria-pressed", String(cut));
    cutaway.querySelector("span")!.textContent = cutaway.title = cut ? "恢复山体" : "剖开山体";
  }
  cutaway.onclick = () => {
    autoCut = false;
    setCutaway(!cut);
    draw();
    syncLocation();
  };
  for (const button of [trees, perimeter]) {
    button.onclick = () => {
      button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
      updateLayers();
      draw();
      syncLocation();
    };
  }

  function updateLayers() {
    models.show(
      wantColor,
      cut,
      trees.getAttribute("aria-pressed") === "true",
      perimeter.getAttribute("aria-pressed") === "true",
    );
    renderer.shadowMap.needsUpdate = true;
  }

  const loading = new Set<boolean>();
  const paused = new Set<() => void>();
  const failed = new Map<boolean, "reload" | "retry">();
  function present() {
    updateLayers();
    const stage = models.stage(wantColor);
    if (pendingReading && canRead()) {
      pendingReading = false;
      showInscription(true);
      focus();
    }
    if (activeScene?.name === "陈嘉庚铜像") updateShot(activeScene);
    const error = failed.has(wantColor);
    canvas.dataset.stage = error ? "error" : stage;
    canvas.dataset.model = wantColor ? "sandbox" : "whitebox";
    Object.assign(canvas.dataset, models.stats());
    trees.hidden = !wantColor || !models.layers.vegetation.length;
    perimeter.hidden = !wantColor || !models.walls.length;
    cutaway.hidden = !wantColor || !models.layers.mountains.length;
    el("stream").hidden = stage === "ready";
    el("retry").hidden = !error;
    const stale = failed.get(wantColor) === "reload";
    el("retry").textContent = stale ? "刷新" : "重试";
    el("progress").textContent = stale
      ? "请刷新页面以重新载入校园细节"
      : error
        ? "细节载入失败，仍可浏览"
        : wantColor && stage === "overview"
          ? "正在载入建筑细节…"
          : "正在载入地形细节…";
  }

  // Continue in the requested mode only. A late response can populate the
  // cache, but cannot change a selection, camera or layer preference.
  async function refine(color: boolean) {
    if (loading.has(color) || failed.get(color) === "reload" || models.stage(color) === "ready")
      return;
    loading.add(color);
    failed.delete(color);
    async function awaitSelection() {
      while (color !== wantColor) await new Promise<void>((resume) => paused.add(resume));
    }
    try {
      while (color === wantColor && models.stage(color) !== "ready") {
        await models.loadNext(color, awaitSelection, async (done, total) => {
          await awaitSelection();
          // A sibling part may have failed while this response was paused.
          if (!failed.has(color))
            el("progress").textContent = "正在载入地形细节 " + done + " / " + total;
        });
        if (color === wantColor) {
          present();
          draw();
        }
      }
    } catch (error) {
      failed.set(color, error instanceof MissingTransfer ? "reload" : "retry");
      if (color === wantColor) present();
      console.warn("校园细节载入失败", error);
    } finally {
      loading.delete(color);
    }
  }

  function switchModel(showColor: boolean, initial = false) {
    if (!showColor) pendingReading = false;
    if (!showColor && reading) {
      showInscription(false);
      focus();
    }
    // Only the inactive layer can have paused work. Recheck the mode on
    // wake so even a rapid switch back keeps the right downloads paused.
    if (wantColor !== showColor) {
      wantColor = showColor;
      for (const resume of paused) resume();
      paused.clear();
    }
    if (!sky && !showColor && (activeTopic || activeGate)) {
      select();
      isOverview = true;
    } else if (!showColor && current && lots.has(current)) select();
    el("count").textContent = showColor
      ? buildings.length + " 个轮廓 · " + lots.size + " 栋估算楼"
      : buildings.length + " 个校园及周边建筑轮廓";
    el("labels").hidden = !showColor;
    el("white").setAttribute("aria-pressed", String(!showColor));
    el("color").setAttribute("aria-pressed", String(showColor));
    el("tip").textContent = showColor
      ? scenes.length +
        " 处实景 · " +
        scenes.reduce((count, item) => count + item.views.length, 0) +
        " 个取景机位"
      : "点选建筑查看白模信息";
    syncLocation();
    if (!initial) void refine(showColor);
    present();
    if (initial) resize();
    else if (!sky && isOverview) overview();
    else draw();
    status.hidden = true;
  }
  el("white").onclick = () => switchModel(false);
  el("color").onclick = () => switchModel(true);
  el("retry").onclick = () =>
    failed.get(wantColor) === "reload" ? location.reload() : switchModel(wantColor);
  if (sky) {
    const hidden = params.get("hide")?.split(",") ?? [];
    for (const name of ["trees", "labels", "perimeter"]) {
      if (hidden.includes(name)) el(name).setAttribute("aria-pressed", "false");
    }
  }
  el("labels").addEventListener("click", syncLocation);
  switchModel(wantColor, true);
  let pendingPlace = sky ? params.get("place") : null;
  if (initialView) select(undefined, undefined, initialView);
  else if (initialScene) {
    selectScene(initialScene);
    const requested = Number(params.get("angle"));
    if (Number.isInteger(requested) && requested > 0 && requested <= initialScene.views.length) {
      angle = requested;
      updateShot(initialScene);
      focus();
    }
  } else if (sky) {
    const building = buildings.find(
      (node) => String(node.userData.osm_id) === params.get("building"),
    );
    const lot =
      wantColor &&
      [...lots].find(([, item]) => item.id + "." + item.number === params.get("block"));
    const mesh = building ?? (lot && lot[0]);
    if (mesh) {
      select(mesh);
      focus();
    }
  }
  if (activeScene || activeGate || activeTopic || current) pendingPlace = null;
  if (sky && params.get("cut") === "1") {
    setCutaway(true);
    draw();
  }
  const saved = sky && readView(params.get("view"));
  if (saved) {
    const [x, y, z, yaw, pitch, span] = saved;
    manual = true;
    view(
      new T.Vector3(x, y, z),
      new T.Vector3().setFromSphericalCoords(1, pitch, yaw),
      Math.min(canvas.clientWidth, canvas.clientHeight) / span,
    );
  }
  restoring = false;
  if (!pendingPlace) syncLocation();
  new ResizeObserver(resize).observe(canvas);
  // Let the overview paint before starting the surrounding buildings. A
  // hidden tab can still finish its selected layer without waiting on RAF.
  await yieldForInput();
  await yieldForInput();
  performance.mark("xmu-campus-interactive");
  void refine(wantColor);
  startTelemetry();

  // The directory also works without model projections.
  try {
    const response = await fetch("/assets/projections.json");
    if (!response.ok) throw Error("未找到建筑索引");
    landmarks.push(...(await response.json()));
    for (const item of landmarks) places.add(new Option(item.name, item.id));
    places.disabled = false;
    // A visitor can already have changed cameras while the index was in flight.
    if (activeScene?.landmark) selectScene(activeScene, true);
    else if (current) select(current, undefined, undefined, true);
    else if (pendingPlace && new URL(location.href).searchParams.get("place") === pendingPlace) {
      const target = landmarks.find((entry) => entry.id === pendingPlace);
      if (target) {
        select(
          buildings.find((node) => Number(node.userData.osm_id) === target.osm_id),
          target,
        );
        if (!manual) focus();
      } else syncLocation();
    }
  } catch (error) {
    console.warn(error);
    places.hidden = true;
  }
}

start().catch((error) => {
  console.error(error);
  status.hidden = false;
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "刷新";
  refresh.onclick = () => location.reload();
  status.replaceChildren("无法载入校园，请检查网络和 WebGL 支持。", refresh);
});
