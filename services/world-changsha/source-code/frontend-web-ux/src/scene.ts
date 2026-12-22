import { cockpit } from "@libraries/city-runtime/cockpit";
import { vicinity } from "./vicinity";
import { arrivalRadius, districts, districtFile } from "./district-data";
import { districtStream, type DistrictTasks } from "./district-stream";
import * as T from "three";
import { places, worldBounds, poseOf, type Pose, type Place } from "./geography";
import { move, look, grade, walkable, addObstacle } from "./walking";
import { controls } from "@libraries/city-runtime/controls";
import { renderCadence } from "@libraries/city-runtime/frames";
import { daylight } from "./light";
import { ripples } from "./water";
import { baseMeshes } from "./terrain";
import { hangSigns, type Fixtures } from "./workshop";
import { foliage } from "./foliage";
import { canPrefetch, resources } from "@libraries/city-runtime/resources";
import files from "virtual:changsha-models";
import { skyline, mountain } from "./skyline";
import { town } from "./town";
import { groves } from "./grove";
import { Batch } from "./mesh";
import { setReserve } from "./planting";
import { riverside, onBridge, inMarket, inPark } from "./views";

interface Callbacks {
  active(): boolean;
  notice(message: string): void;
  menu(): void;
  aerial(): void;
  locationLabel(): void;
}
export async function play(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  p: Pose,
  ui: Callbacks,
) {
  const mobile = matchMedia("(pointer:coarse)").matches || innerWidth < 720;
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.071, 5600);
  const clock = { value: 0 };
  const light = daylight(scene, renderer, mobile),
    leaf = foliage(clock);
  const reflect = ripples(renderer, scene, camera, light.noise, mobile);
  const input = controls(canvas, p, ui, { move, look, maxRadius: 227 }),
    { view } = input;
  const shouldDraw = renderCadence(p, view);
  const needle = document.querySelector<HTMLElement>("#compass svg")!;
  let dirty = true;
  const { landMesh, waterSurface } = baseMeshes(light.material);
  const city = town(
    light.material,
    () => {
      dirty = true;
    },
    (count) => {
      canvas.dataset.buildings = String(count);
      dirty = true;
    },
  );
  const woods = groves(light.material, leaf, mobile);
  scene.add(landMesh, waterSurface, city.group, woods.root, skyline(light.material), mountain());
  const decorated = new Set<T.Group>();
  let carver: Awaited<ReturnType<typeof import("./collection").carver>> | undefined;
  function add(group: T.Group) {
    hangSigns(group);
    decorated.add(group);
    if (carver) carver(group);
    scene.add(group);
    dirty = true;
  }
  let stalls: typeof import("./markets").markets | undefined,
    market: T.Group | undefined,
    marketCell = "",
    buildPark: typeof import("./island").island | undefined,
    park: T.Group | undefined;
  async function loadMarket() {
    stalls = (await import("./markets")).markets;
  }
  // A stalled or offline visit can reach the edge of previously surveyed
  // ground. Keep the last safe position until the actual walls are known.
  // Deck traversal is independent of obstacles on the ground below.
  let nextBoundaryNotice = 0;
  addObstacle((x, z) => {
    if (!city.missingWalls(x, z) && (buildPark || x <= -950 || x >= -198)) return false;
    const now = performance.now();
    if (now >= nextBoundaryNotice) {
      ui.notice(navigator.onLine ? "正在载入前方街区" : "当前离线，联网后可进入前方街区");
      nextBoundaryNotice = now + 4000;
    }
    return true;
  });
  async function loadPark(signal?: AbortSignal) {
    const [{ islandBlocked, reserveIsland }, { island }] = await Promise.all([
      import("./island-plan"),
      import("./island"),
    ]);
    signal?.throwIfAborted();
    if (buildPark) return;
    buildPark = island;
    setReserve(reserveIsland);
    addObstacle(islandBlocked);
  }
  function square() {
    if (market) market.visible = inMarket(p);
    if (!stalls || !inMarket(p)) return;
    const next = [Math.round(p.x / 75), Math.round(p.z / 75), city.version()].join("/");
    if (next === marketCell) return;
    marketCell = next;
    if (market) {
      scene.remove(market);
      decorated.delete(market);
      market.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        else if (o instanceof T.Mesh) o.geometry.dispose();
      });
    }
    market = stalls(p).build("天心老街", light.material);
    add(market);
  }
  let river: T.Group | undefined,
    pavilion: T.Group | undefined,
    sideHall: T.Group | undefined,
    bridge: T.Mesh | undefined;
  async function loadRiver(signal?: AbortSignal) {
    const [main, outside, hall] = await Promise.all([
      import("./jiangge"),
      import("./park"),
      import("./south-hall"),
    ]);
    signal?.throwIfAborted();
    if (pavilion) return;
    const work = main.tower();
    pavilion = work.build("杜甫江阁", light.material);
    river = outside.park(light.material, leaf);
    city.onHall((row) => {
      sideHall = hall.southHall(row).build("江阁南厢", light.material);
      add(sideHall);
    });
    add(pavilion);
    add(river);
  }
  async function loadBridge(signal?: AbortSignal) {
    const { buildBridge } = await import("./bridge");
    signal?.throwIfAborted();
    if (bridge) return;
    const b = new Batch();
    buildBridge(b);
    bridge = b.finish("橘子洲大桥", light.material);
    scene.add(bridge);
    dirty = true;
  }
  function demand(q: Pose, signal?: AbortSignal) {
    const tasks: DistrictTasks = new Map();
    if (riverside(q) && !pavilion) tasks.set("river", () => loadRiver(signal));
    if (onBridge(q) && !bridge) tasks.set("bridge", () => loadBridge(signal));
    if (inMarket(q) && !stalls) tasks.set("market", loadMarket);
    if (inPark(q) && !buildPark) tasks.set("park", () => loadPark(signal));
    for (const i of city.needed(q, arrivalRadius))
      tasks.set(i, () => city.request(i, false, undefined, signal));
    return tasks;
  }
  function focus() {
    if (pavilion && river) pavilion.visible = river.visible = Math.hypot(p.x, p.z) < 420;
    if (sideHall) sideHall.visible = Math.hypot(p.x, p.z - 93) < 420;
    if (bridge) bridge.visible = p.z < -533;
    // A cancelled visit may finish loading on the opposite bank. Keep the
    // collision plan, but build the park only when the walker actually arrives.
    const showPark = inPark(p);
    if (showPark && buildPark && !park) {
      park = buildPark(light.material, leaf);
      add(park);
      woods.focus(p, true);
    } else if (park && park.visible !== showPark) {
      park.visible = showPark;
      dirty = true;
    }
    square();
    if (woods.focus(p)) dirty = true;
    if (city.faces.focus(p)) {
      dirty = true;
      light.ground.update(p, city.faces.shade, true);
    }
  }
  const prefetchRadius = 222;
  function updatePrefetchArea() {
    city.nearbyModels(
      p,
      files,
      districts(p, prefetchRadius).map(districtFile),
      !document.hidden && navigator.onLine !== false,
    );
  }
  async function arrive(q: Pose, signal?: AbortSignal) {
    await Promise.all(Array.from(demand(q, signal).values(), (load) => load()));
    signal?.throwIfAborted();
    if (!walkable(q.x, q.z, q.under)) return false;
    if (!q.under) delete p.under;
    Object.assign(p, poseOf(q));
    updatePrefetchArea();
    focus();
    return true;
  }
  if (!(await arrive(p))) {
    if (!(await arrive(places[0]!))) throw Error("入口暂时无法到达");
    ui.notice("已回到杜甫江阁入口");
  }
  const hud = cockpit({
    canvas,
    scene,
    camera,
    light,
    p,
    places,
    view,
    ui,
    key: "world-changsha:visited:v1:",
    vicinity: vicinity,
    route: { bounds: worldBounds, move, look, walkable, grade, ready: () => demand(p).size === 0 },
    reset: input.reset,
    invalidate: () => {
      dirty = true;
    },
  });
  function resize() {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        mobile ? 1.44 : 1.64,
        Math.sqrt(((mobile ? 1.15 : 3.2) * 1e6) / (w * h)),
      ),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 74 : 62;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  resize();
  addEventListener("resize", resize);
  let stamp = -1e6,
    lastFrame = 0,
    nextCheck = 0,
    nextTrim = 0,
    decorating = false,
    retries = 0;
  function draw(now: number) {
    const y = grade(p.x, p.z, p.under) + 1.605;
    if (view.aerial) {
      const r = view.radius * Math.cos(view.tilt);
      camera.position.set(
        p.x + Math.sin(view.yaw) * r,
        y + view.radius * Math.sin(view.tilt),
        p.z + Math.cos(view.yaw) * r,
      );
      camera.lookAt(p.x, y - 0.57, p.z);
    } else {
      camera.position.set(p.x, y, p.z);
      camera.rotation.set(p.pitch, -p.yaw, 0, "YXZ");
    }
    clock.value = now * 0.001;
    hud.draw(clock.value);
    needle.style.transform =
      "rotate(" + ((view.aerial ? view.yaw : -p.yaw) * 180) / Math.PI + "deg)";
    light.ground.update(p, city.faces.shade);
    light.update(camera.position, dirty);
    reflect(waterSurface, clock.value, dirty);
    renderer.render(scene, camera);
    if (now - stamp > 91 || dirty) {
      stamp = now;
      canvas.dataset.pose = JSON.stringify({ ...p, height: y - 1.605 });
      canvas.dataset.frame = renderer.info.render.calls + "/" + renderer.info.render.triangles;
      ui.locationLabel();
    }
    dirty = false;
  }
  // Decoration can arrive later than the walking surface. A failure should
  // leave the stairs and the whole route usable while the connection recovers.
  function details() {
    if (carver || decorating || performance.now() < nextTrim) return;
    // Only richly detailed gateways and the riverside carry carved parts.
    // A shop-only street or a bridge arrival has no use for the GLB decoder.
    if (
      ![...decorated].some(
        (group) =>
          group.visible && (group.userData.fixtures as Fixtures | undefined)?.mounts.length,
      )
    )
      return;
    decorating = true;
    // Request the visible carvings and their decoder in parallel. The
    // loader reuses the same verified buffer from the resource queue.
    Promise.all([import("./collection"), resources.read(files.pavilion)])
      .then(([m]) => m.carver())
      .then((dress) => {
        carver = dress;
        decorated.forEach(dress);
        canvas.dataset.craft = "ready";
        dirty = true;
      })
      .catch(() => {
        canvas.dataset.craft = "retry";
        nextTrim = performance.now() + Math.min(3e4, 1250 * 2 ** retries++);
      })
      .finally(() => (decorating = false));
  }
  const queued = new Set<number>();
  const backgroundRetry = new Map<number, number>();
  const foreground = districtStream((key) => {
    if (demand(p).has(key)) ui.notice("街区加载失败，稍后重试");
  });
  function stream(now: number) {
    updatePrefetchArea();
    if (document.hidden || !navigator.onLine) return;
    details();
    const waiting = foreground.walk(demand(p));
    const prefetch = !waiting && !decorating && canPrefetch();
    city.focus(prefetch);
    if (!prefetch) return;
    for (const i of city.needed(p, prefetchRadius)) {
      if (queued.has(i) || now < (backgroundRetry.get(i) ?? 0)) continue;
      queued.add(i);
      void city
        .request(i, true, p)
        .catch(() => {
          backgroundRetry.set(i, performance.now() + 5000);
        })
        .finally(() => queued.delete(i));
    }
  }
  window.addEventListener("online", () => {
    foreground.reconnect();
    backgroundRetry.clear();
    nextCheck = nextTrim = 0;
  });
  function animate(now: number) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.1, Math.max(0, (now - lastFrame) * 0.001));
    lastFrame = now;
    if (!ui.active() || document.hidden) return;
    input.tick(dt, hud.drive);
    if (!shouldDraw(now, dirty)) return;
    focus();
    draw(now);
    if (now > nextCheck) {
      stream(now);
      nextCheck = now + 452;
    }
  }
  draw(performance.now());
  canvas.dataset.ready = "true";
  performance.mark("changsha-playable");
  lastFrame = performance.now();
  nextCheck = lastFrame + 655;
  requestAnimationFrame((now) => {
    animate(now);
    requestAnimationFrame(() => {
      if (ui.active() && !document.hidden && navigator.onLine) details();
    });
  });
  async function visit(place: Place, signal?: AbortSignal) {
    if (!(await arrive(place, signal))) throw Error("无法到达" + place.name);
    dirty = true;
    nextCheck = 0;
    hud.arrive();
    hud.reset();
  }
  function toggle() {
    hud.reset();
    view.aerial = !view.aerial;
    view.yaw = -p.yaw;
    view.tilt = 0.726;
    view.radius = riverside(p) ? 73 : 113;
    if (p.x < -190 && onBridge(p)) {
      view.tilt = 0.384;
      view.yaw = 0.636;
      view.radius = 179;
    }
    dirty = true;
  }
  return { reset: hud.reset, canSave: hud.canSave, toggle, aerial: () => view.aerial, visit };
}
