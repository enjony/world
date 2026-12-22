import * as T from "three";
import { skyInput } from "./sky-input";
import "./sky-view.css";

type Place = {
  id: string;
  name: string;
  x: number;
  z: number;
  description: string;
  district: string;
};
type View = { x: number; z: number; angle: number; distance: number; tilt: number };
type Mode = "whitebox" | "sandbox";
type Model = { root: T.Group; vegetation?: T.Object3D };
type Survey = {
  places: Place[];
  focus(place: Place): Omit<View, "tilt">;
  overview(portrait: boolean): View;
  whitebox(): Promise<Model>;
  sandbox(): Promise<Model>;
  limits: [number, number];
  region: string;
  title: string;
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const byId = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as T;
const modeFromUrl = (): Mode =>
  new URLSearchParams(location.search).get("mode") === "sandbox" ? "sandbox" : "whitebox";

export function skyView(city: Survey) {
  const canvas = document.querySelector("canvas")!;
  const main = document.querySelector("main")!;
  const labels = document.createElement("div");
  labels.id = "labels";
  main.append(labels);
  main.insertAdjacentHTML(
    "beforeend",
    `
    <div class="tools">
      <div class="views" role="group" aria-label="镜头">
        <button id="whole">全景鸟瞰</button><button id="top">垂直俯视</button>
        <button id="home"></button>
      </div>
      <div id="stops" role="group" aria-label="城市地标"></div>
    </div>
    <div class="layers">
      <button id="north" aria-label="正北朝上" title="正北朝上"><span>Ｎ<i></i></span></button>
      <button id="plants" aria-pressed="true" hidden>
        <svg viewBox="0 0 24 24"><path d="M12 2 6 11h3l-5 7h16l-5-7h3zM12 18v4"/></svg>植被
      </button>
      <button id="pins" aria-pressed="true">
        <svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>标注
      </button>
    </div>
    <aside>
      <div><strong id="name"></strong><p id="info"></p></div>
      <a id="walk" href="/" aria-label="进入漫游">进入漫游 <span aria-hidden="true">↗</span></a>
    </aside>
    <div class="zoom"><button id="closer">+</button><button id="farther">−</button></div>
  `,
  );
  const {
    places,
    limits: [min, max],
  } = city;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 14000);
  const sun = new T.DirectionalLight(0xfff3df, 2.48);
  sun.position.set(24, 31, 14);
  const sky = new T.HemisphereLight(0xf5f9ff, 0xb7ad9b, 1.46);
  scene.add(sun, sun.target, sky);
  // The model is stationary. Reuse the depth texture while orbiting and
  // reframe it only for a change of scale, district, geometry or vegetation.
  const anchor = new T.Vector3();
  let shadowRadius = 0;
  sun.castShadow = true;
  const mapSize = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
  sun.shadow.mapSize.setScalar(mapSize);
  function shade(w: number, h: number) {
    if (!mounted || !renderer) return;
    const radius = Math.max(60, Math.min(3400, 2 ** Math.ceil(Math.log2(Math.max(w, h) * 0.8))));
    if (radius === shadowRadius && Math.hypot(view.x - anchor.x, view.z - anchor.z) < radius * 0.35)
      return;
    shadowRadius = radius;
    anchor.set(view.x, 0, view.z);
    sun.target.position.copy(anchor);
    sun.position.copy(anchor).addScaledVector(new T.Vector3(0.64, 1, 0.45), radius + 500);
    Object.assign(sun.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 1,
      far: radius * 3 + 1200,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0001;
    sun.shadow.normalBias = 0.045 + (radius / mapSize) * 0.9;
    renderer.shadowMap.needsUpdate = true;
  }
  const status = byId("survey"),
    retry = byId("retry");
  const home = byId("home"),
    whole = byId("whole"),
    top = byId("top");
  const plants = byId("plants"),
    pins = byId("pins");
  const plus = byId("closer"),
    minus = byId("farther");
  const list = byId("stops");
  const modes = ["sandbox", "whitebox"] as const;
  let renderer: T.WebGLRenderer | undefined;
  let mode = modeFromUrl(),
    current: Place | undefined;
  const models = new Map<Mode, Promise<Model>>();
  let mounted: Model | undefined;
  let request = 0,
    frame = 0;
  let overview = true;
  const full = () => city.overview(canvas.clientWidth < canvas.clientHeight);
  let view = full();
  const point = new T.Vector3();
  function width() {
    return view.distance * Math.max(1, (0.84 * canvas.clientWidth) / canvas.clientHeight);
  }
  const buttons = places.map((place) => {
    const button = document.createElement("button");
    button.textContent = place.name;
    button.onclick = () => choose(place);
    list.append(button);
    const marker = document.createElement("button");
    marker.textContent = place.name;
    marker.className = "marker";
    marker.setAttribute("aria-label", "定位至" + place.name);
    marker.onclick = () => choose(place);
    labels.append(marker);
    return { button, marker, place };
  });
  // Keep the current pin, then fit other pins in screen space without collisions.
  function placePins(w: number, h: number) {
    if (labels.hidden) return;
    const boxes: number[][] = [];
    const order = [...buttons].sort(
      (a, b) => Number(b.place === current) - Number(a.place === current),
    );
    for (const { place, marker } of order) {
      point.set(place.x, 1, place.z).project(camera);
      const x = Math.round(((point.x + 1) * w) / 2);
      const y = Math.round(((1 - point.y) * h) / 2);
      const half = 14 + place.name.length * 7;
      marker.hidden =
        x < half + 5 ||
        x > w - half - 6 ||
        y < 55 ||
        y > h - 9 ||
        boxes.some(([a, b, c]) => Math.abs(a! - x) < c! + half + 6 && Math.abs(b! - y) < 52);
      if (marker.hidden) continue;
      marker.style.transform = "translate(-50%,-100%) translate(" + x + "px," + y + "px)";
      marker.classList.toggle("selected", current === place);
      boxes.push([x, y, half]);
    }
  }
  function draw() {
    frame = 0;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const span = width();
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = (span * h) / (2 * w);
    camera.bottom = -camera.top;
    const { x, z, angle, tilt, distance } = view;
    const radius = 6500 * Math.cos(tilt);
    camera.position.set(
      x + radius * Math.sin(angle),
      6500 * Math.sin(tilt),
      z + radius * Math.cos(angle),
    );
    camera.lookAt(x, 0, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    canvas.dataset.viewWidth = String(span);
    canvas.dataset.camera = JSON.stringify(view);
    plus.disabled = distance <= min;
    minus.disabled = distance >= max;
    whole.setAttribute("aria-pressed", String(overview));
    top.setAttribute("aria-pressed", String(tilt > 1.57));
    byId("north").firstElementChild!.setAttribute("style", "transform:rotate(" + angle + "rad)");
    const scale = byId("scale");
    const target = (span / w) * Math.min(w * 0.26, 116);
    const unit = 10 ** Math.floor(Math.log10(target));
    const metres = unit * (target >= 5 * unit ? 5 : target >= 2 * unit ? 2 : 1);
    scale.textContent = metres >= 1000 ? metres / 1000 + " km" : +metres.toFixed(1) + " m";
    scale.style.width = (metres * w) / span + "px";
    if (!mounted || !renderer) return;
    if (mounted.vegetation) mounted.vegetation.visible = plants.ariaPressed === "true";
    shade(span, (span * h) / w);
    renderer.render(scene, camera);
    placePins(w, h);
  }
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (overview) view = full();
    renderer?.setPixelRatio(Math.min(devicePixelRatio, 1.8, Math.sqrt(3100000 / (w * h))));
    renderer?.setSize(w, h, false);
    invalidate();
  }
  function link(place?: Place) {
    const query = new URLSearchParams();
    if (place) query.set("place", place.id);
    if (new URLSearchParams(location.search).get("prefetch") === "0") query.set("prefetch", "0");
    return query.size ? "/?" + query : "/";
  }
  function describe() {
    byId("name").textContent = current?.name ?? city.region;
    byId("info").textContent = current?.description ?? places.length + " 处地标 · 点选标注查看详情";
    byId<HTMLAnchorElement>("walk").href = link(current);
    byId<HTMLAnchorElement>("back").href = link();
    for (const { button, place } of buttons)
      button.setAttribute("aria-pressed", String(current === place));
    const active = buttons.find((item) => item.place === current)?.button;
    if (active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }
  function storeView() {
    history.replaceState({ view, overview }, "", location.href);
  }
  function choose(place?: Place) {
    current = place;
    overview = !place;
    view = place ? { ...city.focus(place), tilt: 0.73 } : full();
    const url = new URL(location.href);
    if (place) url.searchParams.set("place", place.id);
    else url.searchParams.delete("place");
    url.searchParams.delete("view");
    history.replaceState({ view, overview }, "", url);
    describe();
    invalidate();
  }
  function adjust() {
    overview = false;
    const center = full();
    view.x = clamp(view.x, center.x - 1350, center.x + 1350);
    view.z = clamp(view.z, center.z - 1350, center.z + 1350);
    invalidate();
  }
  function pan(dx: number, dy: number) {
    const metres = width() / canvas.clientWidth;
    const c = Math.cos(view.angle),
      s = Math.sin(view.angle);
    const depth = dy / Math.sin(view.tilt);
    view.x -= metres * (c * dx + s * depth);
    view.z -= metres * (-s * dx + c * depth);
    adjust();
  }
  function zoom(factor: number, anchor?: [number, number]) {
    const previous = view.distance;
    view.distance = clamp(previous * factor, min, max);
    if (anchor) {
      const n = 1 - previous / view.distance;
      pan(n * (anchor[0] - canvas.clientWidth / 2), n * (anchor[1] - canvas.clientHeight / 2));
    } else adjust();
  }
  function pick(x: number, y: number) {
    let best: Place | undefined,
      distance = Math.max(30, Math.min(110, (45 * canvas.clientWidth) / width()));
    for (const p of places) {
      point.set(p.x, 0, p.z).project(camera);
      const d = Math.hypot(
        x - ((point.x + 1) * canvas.clientWidth) / 2,
        y - ((1 - point.y) * canvas.clientHeight) / 2,
      );
      if (d < distance) {
        best = p;
        distance = d;
      }
    }
    if (best) choose(best);
  }
  skyInput(canvas, {
    orbit(dx, dy) {
      view.angle += dx;
      view.tilt = clamp(view.tilt + dy, 0.18, Math.PI / 2 - 0.0001);
      adjust();
    },
    pan,
    zoom,
    pick,
  });
  home.textContent = places[0]!.name;
  home.setAttribute("aria-label", "聚焦" + home.textContent);
  home.onclick = () => choose(places[0]);
  whole.onclick = () => choose();
  top.onclick = () => {
    view.tilt = Math.PI / 2 - 0.0001;
    adjust();
  };
  byId("north").onclick = () => {
    view.angle = 0;
    adjust();
  };
  plus.onclick = () => zoom(1 / 1.4);
  minus.onclick = () => zoom(1.4);
  pins.onclick = () => {
    labels.hidden = !labels.hidden;
    pins.setAttribute("aria-pressed", String(!labels.hidden));
    invalidate();
  };
  plants.onclick = () => {
    plants.setAttribute("aria-pressed", String(plants.ariaPressed !== "true"));
    shadowRadius = 0;
    invalidate();
  };
  async function load(next: Mode) {
    const ticket = ++request;
    mode = next;
    for (const id of modes) byId(id).setAttribute("aria-pressed", String(id === mode));
    const name = byId(mode).textContent!;
    document.title = city.title + " · " + name;
    plus.setAttribute("aria-label", mode === "whitebox" ? "放大白模" : "放大沙盘");
    minus.setAttribute("aria-label", mode === "whitebox" ? "缩小白模" : "缩小沙盘");
    retry.hidden = true;
    status.hidden = false;
    status.firstElementChild!.textContent = "正在载入" + name + "…";
    canvas.dataset.ready = "false";
    plants.hidden = true;
    try {
      if (!renderer) {
        renderer = new T.WebGLRenderer({ canvas, antialias: true });
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.type = T.PCFShadowMap;
        resize();
      }
      if (!models.has(next))
        models.set(
          next,
          city[next]().catch((error) => {
            models.delete(next);
            throw error;
          }),
        );
      const model = await models.get(next)!;
      if (ticket !== request) return;
      if (mounted) scene.remove(mounted.root);
      scene.add(model.root);
      mounted = model;
      shadowRadius = 0;
      scene.background = new T.Color(next === "sandbox" ? 0xbcd4d5 : 0xd7e1de);
      plants.hidden = !model.vegetation;
      if (frame) cancelAnimationFrame(frame);
      draw();
      canvas.dataset.mode = next;
      canvas.dataset.ready = "true";
      status.hidden = true;
    } catch {
      if (ticket !== request) return;
      status.firstElementChild!.textContent = renderer
        ? name + "加载失败"
        : "无法启动 3D 视图，请启用 WebGL 2";
      retry.hidden = false;
    }
  }
  for (const next of modes)
    byId(next).onclick = () => {
      if (
        next === mode &&
        canvas.dataset.ready === "true" &&
        new URLSearchParams(location.search).get("mode") === next
      )
        return;
      storeView();
      const url = new URL(location.href);
      url.pathname = "/sky-view";
      url.searchParams.set("mode", next);
      history.pushState({ view, overview }, "", url);
      void load(next);
    };
  retry.onclick = () => void load(mode);
  function restore() {
    const id = new URLSearchParams(location.search).get("place");
    current = places.find((p) => p.id === id || p.name === id);
    overview = history.state?.overview ?? !current;
    view = history.state?.view ?? (current ? { ...city.focus(current), tilt: 0.73 } : full());
    describe();
    void load(modeFromUrl());
  }
  addEventListener("resize", resize);
  addEventListener("popstate", restore);
  addEventListener("pagehide", storeView);
  canvas.addEventListener("webglcontextrestored", invalidate);
  restore();
}
