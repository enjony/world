import "../shared/telemetry";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { contextOptions, detectTier, profiles, renderRatio } from "../shared/quality";
import {
  academics,
  masterResidences as residencePlan,
  masterStaff as staffPlan,
  type Block,
} from "../pages/home/east-plan";
import { gates } from "../pages/home/gates";
import { loadGround } from "../pages/home/heightmap";
import { terrainHeight } from "../pages/home/relief";
import { gateMeta, setupGates, type Gate } from "./gate-directory";
import { type CampusScene, scenes, setupDirectory, type Topic, topics } from "./scenes";

const el = (id: string) => document.getElementById(id)!;
const canvas = el("viewer") as HTMLCanvasElement;
const status = el("status");
const loader = new GLTFLoader();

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

function prepareSite(site: T.Group) {
  const mountains: T.Object3D[] = [];
  const vegetation: { mesh: T.InstancedMesh; total: number; flat: number }[] = [];
  const groups = new Map<string, T.Mesh[]>();
  site.updateMatrixWorld(true);
  site.traverse((node) => {
    if (/山体|五老峰/.test(node.name)) mountains.push(node);
    if (!(node instanceof T.Mesh)) return;
    node.receiveShadow = true;
    if (!/^(canopy|tree)[-_]/i.test(node.name)) return;
    node.castShadow = true;
    if (node instanceof T.InstancedMesh) {
      vegetation.push({ mesh: node, total: node.count, flat: node.count });
      return;
    }
    // Linked trees share one vertex-coloured mesh and material per species.
    const key = node.geometry.uuid + "/" + node.material.uuid;
    const group = groups.get(key) ?? [];
    group.push(node);
    groups.set(key, group);
  });
  const inverse = site.matrixWorld.clone().invert();
  const matrix = new T.Matrix4();
  for (const group of groups.values()) {
    const first = group[0]!;
    const mesh = new T.InstancedMesh(first.geometry, first.material, group.length);
    mesh.name = "canopy-" + vegetation.length;
    mesh.castShadow = mesh.receiveShadow = true;
    // Place trees rooted on the plain first. A cutaway can then remove the
    // suspended hillside trees by changing the draw count, without rebatching.
    let flat = 0,
      hill = group.length;
    for (const tree of group) {
      // Shangxian's crowns start at the top of trunks fixed to the stand,
      // which stays in place when the mountain terrain is cut away.
      const onHill =
        !tree.name.startsWith("tree-shangxian-palm-") && tree.matrixWorld.elements[13] > 0.5;
      const index = onHill ? --hill : flat++;
      mesh.setMatrixAt(index, matrix.multiplyMatrices(inverse, tree.matrixWorld));
      tree.removeFromParent();
    }
    // Include all trees in the bounds even if the first render is a cutaway.
    mesh.computeBoundingSphere();
    site.add(mesh);
    vegetation.push({ mesh, total: group.length, flat });
  }
  return { mountains, vegetation };
}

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
    button.onclick = () => choose(scene);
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
  const tier = detectTier();
  const renderer = new T.WebGLRenderer({ canvas, ...contextOptions(tier) });
  canvas.dataset.quality = tier;
  renderer.setClearColor(0xd8e6e5);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 18000);
  const orbit = new OrbitControls(camera, canvas);
  orbit.maxPolarAngle = Math.PI * 0.44;
  orbit.screenSpacePanning = false;
  orbit.zoomToCursor = true;
  orbit.maxZoom = 50;

  const [{ scene: white }] = await Promise.all([
    loader.loadAsync("/assets/campus-white.glb"),
    loadGround(),
  ]);
  scene.add(white);
  white.updateMatrixWorld(true);
  const buildings: T.Mesh[] = [];
  const bounds = new T.Box3();
  const clay = new T.MeshLambertMaterial({ color: 0xfffdf5 });
  const selected = new T.MeshLambertMaterial({ color: 0xe67648 });
  white.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.receiveShadow = true;
    if (!node.name.startsWith("osm-") || node.userData.osm_id == null) return;
    node.material = clay;
    node.castShadow = true;
    buildings.push(node);
    bounds.expandByObject(node);
  });
  if (!buildings.length) throw Error("白模没有可选的 OSM 建筑");
  const { lots, outline } = haiyunLots();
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
  const params = new URLSearchParams(location.search);
  const initialView =
    gates.find((gate) => gate.id === params.get("gate")) ??
    topics.find((entry) => entry.id === params.get("topic"));
  let wantColor = !!initialView || params.get("mode") === "sandbox";
  let isOverview = false;

  function draw() {
    const metres = 100 / camera.zoom;
    const unit = 10 ** Math.floor(Math.log10(metres));
    const distance = unit * (metres >= unit * 5 ? 5 : metres >= unit * 2 ? 2 : 1);
    el("scale").style.width = distance * camera.zoom + "px";
    el("scale").textContent = Number(distance.toPrecision(3)) + " m";
    el("north").querySelector("svg")!.style.transform =
      "rotate(" + orbit.getAzimuthalAngle() + "rad)";
    renderer.render(scene, camera);
    updateMarkers();
  }
  orbit.addEventListener("change", draw);
  orbit.addEventListener("start", () => {
    isOverview = false;
  });

  function view(target: T.Vector3, direction: T.Vector3, zoom: number) {
    isOverview = false;
    orbit.target.copy(target);
    camera.position.copy(target).addScaledVector(direction.normalize(), 8000);
    camera.zoom = T.MathUtils.clamp(zoom, orbit.minZoom, orbit.maxZoom);
    camera.updateProjectionMatrix();
    if (!orbit.update()) draw();
  }

  function overview(plan = false) {
    const size = canvas.getBoundingClientRect();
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
  const photo = el("photo") as HTMLAnchorElement;

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    // The on-demand desktop viewer can retain full detail on large displays.
    const ratio =
      tier === "high"
        ? Math.min(devicePixelRatio, profiles.high.dpr)
        : renderRatio(tier, w, h, devicePixelRatio);
    renderer.setDrawingBufferSize(w, h, ratio);
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    orbit.minZoom = Math.min(w, h) / (radius * 6);
    if (activeScene || activeTopic || activeGate) focus();
    else overview();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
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
    view(
      new T.Vector3(-613, 12, -276),
      new T.Vector3(0.42, 0.82, 1),
      Math.min(canvas.clientWidth / 525, canvas.clientHeight / 390),
    );
  };
  el("north").onclick = () =>
    view(
      orbit.target,
      new T.Vector3(0, Math.cos(orbit.getPolarAngle()), Math.sin(orbit.getPolarAngle())),
      camera.zoom,
    );
  function zoom(factor: number) {
    isOverview = false;
    camera.zoom = T.MathUtils.clamp(camera.zoom * factor, orbit.minZoom, orbit.maxZoom);
    camera.updateProjectionMatrix();
    draw();
  }
  el("plus").onclick = () => zoom(1.5);
  el("minus").onclick = () => zoom(1 / 1.5);

  function updateShot(shot?: CampusScene) {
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
    const place = shot?.name ?? activeTopic?.gamePlace;
    photo.hidden = !place;
    if (place) photo.href = "/?" + new URLSearchParams({ place, angle: String(angle) });
    else photo.removeAttribute("href");
    if (shot) el("angle").textContent = "机位 " + angle + " / " + shot.views.length;
  }

  function syncLocation() {
    const url = new URL(location.href);
    if (wantColor) url.searchParams.set("mode", "sandbox");
    else url.searchParams.delete("mode");
    if (activeTopic) url.searchParams.set("topic", activeTopic.id);
    else url.searchParams.delete("topic");
    if (activeGate) url.searchParams.set("gate", activeGate.id);
    else url.searchParams.delete("gate");
    if (url.href !== location.href) history.replaceState(null, "", url);
  }

  function select(mesh?: T.Mesh, place?: Landmark, selection?: CampusScene | Topic | Gate) {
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
    activeTopic = topic;
    topicPicker.value = topic?.id ?? "";
    el("topicInfo").hidden = !topic;
    if (topic) {
      el("topicNote").textContent = topic.note;
      topicSource.href = topic.url;
      topicSource.textContent = topic.source + " ↗";
    }
    syncLocation();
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
    el("sheet").textContent = estimate
      ? "楼群代表建筑 · 三视图与参考图"
      : "正交三视图 · 即梦 AI 参考";
    el("attributes").hidden = !mesh || !!estimate;
    el("estimate").hidden = !estimate;
    el("angles").hidden = !item && !activeGate;
    el("focus").textContent = topic || activeGate ? "复位机位" : item ? "聚焦场景" : "聚焦建筑";
    const id = estimate?.id ?? landmark?.id;
    const shot = item ?? (id ? scenes.find((entry) => entry.landmark === id) : undefined);
    photo.textContent = estimate ? "楼群取景 ↗" : "游戏取景 ↗";
    angle = shot?.angle ?? 1;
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
    if (selection) focus();
    else draw();
  }

  function frame(target: T.Vector3, direction: T.Vector3, zoom: number) {
    // Reserve the lower third for the building details on narrow displays.
    if (canvas.clientWidth < 720) {
      const right = new T.Vector3().crossVectors(camera.up, direction).normalize();
      const up = new T.Vector3().crossVectors(direction, right).normalize();
      target.addScaledVector(up, -Math.min(105, canvas.clientHeight * 0.16) / zoom);
    }
    view(target, direction, zoom);
  }

  function focus() {
    const size = Math.min(canvas.clientWidth, canvas.clientHeight);
    if (activeGate) {
      if (cut) setCutaway(false);
      const { x, z, yaw, width, height } = activeGate;
      const target = new T.Vector3(x, terrainHeight(x, z) + height * 0.5, z);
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

  function selectScene(item: CampusScene) {
    const place = landmarks.find((entry) => entry.id === item.landmark);
    const mesh = buildings.find((node) => Number(node.userData.osm_id) === place?.osm_id);
    select(mesh, place, item);
  }
  const directory = setupDirectory((item) => {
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
    const count = activeScene.views.length;
    angle = ((angle - 1 + delta + count) % count) + 1;
    updateShot(activeScene);
    focus();
  }
  el("previous").onclick = () => stepAngle(-1);
  el("next").onclick = () => stepAngle(1);
  el("close").onclick = () => select();
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dialog.open && !directory.open && !gateDirectory.dialog.open)
      select();
  });
  el("focus").onclick = focus;

  for (const topic of topics) topicPicker.add(new Option(topic.name, topic.id));
  topicPicker.disabled = false;
  topicPicker.onchange = () => {
    const topic = topics.find((entry) => entry.id === topicPicker.value);
    if (topic && !wantColor) void switchModel(true);
    select(undefined, undefined, topic);
    if (!topic) overview();
  };

  function showReference(ai: boolean) {
    if (!landmark) return;
    el("title").textContent = landmark.name;
    el("blender").setAttribute("aria-pressed", String(!ai));
    el("seedream").setAttribute("aria-pressed", String(ai));
    el("caption").textContent = ai
      ? "即梦 AI 生成，仅供造型辅助参考，尺寸与细节未经实测核验。"
      : "由现有 Blender 模型正交投影生成。";
    picture.hidden = true;
    picture.alt = landmark.name + (ai ? "的即梦 AI 生成参考图" : "的模型正交三视图");
    picture.onload = () => {
      picture.hidden = false;
    };
    picture.onerror = () => {
      el("caption").textContent = ai
        ? "该建筑暂未提供即梦 AI 生成图。"
        : "该建筑的 Blender 图纸暂不可用。";
    };
    picture.src = "/assets/" + (ai ? "seedream-" : "projection-") + landmark.id + ".webp";
  }
  el("sheet").onclick = () => {
    showReference(false);
    dialog.showModal();
  };
  el("seedream").onclick = () => showReference(true);
  el("blender").onclick = () => showReference(false);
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
  canvas.addEventListener("pointerdown", (event) => {
    down = event.button === 0 && event.isPrimary ? event : undefined;
  });
  canvas.addEventListener("pointercancel", () => {
    down = undefined;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (
      !down ||
      event.pointerId !== down.pointerId ||
      Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5
    )
      return;
    down = undefined;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (event.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (event.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    const targets = white.visible ? buildings : sandboxBuildings;
    select(ray.intersectObjects<T.Mesh>(targets, false)[0]?.object);
  });

  const trees = el("trees");
  const perimeter = el("perimeter");
  const walls: T.Mesh[] = [];
  const cutaway = el("cutaway");
  let layers: ReturnType<typeof prepareSite> | undefined;
  let cut = false;
  let autoCut = false;
  function setCutaway(enabled: boolean) {
    cut = enabled;
    if (layers) {
      for (const node of layers.mountains) node.visible = !cut;
      for (const { mesh, total, flat } of layers.vegetation) mesh.count = cut ? flat : total;
    }
    cutaway.setAttribute("aria-pressed", String(cut));
    cutaway.querySelector("span")!.textContent = cutaway.title = cut ? "恢复山体" : "剖开山体";
    renderer.shadowMap.needsUpdate = true;
  }
  cutaway.onclick = () => {
    autoCut = false;
    setCutaway(!cut);
    draw();
  };
  trees.onclick = () => {
    if (!layers) return;
    const visible = trees.getAttribute("aria-pressed") !== "true";
    for (const { mesh } of layers.vegetation) mesh.visible = visible;
    trees.setAttribute("aria-pressed", String(visible));
    renderer.shadowMap.needsUpdate = true;
    draw();
  };
  perimeter.onclick = () => {
    const visible = perimeter.getAttribute("aria-pressed") !== "true";
    for (const mesh of walls) mesh.visible = visible;
    perimeter.setAttribute("aria-pressed", String(visible));
    renderer.shadowMap.needsUpdate = true;
    draw();
  };
  let color: T.Group | undefined;
  let loading = false;
  async function switchModel(showColor: boolean) {
    wantColor = showColor;
    if (showColor && !color) {
      if (loading) return;
      loading = true;
      status.hidden = false;
      status.textContent = "正在载入全景沙盘…";
      try {
        const [model, site] = await Promise.all([
          loader.loadAsync("/assets/siming.glb"),
          loader.loadAsync("/assets/campus-site.glb"),
        ]);
        // siming.glb stores instance paint without material definitions.
        // GLTFLoader defaults to metal, which needs an environment map.
        const plain = new T.MeshLambertMaterial();
        const painted = new T.MeshLambertMaterial({ vertexColors: true });
        model.scene.traverse((node) => {
          if (!(node instanceof T.Mesh)) return;
          if (node.userData.finish === "perimeter") walls.push(node);
          node.material = node.geometry.hasAttribute("color") ? painted : plain;
          node.castShadow = node.userData.kind !== "disk";
          node.receiveShadow = true;
        });
        layers = prepareSite(site.scene);
        canvas.dataset.perimeterBatches = String(walls.length);
        canvas.dataset.treeInstances = String(
          layers.vegetation.reduce((sum, batch) => sum + batch.total, 0),
        );
        canvas.dataset.treeBatches = String(layers.vegetation.length);
        canvas.dataset.mountainNodes = String(layers.mountains.length);
        setCutaway(cut);
        color = new T.Group();
        color.add(site.scene, model.scene);
        color.visible = false;
        scene.add(color);
        if (!wantColor) return;
      } catch (error) {
        console.error(error);
        status.textContent = "沙盘加载失败，请点击「全景沙盘」重试";
        wantColor = false;
        return;
      } finally {
        loading = false;
      }
    }
    white.visible = !showColor;
    if (color) color.visible = showColor;
    if (!showColor && (activeTopic || activeGate)) {
      select();
      overview();
    } else if (!showColor && current && lots.has(current)) select();
    el("count").textContent = showColor
      ? buildings.length + " 个 OSM 轮廓 · " + lots.size + " 栋海韵估算楼"
      : buildings.length + " 个校园及周边建筑轮廓";
    trees.hidden = !showColor || !layers?.vegetation.length;
    perimeter.hidden = !showColor || !walls.length;
    cutaway.hidden = !showColor || !layers?.mountains.length;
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
    renderer.shadowMap.needsUpdate = true;
    status.hidden = true;
    if (isOverview) overview();
    else draw();
  }
  el("white").onclick = () => switchModel(false);
  el("color").onclick = () => switchModel(true);
  el("count").textContent = buildings.length + " 个校园及周边建筑轮廓";
  if (initialView) select(undefined, undefined, initialView);
  else if (params.has("gate")) syncLocation();
  if (wantColor) void switchModel(true);
  else status.hidden = true;

  // The directory also works without model projections.
  try {
    const response = await fetch("/assets/projections.json");
    if (!response.ok) throw Error("未找到建筑索引");
    landmarks.push(...(await response.json()));
    for (const item of landmarks) places.add(new Option(item.name, item.id));
    places.disabled = false;
    if (activeScene) selectScene(activeScene);
    else if (current) select(current);
  } catch (error) {
    console.warn(error);
    places.hidden = true;
  }
}

start().catch((error) => {
  console.error(error);
  status.hidden = false;
  status.textContent = "无法显示建筑白模，请检查模型文件和 WebGL 支持后刷新。";
});
