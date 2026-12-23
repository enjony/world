import * as T from "three";
import { cockpit } from "@libraries/city-runtime/cockpit";
import { controls } from "@libraries/city-runtime/controls";
import { cityFrames, viewChanged } from "@libraries/city-runtime/frames";
import { arrive, type Arrival } from "./arrival";
import { localName, places, poseOf, worldBounds, type Place, type Pose } from "./geography";
import { daylight } from "./light";
import { grade, walkable, look } from "./walking";
import { vicinity } from "./vicinity";
import { navigationStops, inTown, cityBounds } from "./region/stops";
import { advance } from "./region/navigation";

interface Callbacks {
  active(): boolean;
  notice(message: string): void;
  menu(): void;
  aerial(): void;
  locationLabel(): void;
}
type Town = ReturnType<typeof import("./town").oldTown>;
type Landscape = ReturnType<typeof import("./region/walk").landscape>;

export async function play(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  p: Pose,
  landing: Arrival,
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
    camera = new T.PerspectiveCamera(62, 1, 0.069, 695);
  const clock = { value: 0 },
    light = daylight(scene, renderer, mobile);
  let town: Town | undefined,
    region: Landscape | undefined,
    dirty = true,
    old: boolean | undefined;
  const frames = cityFrames(animate);
  const invalidate = () => {
    dirty = true;
    frames.wake();
  };
  const local = (x: number, z: number) => inTown({ x, z });
  const floor = {
    grade(x: number, z: number, under?: boolean) {
      return local(x, z) ? grade(x, z) : (region?.grade(x, z, under) ?? 0);
    },
    walkable(x: number, z: number, under?: boolean) {
      return local(x, z) ? !!town && walkable(x, z) : (region?.walkable(x, z, under) ?? false);
    },
  };
  const route = {
    ...floor,
    look,
    bounds: cityBounds,
    ready: () => (inTown(p) ? !!town?.ready() : !!region?.loaded(p.x, p.z)),
    airspace: (x: number, z: number) =>
      local(x, z) ? inTown(p) || !!town?.ready({ ...p, x, z }) : !!region?.district(x, z),
    cruise: () => !inTown(p),
    move(q: Pose, forward: number, side: number, distance: number) {
      advance(floor, q, forward, side, distance);
    },
  };
  const control = controls(canvas, p, ui, { look, move: route.move, maxRadius: 540 }, frames.wake);
  const { view } = control;
  const above = () => view.aerial || canvas.dataset.travel === "flight";
  const moved = viewChanged(p, view);
  const needle = document.querySelector<HTMLElement>("#compass svg")!;
  const chart = vicinity(() => town?.survey());
  const paint = chart.extra;
  chart.extra = (ctx, x, z) => {
    if (local(x, z)) paint(ctx, x, z);
    else region?.nearby(ctx, x, z);
  };
  function install(next: Arrival) {
    if (next.kind === "town") {
      town ??= next.town.oldTown({
        canvas,
        p,
        renderer,
        scene,
        camera,
        clock,
        light,
        mobile,
        above,
        ui,
        invalidate,
        retryAt: frames.retryAt,
      });
      town.addDistricts(next.districts);
    } else {
      region ??= next.region.landscape({
        scene,
        canvas,
        clock,
        stone: light.material,
        notice: ui.notice,
        invalidate,
        retryAt: frames.retryAt,
      });
      region.install(next.area);
    }
    invalidate();
  }
  function projection() {
    // Leave room above tall landmarks for the two rows of touch controls.
    // Interpolate on short phones so Safari's collapsing toolbar cannot
    // cause a sudden zoom. Retain the closer field of view along Pingjiang.
    const height = canvas.clientHeight || innerHeight;
    const cityFov = 96 - 12 * T.MathUtils.smoothstep(height, 568, 734);
    camera.fov = camera.aspect >= 1 ? 62 : old ? 74 : cityFov;
    camera.updateProjectionMatrix();
  }
  function switchView() {
    const historic = inTown(p);
    if (old === historic) return;
    old = historic;
    town?.show(historic);
    region?.show(!historic);
    chart.scale = historic ? 2.95 : 0.8;
    camera.near = historic ? 0.069 : 0.18;
    camera.far = historic ? 695 : 6100;
    projection();
    light.sky.scale.setScalar(historic ? 1 : 7);
    canvas.dataset.zone = historic ? "pingjiang" : "suzhou";
    invalidate();
  }
  let transition: AbortController | undefined,
    nextTry = 0;
  function approach(now: number) {
    if (transition || now < nextTry) return;
    const { x, z } = p;
    const pad = above() ? 138 : 34;
    const { minX, maxX, minZ, maxZ } = worldBounds;
    let pos: Pose;
    if (old) {
      // The southern towpath and western street do not share a survey cell.
      // Use the closest edge in all four directions, including flight.
      const edges: [number, number, number][] = [
        [maxZ - z, x, maxZ + 1],
        [z - minZ, x, minZ - 1],
        [x - minX, minX - 1, z],
        [maxX - x, maxX + 1, z],
      ];
      const [distance, u, v] = edges.sort((a, b) => a[0] - b[0])[0]!;
      if (distance > pad || region?.loaded(u, v)) return;
      pos = { ...p, x: u, z: v };
    } else {
      if (x < minX - pad || x > maxX + pad || z < minZ - pad || z > maxZ + pad) return;
      pos = { ...p, x: Math.min(maxX, Math.max(minX, x)), z: Math.min(maxZ, Math.max(minZ, z)) };
      if (town?.ready(pos)) return;
    }
    const controller = new AbortController();
    transition = controller;
    void arrive(pos, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        install(next);
        if (next.kind === "town") town?.show(inTown(p));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          nextTry = performance.now() + 5000;
          frames.retryAt(nextTry);
          ui.notice("相邻街区暂未载入，将自动重试");
        }
      })
      .finally(() => {
        if (transition === controller) transition = undefined;
      });
  }
  function resolve(destination: Pose, next: Arrival) {
    if (next.kind === "town")
      return walkable(destination.x, destination.z) ? destination : undefined;
    const ground = next.area.surface;
    if (ground.walkable(destination.x, destination.z, destination.under)) return destination;
    const point = ground.nearestLand(destination.x, destination.z);
    if (point) return { x: point[0], z: point[1], yaw: destination.yaw, pitch: destination.pitch };
  }
  install(landing);
  let first = resolve(p, landing);
  if (!first) {
    first = poseOf(places[0]!);
    install(await arrive(first));
    ui.notice("所选位置没有可步行的地面，已返回平江路");
  }
  if (first !== p) {
    delete p.under;
    Object.assign(p, first);
  }
  switchView();
  town?.show(!!old);
  if (old) town?.refresh();
  else region?.populate(p);
  const hud = cockpit({
    canvas,
    scene,
    camera,
    light,
    p,
    places: navigationStops,
    view,
    ui,
    key: "world-suzhou:visited:v1:",
    vicinity: chart,
    route,
    frames,
    reset: control.reset,
    invalidate,
  });
  function resize() {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        mobile ? 1.43 : 1.65,
        Math.sqrt(((mobile ? 1.15 : 3.3) * 1e6) / (w * h)),
      ),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    projection();
    invalidate();
  }
  resize();
  addEventListener("resize", resize);
  addEventListener("online", () => {
    nextTry = 0;
    frames.wake();
  });
  function draw(time: number, settled: boolean) {
    const y = floor.grade(p.x, p.z, p.under) + 1.61;
    if (view.aerial) {
      const r = view.radius * Math.cos(view.tilt);
      camera.position.set(
        p.x + Math.sin(view.yaw) * r,
        y + view.radius * Math.sin(view.tilt),
        p.z + Math.cos(view.yaw) * r,
      );
      camera.lookAt(p.x, y - 0.68, p.z);
    } else {
      camera.position.set(p.x, y, p.z);
      camera.rotation.set(p.pitch, -p.yaw, 0, "YXZ");
    }
    if (scene.fog instanceof T.FogExp2)
      scene.fog.density = old ? (above() ? 0.0072 : 0.0096) : 0.00152;
    clock.value = time;
    hud.draw(clock.value, settled);
    needle.style.transform =
      "rotate(" + ((view.aerial ? view.yaw : -p.yaw) * 180) / Math.PI + "deg)";
    if (old) town!.draw(view.aerial, dirty);
    else light.update(camera.position, dirty, y - 1.61);
    renderer.render(scene, camera);
    dirty = false;
  }
  let saveTime = -1,
    moving = false;
  function report() {
    const pose = JSON.stringify({ ...p, height: floor.grade(p.x, p.z, p.under) });
    const frame = renderer.info.render.calls + "/" + renderer.info.render.triangles;
    if (canvas.dataset.pose !== pose) canvas.dataset.pose = pose;
    if (canvas.dataset.frame !== frame) canvas.dataset.frame = frame;
    ui.locationLabel();
  }
  function animate(now: number, delta: number): boolean {
    const wasMoving = moving;
    const held = control.tick(delta, hud.drive);
    const ride = hud.moving();
    moving = held || ride;
    switchView();
    const current = performance.now();
    if (old) town!.update(current, !moving);
    else region!.update(p, current);
    approach(current);
    if (!moved() && !dirty && !ride && !(wasMoving && !moving)) return moving;
    const publish = !moving || dirty || now - saveTime > 92;
    draw(now * 0.001, !moving);
    if (publish) {
      saveTime = now;
      report();
    }
    return moving;
  }
  draw(performance.now() * 0.001, true);
  report();
  canvas.dataset.ready = "true";
  performance.mark("suzhou-playable");
  async function visit(place: Place, signal: AbortSignal) {
    const next = await arrive(place, signal);
    signal.throwIfAborted();
    transition?.abort();
    transition = undefined;
    if (next.kind === "town") install(next);
    const destination = resolve(poseOf(place), next);
    if (!destination) throw Error("请在陆地或桥面上选择位置");
    if (next.kind === "region") install(next);
    delete p.under;
    Object.assign(p, destination);
    hud.arrive();
    hud.reset();
    switchView();
    if (old) {
      town!.refresh();
      town!.stage(true);
    } else region!.populate(p);
    invalidate();
  }
  function toggle() {
    hud.reset();
    view.aerial = !view.aerial;
    view.yaw = -p.yaw;
    view.tilt = 0.73;
    view.radius = old ? 42 : 205;
    invalidate();
  }
  return {
    start: hud.start,
    reset: hud.reset,
    canSave: hud.canSave,
    regionalGround: (at: Pose) => !!region?.walkable(at.x, at.z, at.under),
    toggle,
    aerial: () => view.aerial,
    visit,
    label: () => (inTown(p) ? localName(p) : region!.label(p)),
  };
}
