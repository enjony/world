import { dockRequested, directView } from "./model-transfer";
import { dockCameraBlocked, dockOrigin, atDockShelter } from "./training-dock";
import { protagonist } from "./hero";
import { setLight, sunVector } from "./light-study";
import { streamFinishes } from "./daylight";
import { loadWaterTraining } from "./blender-buildings";
import { resolution, graphics } from "./quality";
import { contextOptions, detectTier, type Tier } from "../../shared/quality";
import { terrainHeight, tunnelZ, tunnelFloor, lakeLevel } from "./relief";
import { nearGate } from "./opening";
import { audio } from "./sound";
import { drifting } from "./details";
import { atmosphere } from "./atmosphere";
import { connectSaves, localSave } from "./persistence";
import * as T from "three";
import { Game } from "./game";
import { streamCampus, needsDistrict } from "./stream-campus";
import { actors, pedestrians } from "./actors";
import { controls } from "./hud";

let canvas: HTMLCanvasElement;
let status: HTMLElement;

function lighting(scene: T.Scene) {
  scene.background = new T.Color("#70c1f1");
  scene.fog = new T.FogExp2("#b0cfe4", 0.00142);
  const sun = new T.DirectionalLight(0xffebcd, 3.46);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -21,
    right: 21,
    top: 21,
    bottom: -21,
    near: 1,
    far: 115,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.00032;
  scene.add(new T.HemisphereLight(0xd7e7ff, 0xc2b3a9, 1.29), sun, sun.target);
  return sun;
}
type Chase = {
  air: number;
  wing: number;
  chute: number;
  reveal: number;
  roadPitch: number;
  location: number;
};
function follow(
  game: Game,
  camera: T.PerspectiveCamera,
  sun: T.DirectionalLight,
  chase: Chase,
  dt: number,
) {
  // Blend camera offsets rather than smoothing the world position. The camera
  // follows the actual pilot even during a fast dive or a map teleport.
  const damp = T.MathUtils.damp;
  chase.air = damp(chase.air, game.flying ? 1 : 0, 6, dt);
  chase.wing = damp(chase.wing, game.biking ? 1 : 0, 9, dt);
  // Pull out with the fabric. Ease in independently if a go-around cuts it short.
  chase.chute = Math.max(game.canopy, damp(chase.chute, game.canopy, 10, dt));
  const canopy = game.firstPerson ? 0 : chase.chute;
  const air = Math.max(canopy, chase.air);
  const lerp = T.MathUtils.lerp;
  // Keep the foreground and skyline in frame when looking up a tall façade.
  const wide = game.flying ? 0 : T.MathUtils.smoothstep(-game.pitch, 0.22, 0.52);
  const fov =
    (camera.aspect < 1 ? 66 : 61) +
    20 * wide +
    (game.flying ? 0 : 6 * T.MathUtils.smoothstep(-game.pitch, 0.51, 0.56));
  if (fov !== camera.fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  let { x, z } = game.subject;
  const fx = Math.sin(game.view),
    fz = -Math.cos(game.view);
  const under = game.underground;
  // Dampen the change in slope through crests instead of moving the
  // eye off the ground. A teleport starts on its own tangent immediately.
  const tangent = Math.atan(T.MathUtils.clamp(game.groundGrade(game.view), -0.42, 0.42));
  chase.roadPitch =
    chase.location !== game.relocations || under || game.flying || game.boating || game.onRoof
      ? tangent
      : damp(chase.roadPitch, tangent, 9, dt);
  chase.location = game.relocations;
  const pitch = game.pitch + (game.firstPerson && game.boating ? 0.15 : 0) - chase.roadPitch * 0.82;
  const seated = game.boating || game.biking;
  const eye = game.biking ? 1.39 : game.boating ? 1.45 : 1.62;
  const groundFocus = game.driving ? 1.6 : game.boating ? 1.42 : game.biking ? 1.3 : 1.56;
  const focus =
    game.height + (game.firstPerson ? eye : lerp(lerp(groundFocus, 1.32, air), 1.98, canopy));
  // Preserve the vertical orbit at steep angles where a walking camera's
  // tangent would put it hundreds of metres away.
  const orbit = game.flying && Math.abs(pitch) > 0.85 ? 1 : air;
  const horizontal = lerp(1, Math.cos(pitch), orbit);
  const vertical = lerp(Math.tan(pitch), Math.sin(pitch), orbit);
  const groundDistance = game.driving ? 7.3 : seated ? 4.27 : 3.06;
  const poweredDistance = lerp(4.75, 6.7, chase.wing);
  let dist = lerp(lerp(groundDistance, poweredDistance, air), 7.62, canopy);
  if (camera.aspect < 0.75) {
    dist += 1.03 / camera.aspect;
    if (canopy) {
      // The horizontal field of view shrinks on portrait screens. Reserve
      // space at both wingtips while the pilot banks into a turn.
      const halfView = camera.aspect * Math.tan(T.MathUtils.degToRad(fov / 2));
      dist = Math.max(dist, (3.18 * canopy) / halfView + 0.65);
    }
    // Keep the pedestrian and the nearby car in frame on a narrow phone.
    // Fade back to a centred view when turning away or leaving the car.
    if (!game.driving && !game.biking && !game.boating && !game.firstPerson) {
      const dx = game.car.x - x,
        dz = game.car.z - z;
      const amount =
        (1 - T.MathUtils.smoothstep(camera.aspect, 0.46, 0.75)) *
        (1 - T.MathUtils.smoothstep(Math.hypot(dx, dz), 4.95, 7.5)) *
        T.MathUtils.smoothstep(dx * fx + dz * fz, 0, 2.8) *
        (1 - air);
      const shift = T.MathUtils.clamp((dz * fx - dx * fz) * 0.53, -1, 1) * amount;
      x -= fz * shift;
      z += fx * shift;
      dist += 0.93 * amount;
    }
  }
  // Back out of the cockpit as the lines extend, keeping the camera
  // behind the helmet from the first frame where the pilot is visible.
  if (game.firstPerson) {
    chase.reveal = dist = 0;
  } else if (game.falling || game.canopy > 0) {
    chase.reveal = Math.min(1, chase.reveal + dt / 0.72);
    dist = lerp(0.72, dist, T.MathUtils.smoothstep(chase.reveal, 0, 1));
  } else chase.reveal = 1;
  for (let i = 0.5; i < dist; i += 0.24) {
    const cx = x - fx * i * horizontal,
      cz = z - fz * i * horizontal;
    const y = focus + i * vertical;
    const clearance = y - terrainHeight(cx, cz);
    if (
      under
        ? Math.abs(cz - tunnelZ(cx)) > 3.52 || y > tunnelFloor + 3.94 || y < tunnelFloor + 0.3
        : clearance < 0.28 ||
          game.footbridge?.cameraBlocked(cx, cz, y) ||
          (game.onRoof || game.approachingRoof
            ? y < (game.roofSurface?.(cx, cz) ?? 0) + 0.25
            : (game.flying && y < (game.roofHeight?.(cx, cz) ?? 0) + 0.35) ||
              dockCameraBlocked(cx, cz, y - lakeLevel - 0.018) ||
              game.solid(cx, cz, 0.16, clearance))
    ) {
      dist = Math.max(0.48, i - 0.22);
      break;
    }
  }
  const eyeY = Math.max(0.45, focus + dist * vertical);
  camera.position.set(x - fx * dist * horizontal, eyeY, z - fz * dist * horizontal);
  camera.lookAt(x + fx * horizontal, eyeY - (dist + 1) * vertical, z + fz * horizontal);
  sun.target.position.set(Math.round(x), Math.round(game.height), Math.round(z));
  sun.position.copy(sun.target.position).add(lightOffset);
}
const lightOffset = new T.Vector3(14, 43, 49);
function contextEvents(renderer: T.WebGLRenderer, frame: (now: number) => void) {
  const gl = renderer.getContext();
  function render(now: number) {
    if (gl.isContextLost()) return;
    try {
      frame(now);
    } catch (error) {
      // WebKit can lose the context mid-draw before dispatching the event.
      // createShader then returns null. Surface genuine rendering errors.
      if (!gl.isContextLost()) throw error;
    }
  }
  canvas.addEventListener("webglcontextlost", () => {
    renderer.setAnimationLoop(null);
    status.hidden = false;
    status.textContent = "正在恢复画面…";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    status.hidden = true;
    renderer.setAnimationLoop(render);
  });
  renderer.setAnimationLoop(render);
}
async function start(context: WebGL2RenderingContext, tier: Tier) {
  const game = new Game();
  const renderer = createRenderer(context);
  const chase = { air: 0, wing: 0, chute: 0, reveal: 1, roadPitch: 0, location: -1 };
  const camera = new T.PerspectiveCamera(60, 1, 0.19, 2400);
  const scene = new T.Scene();
  const record = localSave();
  const campus = streamCampus(scene, game, tier === "high", canvas, record.state);
  const { buildings } = campus;
  let waterTraining: Promise<void> | undefined;
  let retryDock = 0,
    retryMonuments = 0;
  const loadDock = () => {
    if (!waterTraining) {
      canvas.dataset.watersports = "loading";
      waterTraining = loadWaterTraining(scene, buildings)
        .then(() => {
          canvas.dataset.watersports = "ready";
        })
        .catch((error) => {
          canvas.dataset.watersports = "error";
          waterTraining = undefined;
          retryDock = performance.now() + 15000;
          throw error;
        });
    }
    return waterTraining;
  };
  const initialDock = dockRequested() ? loadDock().catch(console.warn) : undefined;
  const saves = connectSaves(
    game,
    async (state) => {
      const { x, z } = state.approachPoint ?? state.player;
      await Promise.all([
        needsDistrict(state) ? campus.ready() : buildings,
        state.rooftop && atDockShelter(x, z, 1) && loadDock(),
      ]);
    },
    record,
  );
  const playerModel = protagonist(scene, record.state?.outfit);
  const sky = atmosphere(scene, tier);
  const sun = lighting(scene);
  if (tier === "mobile") sun.shadow.mapSize.set(768, 768);
  const adapt = resolution(renderer, camera, tier);
  const [, student, autosave] = await Promise.all([buildings, playerModel, saves, initialDock]);
  const updateActors = actors(scene, student);
  let skyMode = -1;
  const walk = pedestrians(scene),
    petals = drifting(scene);

  const draw = await graphics(scene, camera, sun, renderer, tier);
  const guideModules = () => Promise.all([import("./viewpoints"), import("./scene-guide")]);
  const initialGuide = directView() || import.meta.env.DEV ? await guideModules() : undefined;
  if (import.meta.env.DEV) Object.assign(window, { game });
  const { advance, arrived, bindGuide, followPoint } = controls(game),
    sound = audio();
  let buses: import("./transit").Transit | undefined;
  let loading: Promise<void> | undefined;
  let retryBuses = 0;
  function requestStations() {
    if (!buses && !loading && performance.now() >= retryBuses) void loadBuses().catch(console.warn);
  }
  let photograph: ReturnType<typeof import("./viewpoints").viewpoints> | undefined;
  let tour: Promise<void> | undefined;
  function guides() {
    return (tour ??= campus
      .ready()
      .then(() => initialGuide ?? guideModules())
      .then(([{ viewpoints }, entries]) => {
        bindGuide(entries);
        photograph = viewpoints(camera, sun, scene, game, followPoint, requestStations);
      })
      .catch((error) => {
        tour = undefined;
        throw error;
      }));
  }
  if (initialGuide) await guides();
  let waiting = false;
  let retryAfter = 0;
  const hint = document.getElementById("mapHint")!;
  const menu = document.querySelector<HTMLDialogElement>("#menu")!;
  let generation = 0;
  menu.addEventListener("close", () => {
    generation++;
  });
  function waitFor(job: Promise<void>, action = () => {}) {
    if (waiting) return;
    waiting = true;
    status.textContent = "正在载入目的地…";
    status.hidden = false;
    job
      .then(() => {
        status.hidden = true;
        if (hint.textContent === status.textContent) hint.textContent = "点击地图传送到选中位置";
        waiting = false;
        retryAfter = 0;
        action();
      })
      .catch((error) => {
        console.warn(error);
        waiting = false;
        retryAfter = performance.now() + 5000;
        status.textContent = "目的地载入失败，请重试";
        if (menu.open) hint.textContent = status.textContent;
        setTimeout(() => {
          if (!waiting) status.hidden = true;
        }, 2500);
      });
  }
  const background = () => void campus.ready().catch(console.warn);
  if (canvas.dataset.buildings === "gate") {
    game.canTravel = (point) => {
      if (nearGate(point)) return true;
      if (!waiting && performance.now() >= retryAfter) waitFor(campus.ready());
      return false;
    };
    canvas.addEventListener(
      "districtready",
      () => {
        game.canTravel = undefined;
      },
      { once: true },
    );
  }
  if (campus.staged) window.addEventListener("online", background);
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest<HTMLElement>(
        "#birdOpen,#photos,#collegeTour,#sceneTour,#sportsTour,#atlas,#compact,#places button[aria-label],#slopeOpen,#busOpen,#lingyun,#law,#parked",
      );
      if (!trigger) return;
      const view = trigger.matches("#birdOpen,#photos,#collegeTour,#sceneTour,#sportsTour");
      if (canvas.dataset.buildings === "ready" && (!view || photograph)) return;
      e.stopImmediatePropagation();
      if (waiting) return;
      const visit = generation;
      hint.textContent = "正在载入目的地…";
      waitFor(view ? guides() : campus.ready(), () => {
        if (visit === generation && (menu.open || (trigger.id === "compact" && !trigger.hidden)))
          trigger.dispatchEvent(new MouseEvent("click", e));
      });
    },
    true,
  );
  let forest: ReturnType<typeof import("./aerial-forest").aerialForest> | undefined;
  let preparing = false;
  function loadBuses() {
    if (loading) return loading;
    canvas.dataset.transit = "loading";
    return (loading = import("./transit")
      .then((m) => m.transit(scene, game, tier === "high"))
      .then((t) => {
        buses = t;
        canvas.dataset.transit = "ready";
      })
      .catch((e) => {
        loading = undefined;
        retryBuses = performance.now() + 30000;
        canvas.dataset.transit = "error";
        throw e;
      }));
  }
  document.getElementById("busOpen")!.onclick = () => {
    if (waiting || !menu.open) return;
    const request = generation;
    const panel = import("./transit-map");
    waitFor(
      Promise.all([loadBuses(), panel]).then(([, m]) => {
        if (request === generation && menu.open && buses) m.openTransit(game, buses, arrived);
      }),
    );
  };
  let retryForest = 0;
  let elapsed = 0,
    first = true;
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.max(0, now - last);
    last = now;
    const t = now / 1000;
    const photo = photograph?.update() ?? false;
    const playing = !photo && advance(Math.min(dt / 1000, 0.12), t);
    autosave(t);
    sound(game, !playing);
    if (!playing && !photo) return;
    adapt(t, dt);
    elapsed += Math.min(dt / 1000, 0.12);
    updateActors(game, elapsed, photo);
    walk(elapsed, photo, camera, canvas.height);
    petals(elapsed, game);
    if (!photo) {
      if (skyMode !== game.daylight) {
        skyMode = game.daylight;
        setLight(scene, sun, skyMode);
        lightOffset.copy(sunVector).multiplyScalar(67);
      }
      follow(game, camera, sun, chase, Math.min(dt / 1000, 0.12));
    } else skyMode = -1;
    if (forest) forest.update(camera);
    else if (
      !preparing &&
      now > retryForest &&
      camera.position.y > 30 &&
      canvas.dataset.buildings === "ready" &&
      camera.position.y - terrainHeight(camera.position.x, camera.position.z) > 25
    ) {
      preparing = true;
      void import("./aerial-forest")
        .then(({ aerialForest }) => {
          forest = aerialForest(scene, game, tier === "high");
          canvas.dataset.grove = String(forest.count);
        })
        .catch((e) => {
          console.warn(e);
          preparing = false;
          retryForest = performance.now() + 30000;
        });
    }
    // Keep the fleet and its model out of the first interactive frame and
    // out of the gate-only world. The full district owns station collisions.
    if (buses) buses.update(camera, Math.min(dt / 1000, 0.12));
    else if (!loading && elapsed > 5 && now > retryBuses && canvas.dataset.buildings === "ready")
      void loadBuses().catch(console.warn);
    draw(() => sky(elapsed, camera, renderer));
    if (photo) photograph?.capture();
    if (first) {
      first = markPlayable(background);
    }
    // Load the independent Blender collection when approaching Siyuan Valley.
    if (
      !waterTraining &&
      now >= retryDock &&
      Math.hypot(camera.position.x - dockOrigin.x, camera.position.z - dockOrigin.z) < 680
    ) {
      void loadDock().catch(console.warn);
    }
    // The two large sculptures are out of sight on the normal approach and
    // at the reservoir. Start streaming before reaching either plaza.
    if (
      now >= retryMonuments &&
      (Math.hypot(camera.position.x + 986, camera.position.z + 230) < 240 ||
        Math.hypot(camera.position.x + 752, camera.position.z + 71) < 240)
    ) {
      retryMonuments = Infinity;
      canvas.dataset.monuments = "loading";
      void import("./monuments")
        .then(({ loadMonuments }) => loadMonuments(scene))
        .then(() => {
          canvas.dataset.monuments = "ready";
        })
        .catch((error) => {
          canvas.dataset.monuments = "error";
          retryMonuments = performance.now() + 15000;
          console.warn(error);
        });
    }
  }
  contextEvents(renderer, frame);
}

export function boot() {
  canvas = document.querySelector<HTMLCanvasElement>("#world")!;
  status = document.querySelector<HTMLElement>("#status")!;
  const tier = detectTier();
  const gl = canvas.getContext("webgl2", contextOptions(tier));
  if (gl)
    void start(gl, tier).catch((error) => {
      status.hidden = false;
      status.textContent = "校园加载失败，请刷新重试";
      console.error(error);
    });
  else status.textContent = "需要 WebGL 2 支持，请启用浏览器硬件加速。";
}

function markPlayable(background: () => void) {
  requestAnimationFrame(() => {
    performance.mark("xmu-playable");
    background();
    streamFinishes();
  });
  return false;
}

function createRenderer(context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  return renderer;
}
