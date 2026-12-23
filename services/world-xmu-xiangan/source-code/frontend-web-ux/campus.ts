import { stadium } from "./stadium";
import { library } from "./library";
import { entrance } from "./entrance";
import { grove } from "./grove";
import { modelBytes, campusTextures } from "./resources";
import { courts } from "./courts";
import { linJican } from "./lin-jican";
import { eastBank, lakeside } from "./lakeside";
import { finish } from "./materials";
import { gradeCampus } from "./terrain";
import { elevation } from "./elevation";
import sites from "./sites.json";
import { extendCampus, districts, plantCampus } from "./extension";
import { Sky } from "three/addons/objects/Sky.js";
import { nearPlane, overviewScale, farPlane } from "./camera-depth";
import { createTourView } from "./tour-view";
import { TourClock } from "./tour-clock";
import { SceneFrames } from "./scene-frames";

import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const status = document.querySelector("#status");
async function init() {
  const compact =
    matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 500;
  const textures = campusTextures(compact);
  const renderer = new T.WebGLRenderer({ antialias: !compact });
  document.body.prepend(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.25 : 1.7));
  const scene = new T.Scene();
  scene.background = new T.Color(0xe0efe9);
  scene.fog = new T.FogExp2(0xe0efe9, 0.000065);
  const camera = new T.PerspectiveCamera(44, 1, 1.9, farPlane);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.48;
  controls.minDistance = 14;
  controls.maxDistance = 7900;
  const sun = new T.DirectionalLight(0xfff1d9, 3.05);
  sun.position.set(-350, 600, 250);
  scene.add(sun, new T.HemisphereLight(0xfffef4, 0xc0cbdc, 1.58));
  const sky = new Sky();
  sky.scale.setScalar(2500);
  const atmosphere = sky.material.uniforms;
  atmosphere.sunPosition.value.copy(sun.position).normalize();
  atmosphere.turbidity.value = 4;
  atmosphere.rayleigh.value = 1.6;
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    "#include <tonemapping_fragment>",
    "gl_FragColor.rgb = 1.0 - exp(-gl_FragColor.rgb * 0.36);",
  );
  scene.add(sky);
  renderer.shadowMap.type = T.PCFShadowMap;
  // A campus-wide shadow frustum produced a dark rectangle in mobile Safari.
  // Skip the extra depth pass on compact devices.
  sun.castShadow = !compact;
  Object.assign(sun.shadow.camera, { left: -560, right: 980, top: 560, bottom: -560, far: 1800 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.normalBias = 0.32;
  sun.shadow.bias = -0.00065;
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.autoUpdate = false;
  const [model, bench] = await Promise.all(
    (["campus.glb", "bench.glb"] as const).map(
      async (name) => (await new GLTFLoader().parseAsync(await modelBytes(name), "")).scene,
    ),
  );
  model.traverse((o) => {
    if (o.isMesh) {
      o.material.flatShading = !o.geometry.attributes.normal;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  linJican(model);
  eastBank(model);
  const displayContours = gradeCampus(model);
  const contours = document.querySelector<HTMLButtonElement>("#contours")!;
  stadium(model);
  courts(model);
  lakeside(model);
  extendCampus(model);
  await library(model, scene);
  entrance(scene, model);
  grove(scene, model);
  await finish(model, textures.loader);
  plantCampus(scene);
  scene.add(model);

  bench.traverse((part) => {
    if (!part.isMesh) return;
    part.material = new T.MeshStandardMaterial({
      color: /seat|back/.test(part.name) ? 0x905637 : 0x484f51,
      roughness: 0.72,
    });
    part.castShadow = part.receiveShadow = true;
  });
  for (const side of [-1, 1]) {
    const seat = bench.clone();
    const x = -50 + side * 5;
    const hit = new T.Raycaster(
      new T.Vector3(x, elevation(x, 343) + 4, 343),
      new T.Vector3(0, -1, 0),
    ).intersectObject(model, true)[0];
    if (!hit) continue;
    seat.position.copy(hit.point);
    seat.rotation.y = (-side * Math.PI) / 2;
    scene.add(seat);
  }
  renderer.shadowMap.needsUpdate = true;
  const v = (x, y, h = 0) =>
    new T.Vector3((x - 500) / 2, h + elevation((x - 500) / 2, (y - 800) / 2), (y - 800) / 2);
  const views = [
    ["全景", new T.Vector3(-210, 0, -365), new T.Vector3(0, 2460, 1390)],
    ["南门", v(400, 1410, 8), new T.Vector3(16, 52, 118)],
    ["德旺图书馆", v(366, 978, 21), new T.Vector3(-80, 110, 155)],
    ["湖岸", v(580, 565), new T.Vector3(115, 135, 92)],
    ["航空航天学院", v(270, 305, 10), new T.Vector3(8, 78, 142)],

    ["学生广场", v(802, 450), new T.Vector3(35, 90, 115)],
    ["金泉楼", v(1146, 647, 12), new T.Vector3(72, 125, 150)],
    ["和木楼", v(1500, 680, 12), new T.Vector3(-70, 135, 180)],
    ["希平楼", v(1525, 959, 12), new T.Vector3(70, 124, 152)],
    ["运动场", v(1824, 220), new T.Vector3(-35, 254, 167)],
    ["南存钿楼", v(1750, 1199, 15), new T.Vector3(-35, 115, 187)],
    ["东门", v(1930, 484, 8), new T.Vector3(110, 62, 25)],
  ];
  views.push(["南门台阶", v(366, 1165, 2), new T.Vector3(12, 18, 58)]);
  for (const [name, x, z] of districts)
    views.push([
      name,
      new T.Vector3(x, 10 + elevation(x, z), z),
      name === "西南山地" ? new T.Vector3(268, 83, 136) : new T.Vector3(60, 235, 230),
    ]);
  const tour = document.querySelector<HTMLButtonElement>("#tour")!;
  const exitTour = document.querySelector<HTMLButtonElement>("#exitTour")!;
  const savedPosition = new T.Vector3();
  const savedTarget = new T.Vector3();
  let savedPlace: Element | null = null;
  const tourLabel = tour.textContent;
  const clock = new TourClock();
  let tourState: "idle" | "running" | "paused" = "idle";
  const nav = document.querySelector("nav");
  scene.add(sun.target);
  const lightOffset = sun.position.clone();
  const overviewCenter = new T.Vector3(-210, 0, -380);
  const frames = new SceneFrames(draw);
  contours.onclick = () => {
    const enabled = contours.getAttribute("aria-pressed") !== "true";
    contours.setAttribute("aria-pressed", String(enabled));
    document.querySelector<HTMLElement>("#reliefKey")!.hidden = !enabled;
    frames.request();
  };
  function draw() {
    const near = document.body.classList.contains("playing");
    if (document.body.dataset.ready && (near || camera.position.distanceTo(controls.target) < 420))
      textures.detail(frames.request);
    const radius = near ? 105 : 1500;
    const center = near ? camera.position : overviewCenter;
    if (
      !compact &&
      (sun.shadow.camera.right !== radius || sun.target.position.distanceTo(center) > 38)
    ) {
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(lightOffset, near ? 1 : 3);
      Object.assign(sun.shadow.camera, {
        left: -radius,
        right: radius,
        top: radius,
        bottom: -radius,
        far: near ? 1200 : 4600,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = near ? -0.00006 : -0.00055;
      sun.shadow.normalBias = near ? 0.07 : 0.6;
      renderer.shadowMap.needsUpdate = true;
    }
    displayContours(contours.getAttribute("aria-pressed") === "true" && !near);
    camera.near = nearPlane(camera.position.y - elevation(camera.position.x, camera.position.z));
    camera.far = Math.max(farPlane, camera.position.length() + 2700);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  let player: ReturnType<typeof import("./play").setupPlay> | undefined;
  let action = 0;
  const start = document.querySelector<HTMLButtonElement>("#start")!;
  const resume = document.querySelector<HTMLButtonElement>("#resume")!;
  resume.onclick = () => play((game) => game.resume());
  async function loadPlayer() {
    const { setupPlay } = await import("./play");
    return (player ??= setupPlay(
      model,
      camera,
      controls,
      renderer.domElement,
      frames,
      stop,
      focus,
      status,
    ));
  }
  async function play(enter: (p: NonNullable<typeof player>) => void) {
    const token = ++action;
    try {
      const game = await loadPlayer();
      if (token === action) enter(game);
    } catch (error) {
      status.textContent = "漫游加载失败，请重试";
      console.error(error);
    }
  }
  start.onclick = () => play((game) => game.start());
  // Validate the saved location against this terrain before offering resume.
  try {
    if (localStorage.getItem("xmu-xiangan:route:v1")) await loadPlayer();
  } catch {
    resume.hidden = true;
  }
  function stop() {
    tourState = "idle";
    clock.reset();
    exitTour.hidden = true;
    tour.textContent = tourLabel;
    action++;
    player?.();
    frames.cancel();
    controls.enabled = true;
    status.textContent = matchMedia("(pointer: coarse)").matches
      ? "拖动旋转 · 双指缩放"
      : "拖动旋转 · 滚轮或双指缩放";
  }
  let autoOverview = false;
  let savedOverview = false;
  // A tap starts an orbit gesture without moving the camera.
  let interacting = false;
  controls.addEventListener("start", () => {
    interacting = true;
  });
  controls.addEventListener("end", () => {
    interacting = false;
  });
  function focus(i) {
    sitePicker.value = "";
    visit.disabled = true;
    autoOverview = i === 0;
    stop();
    const [, target, offset] = views[i];
    controls.target.copy(target);
    if (autoOverview) fitOverview();
    else camera.position.copy(offset).add(target);
    controls.update();
    [...nav.children].forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    frames.draw();
  }
  views.forEach(([name], i) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => focus(i);
    nav.append(button);
  });
  const sitePicker = document.querySelector<HTMLSelectElement>("#site")!;
  const visit = document.querySelector<HTMLButtonElement>("#visit")!;
  const sorted = [...sites].sort(
    (a, b) => a.name.localeCompare(b.name, "zh-CN", { numeric: true }) || a.z - b.z,
  );
  sorted.forEach((site, i) => {
    const label =
      (site.id === 383144 ? "爱秋体育馆（综合体育馆）" : site.name) +
      (sorted[i - 1]?.id === site.id ? "（南）" : sorted[i + 1]?.id === site.id ? "（北）" : "");
    sitePicker.add(new Option(label, String(i)));
  });
  sitePicker.onchange = () => {
    if (!sitePicker.value) {
      focus(0);
      return;
    }
    const t = sorted[Number(sitePicker.value)];
    stop();
    autoOverview = false;
    for (const button of nav.children) button.setAttribute("aria-pressed", "false");
    const ground = elevation(t.x, t.z);
    controls.target.set(t.x, 12 + ground, t.z);
    const span = Math.max(75, t.w, t.d) * Math.max(1, 0.78 / camera.aspect);
    camera.position.set(t.x + span * 0.35, ground + span * 0.86, t.z + span * 1.42);
    controls.update();
    status.textContent =
      sitePicker.selectedOptions[0].textContent + " · 地面海拔约 " + Math.round(ground) + " 米";
    visit.disabled = false;
    visit.onclick = () => play((game) => game.visit(t.x, t.z));
    frames.draw();
  };
  const updateView = createTourView(v);
  function restoreView() {
    if (tourState === "idle") return;
    stop();
    autoOverview = savedOverview;
    camera.position.copy(savedPosition);
    if (autoOverview) fitOverview();
    controls.target.copy(savedTarget);
    savedPlace?.setAttribute("aria-pressed", "true");
    controls.update();
    frames.draw();
    tour.focus({ preventScroll: true });
  }
  exitTour.onclick = restoreView;
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.repeat) restoreView();
  });
  tour.onclick = () => {
    if (tourState === "running") {
      frames.cancel();
      tourState = "paused";
      tour.textContent = "▷ 继续漫游";
      status.textContent = "已暂停 · " + Math.round(clock.progress * 100) + "%";
      return;
    }
    if (tourState === "idle") {
      stop();
      savedOverview = autoOverview;
      autoOverview = false;
      savedPosition.copy(camera.position);
      savedTarget.copy(controls.target);
      savedPlace = nav.querySelector('[aria-pressed="true"]');
      exitTour.hidden = false;
    }
    tourState = "running";
    tour.textContent = "Ⅱ 暂停漫游";
    controls.enabled = false;
    for (const b of nav.children) b.setAttribute("aria-pressed", "false");
    const now = performance.now();
    clock.resume(now);
    let percent = -1;
    function tick(now) {
      const t = clock.advance(now);
      updateView(t, camera.position, controls.target);
      camera.lookAt(controls.target);
      frames.draw();
      if (percent !== Math.round(100 * t)) {
        percent = Math.round(100 * t);
        status.textContent = "路线预览 " + percent + "% · 再次点击暂停";
      }
      if (t < 1) frames.animate(tick, 30);
      else stop();
    }
    tick(now);
  };
  function pauseTour() {
    if (tourState === "running") tour.click();
  }
  window.addEventListener("pagehide", pauseTour);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseTour();
  });
  function fitOverview() {
    const [, target, offset] = views[0];
    camera.position.copy(offset).multiplyScalar(overviewScale(camera.aspect)).add(target);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    if (autoOverview && controls.enabled) {
      fitOverview();
      controls.update();
    }
    frames.request();
  }
  window.addEventListener("resize", resize);
  controls.addEventListener("change", () => {
    if (interacting) autoOverview = false;
    frames.request();
  });
  resize();
  focus(0);
  for (const button of document.querySelectorAll<HTMLButtonElement>("#start, #tour"))
    button.disabled = false;
  if (location.hostname === "127.0.0.1" && location.search.includes("audit=1")) {
    const { capture } = await import("./capture");
    await textures.detail(frames.draw);
    Object.assign(window, { captureGrid: capture(renderer, scene, sky) });
  }
  document.body.dataset.ready = "true";
  performance.mark("campus-ready");
  requestAnimationFrame(() => requestAnimationFrame(textures.prefetch));
}
init().catch((error) => {
  status.textContent = "加载失败，请检查 WebGL 2 和模型文件";
  console.error(error);
});
