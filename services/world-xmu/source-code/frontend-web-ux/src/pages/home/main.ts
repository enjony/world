import {
  type Monument,
  dockBehind,
  dockRange,
  needsDeck,
  monumentRange,
  monumentSites,
  landmarkVisits,
  nearby,
} from "./nearby";
import { canWarm, onWarmChange, prepareModules } from "../../shared/warm";
import { startTelemetry } from "../../shared/telemetry";
import { needsDockModel, directView, MissingTransfer, modelBytes } from "./model-transfer";
import { dockCameraBlocked, dockOrigin } from "./training-dock";
import { protagonist } from "./hero";
import { setLight, sunVector } from "./light-study";
import { streamFinishes } from "./daylight";
import { loadWaterTraining } from "./blender-buildings";
import { resolution, graphics } from "./quality";
import { contextOptions, detectTier, type Tier } from "../../shared/quality";
import { terrainHeight, tunnelZ, tunnelFloor, lakeLevel } from "./relief";
import { nearGate } from "./opening";
import { audio } from "./sound";
import {
  cameraReach,
  ChaseMotion,
  groundCameraLift,
  ridingTarget,
  walkingFov,
} from "./chase-motion";
import { drifting } from "./details";
import { atmosphere } from "./atmosphere";
import { connectSaves, type localSave } from "./persistence";
import * as T from "three";
import { Game, type Point } from "./game";
import { streamCampus, needsDistrict } from "./stream-campus";
import { actors } from "./actors";
import { pedestrians } from "./pedestrians";
import { controls } from "./hud";
import { playFrames } from "./frame-loop";
import { standby } from "./standby";
import { canReadInscription } from "./chen-plaza";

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
  motion: ChaseMotion;
  reduced: MediaQueryList;
  air: number;
  wing: number;
  chute: number;
  bridge: number;
  shoulder: number;
  reveal: number;
  roadPitch: number;
  footY: number;
  location: number;
};
function follow(game: Game, camera: T.PerspectiveCamera, chase: Chase, dt: number) {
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
  const onFoot =
    !game.firstPerson &&
    !game.flying &&
    !game.boating &&
    !game.driving &&
    !game.biking &&
    !game.falling;
  const baseFov = camera.aspect < 1 ? 66 : 61;
  const hood = game.driving && game.hoodView;
  const lens = hood
    ? T.MathUtils.clamp(T.MathUtils.radToDeg(2 * Math.atan(0.46 / camera.aspect)), 66, 88)
    : onFoot
      ? walkingFov(camera.aspect, baseFov)
      : baseFov;
  const fov =
    lens +
    chase.motion.lens(game, dt, chase.reduced.matches || hood) +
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
  const relocated = chase.location !== game.relocations;
  chase.roadPitch =
    relocated || under || game.flying || game.boating || game.onRoof
      ? tangent
      : damp(chase.roadPitch, tangent, 9, dt);
  // Keep feet on the individual treads. Ease only the camera through a
  // riser and limit its travel to the height of one step, including sprints.
  const floor = game.height;
  const support = game.footSupport;
  chase.footY =
    support && chase.location === game.relocations
      ? T.MathUtils.clamp(damp(chase.footY, floor, 12, dt), floor - 0.16, floor + 0.16)
      : floor;
  chase.location = game.relocations;
  const pitch = game.pitch + (game.firstPerson && game.boating ? 0.15 : 0) - chase.roadPitch * 0.82;
  if (hood) {
    game.closeCamera = false;
    // Just above the windscreen. Rotate the mount with the actual slope
    // while the horizon follows the damped grade of the viewing direction.
    const grade = game.groundGrade(game.car.yaw);
    const length = Math.hypot(1, grade);
    const along = (0.7 - 1.33 * grade) / length;
    x += Math.sin(game.car.yaw) * along;
    z -= Math.cos(game.car.yaw) * along;
    const y = game.height + (1.33 + 0.7 * grade) / length;
    camera.position.set(x, y, z);
    camera.lookAt(x + fx, y - Math.tan(pitch), z + fz);
    return;
  }
  const seated = game.boating || game.biking;
  const eye = game.biking ? 1.39 : game.boating ? 1.45 : 1.62;
  const groundFocus = game.driving ? 1.6 : game.boating ? 1.42 : game.biking ? 1.3 : 1.56;
  const focus =
    chase.footY + (game.firstPerson ? eye : lerp(lerp(groundFocus, 1.32, air), 1.98, canopy));
  // Preserve the vertical orbit at steep angles where a walking camera's
  // tangent would put it hundreds of metres away.
  const orbit = game.flying && Math.abs(pitch) > 0.85 ? 1 : air;
  const horizontal = lerp(1, Math.cos(pitch), orbit);
  const vertical = lerp(Math.tan(pitch), Math.sin(pitch), orbit);
  // Leave both boots and the next tread above the bottom controls.
  chase.bridge = damp(chase.bridge, game.onBridge ? 1 : 0, 7, dt);
  const groundDistance = game.driving ? 7.3 : seated ? 4.27 : 3.06 + 0.72 * chase.bridge;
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
  // At the plaza look over the right shoulder. Move both the target and
  // the collision ray so a passing shuttle can shorten the boom without
  // bringing the helmet back over the letters.
  const shoulder = onFoot && game.framingArrival && canReadInscription(game) ? 0.55 : 0;
  chase.shoulder =
    relocated || !onFoot || chase.reduced.matches
      ? shoulder
      : damp(chase.shoulder, shoulder, 8, dt);
  if (chase.shoulder > 0.001) {
    x -= fz * chase.shoulder;
    z += fx * chase.shoulder;
  }
  // Back out of the cockpit as the lines extend, keeping the camera
  // behind the helmet from the first frame where the pilot is visible.
  if (game.firstPerson) {
    chase.reveal = dist = 0;
  } else if (game.falling || game.canopy > 0) {
    chase.reveal = Math.min(1, chase.reveal + dt / 0.72);
    dist = lerp(0.72, dist, T.MathUtils.smoothstep(chase.reveal, 0, 1));
  } else chase.reveal = 1;
  const ideal = dist;
  const stairs = !!support && onFoot;
  const riding = game.biking && !game.flying && !game.firstPerson;
  // Keep the same protection after dismounting. At the inscription the
  // shoulder view has its own framing, including when a shuttle passes.
  const watchGround = riding
    ? "bike"
    : onFoot && !shoulder && chase.shoulder < 0.001
      ? "walk"
      : undefined;
  const blocked = (cx: number, y: number, cz: number, radius = 0.16) => {
    const clearance = y - (game.bridges?.ground(cx, cz) ?? terrainHeight(cx, cz));
    return under
      ? Math.abs(cz - tunnelZ(cx)) > 3.52 || y > tunnelFloor + 3.94 || y < tunnelFloor + 0.3
      : clearance < 0.28 ||
          game.walks?.camera(cx, cz, y) ||
          game.footbridge?.cameraBlocked(cx, cz, y) ||
          game.bridges?.blocked(cx, cz, y - 0.29, y + 1.65) ||
          (game.onRoof || game.approachingRoof
            ? y < (game.roofSurface?.(cx, cz) ?? 0) + 0.25
            : (game.flying && y < (game.roofHeight?.(cx, cz) ?? 0) + 0.35) ||
              dockCameraBlocked(cx, cz, y - lakeLevel - 0.018) ||
              game.solid(cx, cz, radius, clearance));
  };
  dist = cameraReach(ideal, stairs ? "stairs" : watchGround, (i) =>
    blocked(x - fx * i * horizontal, focus + i * vertical, z - fz * i * horizontal),
  );
  const ease = !chase.reduced.matches;
  let target =
    (onFoot || riding) && ease && !under && !game.onRoof
      ? game.passingBus?.(x, focus, z, fx, fz, vertical, ideal)
      : undefined;
  if (riding && ease && !under && Math.cos(game.player.yaw - game.view) < 0.88) {
    const dx = Math.sin(game.player.yaw),
      dz = -Math.cos(game.player.yaw);
    // Pad only the coarse prediction to catch a narrow sign or post
    // between samples. The actual lens keeps its normal clearance.
    target = ridingTarget(target ?? ideal, game.speed, (back, ahead) =>
      blocked(
        x + dx * ahead - fx * back,
        focus + back * vertical,
        z + dz * ahead - fz * back,
        0.82,
      ),
    );
  }
  dist = chase.motion.clearance(
    ideal,
    dist,
    dt,
    (game.driving || onFoot || riding) && ease,
    target,
  );
  // At a corner, even a short boom may put the lens inside the wall.
  // Move in over the pivot before testing the path toward the ceiling.
  if (watchGround && dist < 0.5 && blocked(x - fx * dist, focus + dist * vertical, z - fz * dist))
    dist = 0.08;
  // Look over the helmet as the wall gets closer. Only go to eye level
  // when even a shoulder view cannot fit, without changing the controls.
  game.closeCamera =
    stairs && ((!!support.floor && game.roomView) || dist < (game.closeCamera ? 0.75 : 0.55));
  if (game.closeCamera) dist = 0;
  let eyeY = Math.max(0.45, focus + dist * vertical + (game.closeCamera ? 0.06 : 0));
  if (stairs && dist > 0 && dist < 1.85) {
    const lift = 0.36 * (1 - T.MathUtils.smoothstep(dist, 0.65, 1.85));
    if (!game.walks?.camera(x - fx * dist * horizontal, z - fz * dist * horizontal, eyeY + lift))
      eyeY += lift;
  }
  camera.position.set(x - fx * dist * horizontal, eyeY, z - fz * dist * horizontal);
  let aim = 1;
  if (watchGround && !stairs) {
    const eye = camera.position;
    const rise = groundCameraLift(
      dist,
      (h) => blocked(eye.x, eyeY + h, eye.z),
      riding,
      camera.aspect < 0.75,
    );
    eye.y += rise;
    aim -= rise * 0.13;
  }
  camera.lookAt(
    x + fx * horizontal * aim,
    eyeY - (dist + aim) * vertical,
    z + fz * horizontal * aim,
  );
}
const lightOffset = new T.Vector3(14, 43, 49);
function offerRefresh(target: HTMLElement, reason: string) {
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "刷新";
  refresh.onclick = () => location.reload();
  target.replaceChildren(reason, refresh);
}

function contextEvents(
  renderer: T.WebGLRenderer,
  frame: Parameters<typeof playFrames>[0],
  filming: () => boolean,
  pause: () => void,
) {
  const gl = renderer.getContext();
  let away = false;
  const loop = playFrames((...args) => {
    if (document.hidden || gl.isContextLost()) {
      loop.play(false);
      return false;
    }
    try {
      return frame(...args);
    } catch (error) {
      // WebKit can lose the context mid-draw before dispatching the event.
      // createShader then returns null. Surface genuine rendering errors.
      if (!gl.isContextLost()) throw error;
      return false;
    }
  });
  function sync() {
    const paused = !!document.querySelector("dialog[open]") && !filming();
    loop.play(!away && !document.hidden && !gl.isContextLost() && !paused);
    if (paused) pause();
  }
  // All dialogs pause the game except the album's live camera. Its
  // asynchronous transitions happen inside a single open dialog.
  new MutationObserver(sync).observe(document.body, {
    attributes: true,
    subtree: true,
    attributeFilter: ["open", "data-page"],
  });
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => {
    away = true;
    loop.play(false);
  });
  window.addEventListener("pageshow", () => {
    away = false;
    sync();
  });
  for (const type of [
    "keydown",
    "keyup",
    "click",
    "input",
    "change",
    "wheel",
    "pointerdown",
    "pointerup",
    "pointercancel",
  ])
    window.addEventListener(type, loop.wake, { capture: true, passive: true });
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.buttons || document.pointerLockElement === canvas) loop.wake();
    },
    true,
  );
  // Writing a canvas dimension clears the buffer, even at the same size.
  // Ignore redundant status writes from the frame we just rendered.
  new MutationObserver((records) => {
    for (const record of records) {
      const name = record.attributeName!;
      if (name === "width" || name === "height" || canvas.getAttribute(name) !== record.oldValue) {
        loop.invalidate();
        break;
      }
    }
  }).observe(canvas, { attributes: true, attributeOldValue: true });
  canvas.addEventListener("textureloaded", loop.invalidate);
  canvas.addEventListener("webglcontextlost", () => {
    loop.play(false);
    status.hidden = false;
    if (!status.querySelector("button")) status.textContent = "正在恢复画面…";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    status.hidden = !status.querySelector("button");
    sync();
  });
  sync();
}
async function start(
  context: WebGL2RenderingContext,
  tier: Tier,
  record: ReturnType<typeof localSave>,
) {
  const game = new Game();
  const renderer = createRenderer(context);
  const chase = {
    motion: new ChaseMotion(),
    reduced: matchMedia("(prefers-reduced-motion: reduce)"),
    air: 0,
    wing: 0,
    chute: 0,
    bridge: 0,
    shoulder: 0,
    reveal: 1,
    roadPitch: 0,
    footY: 0,
    location: -1,
  };
  const camera = new T.PerspectiveCamera(60, 1, 0.19, 2400);
  const scene = new T.Scene();
  const campus = streamCampus(scene, game, tier === "high", canvas, record.state);
  const { buildings } = campus;
  let waterTraining: Promise<void> | undefined;
  let retryDock = 0;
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
          retryDock = error instanceof MissingTransfer ? Infinity : performance.now() + 15000;
          throw error;
        });
    }
    return waterTraining;
  };
  // A direct visit must never offer a walk on a missing deck. Send a
  // retired or unavailable model through the same recovery UI as the gate.
  const initialDock = needsDockModel() ? loadDock() : undefined;
  const tourLink = directView();
  let trials: import("./trials").Trials | undefined;
  let rider: import("./passenger").Passenger | undefined;
  const saves = connectSaves(
    game,
    async (state) => {
      const { x, z } = state.approachPoint ?? state.player;
      // Only the initial save is hidden behind a tour. A later import
      // always needs the saved surface before it replaces the player.
      const hidden = tourLink && state === record.state && !state.rooftop;
      await Promise.all([
        needsDistrict(state) ? campus.ready() : buildings,
        !hidden && needsDeck(x, z, 5) && loadDock(),
      ]);
    },
    record,
    () => rider?.home ?? trials?.home ?? game.snapshot(),
  );
  // Tours hide the player. A slow equipment chunk must not delay a photo.
  if (!tourLink) {
    if (record.state?.biking) prepareModules("moto", "auto");
    if (record.state?.boating) prepareModules("surf", "auto");
    if (record.state?.flightY !== undefined) prepareModules("flight", "auto");
  }
  const playerModel = protagonist(scene, record.state?.outfit);
  const sky = atmosphere(scene, tier);
  const sun = lighting(scene);
  if (tier === "mobile") sun.shadow.mapSize.set(768, 768);
  const adapt = resolution(renderer, camera, tier);
  const [, student, autosave] = await Promise.all([buildings, playerModel, saves, initialDock]);
  if (record.state && !tourLink) await student.prepare(game, "resume");
  const updateActors = actors(scene, student, renderer, camera);
  let skyMode = -1;
  const walk = pedestrians(scene, game, tier !== "high"),
    petals = drifting(scene);

  const draw = await graphics(scene, camera, sun, renderer, tier);
  const guideModules = () => Promise.all([import("./viewpoints"), import("./scene-guide")]);
  const initialGuide = tourLink || import.meta.env.DEV ? await guideModules() : undefined;
  if (import.meta.env.DEV) Object.assign(window, { game });
  let waiting = false;
  let retryAfter = 0;
  const hint = document.getElementById("mapHint")!;
  const menu = document.querySelector<HTMLDialogElement>("#menu")!;
  let generation = 0;
  menu.addEventListener("close", () => {
    generation++;
  });
  const { input, advance, arrived, bindGuide, followPoint } = controls(game, prepareArrival, () =>
      campus.ready(),
    ),
    sound = audio((message) => input.notify(message));
  const panel = document.querySelector<HTMLDialogElement>("#trialPanel")!;
  async function openTrials(link?: string) {
    if (
      waiting ||
      panel.open ||
      trials?.active ||
      rider?.active ||
      !document.getElementById("viewfinder")!.hidden ||
      document.querySelector("dialog[open]:not(#menu)")
    )
      return;
    input.releaseMouse();
    input.clearInput();
    document.getElementById("compact")!.hidden = true;
    panel.showModal();
    try {
      const { Trials } = await import("./trials");
      if (!panel.open) return;
      trials ??= new Trials(
        panel,
        input,
        scene,
        async (course) => {
          await Promise.all([
            campus.ready(),
            student.prepare(
              {
                biking: course === "flight" || course === "tunnel",
                boating: false,
                flying: course === "flight",
              },
              "trial",
            ),
          ]);
        },
        sound.cue,
      );
      input.trials = trials;
      trials.choose(link);
    } catch (error) {
      console.warn(error);
      panel.close();
      input.notify("挑战暂时无法打开，请检查网络后重试");
    }
  }
  document.getElementById("trialOpen")!.onclick = () => void openTrials();
  const journal = document.querySelector<HTMLDialogElement>("#album")!;
  let album: import("./album").Album | undefined;
  async function openAlbum() {
    if (
      waiting ||
      rider?.active ||
      trials?.active ||
      !document.getElementById("viewfinder")!.hidden ||
      document.querySelector("dialog[open]:not(#menu)")
    )
      return;
    input.releaseMouse();
    input.clearInput();
    menu.close();
    document.getElementById("compact")!.hidden = true;
    journal.showModal();
    try {
      const { Album } = await import("./album");
      if (!journal.open) return;
      album ??= new Album(journal, camera, scene, sun, canvas, campus.ready, sound.cue);
      album.open();
    } catch (error) {
      console.warn(error);
      journal.close();
      input.notify("相册暂时无法打开，请检查网络后重试");
    }
  }
  document.getElementById("albumOpen")!.onclick = () => void openAlbum();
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
        photograph = viewpoints(
          camera,
          sun,
          scene,
          game,
          followPoint,
          requestStations,
          prepareArrival,
        );
        return photograph.initial;
      })
      .catch((error) => {
        tour = undefined;
        throw error;
      }));
  }
  input.readInscription = () => {
    const visit = generation;
    const here = () =>
      !waiting &&
      visit === generation &&
      canReadInscription(game) &&
      !trials?.active &&
      !rider?.active &&
      !document.querySelector("dialog[open]") &&
      !document.getElementById("hud")!.hidden &&
      document.getElementById("target")!.dataset.route === "inscription";
    if (!here()) return;
    input.releaseMouse();
    input.clearInput();
    document.getElementById("compact")!.hidden = true;
    if (photograph) return photograph.readInscription();
    prepareModules("guide", "auto");
    waitFor(guides(), () => {
      if (here()) photograph?.readInscription();
    });
  };
  if (initialGuide) await guides();
  // Unknown photo links fall through to the restored game.
  if (tourLink && record.state && document.getElementById("viewfinder")!.hidden)
    await student.prepare(game, "resume");
  function waitFor(job: Promise<unknown>, action = () => {}) {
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
        if (error instanceof MissingTransfer) {
          retryAfter = Infinity;
          offerRefresh(status, "校园已更新，请刷新页面");
          if (menu.open) offerRefresh(hint, "校园已更新，请刷新页面 ");
          return;
        }
        retryAfter = performance.now() + 5000;
        status.textContent = "目的地载入失败，请重试";
        if (menu.open) offerRefresh(hint, "目的地载入失败，请重试或");
        setTimeout(() => {
          if (!waiting && !status.querySelector("button")) status.hidden = true;
        }, 2500);
      });
  }
  function prepareArrival(target: Point & { yaw: number }, arrive: () => void) {
    if (waiting) return;
    const missingDock = canvas.dataset.watersports !== "ready";
    const dock = missingDock && needsDeck(target.x, target.z, 10);
    // A blocked pin can move up to 80 m onto the floating arm, which
    // extends another 12 m from shore. Cars cannot land on the deck.
    const checkLanding =
      missingDock && !dock && !game.driving && needsDeck(target.x, target.z, 100);
    const district = canvas.dataset.buildings !== "ready";
    if (!district && !dock && !checkLanding) return arrive();
    if (district && nearGate(target)) {
      const landing = game.teleportLanding(target, target.yaw);
      if (landing && nearGate(landing)) return arrive();
    }
    // Claim any nearby pieces now. A slow district should never serialize
    // the dock download or put the player onto an invisible deck.
    const visit = generation;
    if (menu.open) hint.textContent = "正在载入目的地…";
    async function ready() {
      if (dock) return Promise.all([campus.ready(), loadDock()]);
      if (district) await campus.ready();
      // Resolve an indirect arrival against the complete collision map.
      if (checkLanding && visit === generation) {
        const landing = game.teleportLanding(target, target.yaw);
        if (landing && needsDeck(landing.x, landing.z, 0)) await loadDock();
      }
    }
    waitFor(ready(), () => {
      if (visit === generation) arrive();
    });
  }
  let playable = false;
  let deferred = campus.staged;
  // On a constrained connection leave a stationary player at the gate.
  // Start early enough for a moving player, even with data saving enabled.
  function startDistrict() {
    deferred = false;
    void campus.ready().catch(console.warn);
  }
  function background(event?: Event) {
    if (event?.type === "online" && canvas.dataset.buildings === "error") deferred = true;
    // While an idle transfer is running, movement or a navigation may
    // still claim it. A visibility or connection change resumes parked parts.
    if (playable && deferred && canWarm())
      void campus.warm().catch((error) => {
        deferred = false;
        console.warn(error);
      });
  }
  if (canvas.dataset.buildings === "gate") {
    const controller = new AbortController();
    onWarmChange(background, controller.signal);
    game.canTravel = (point) => {
      if (nearGate(point)) return true;
      if (!waiting && performance.now() >= retryAfter) waitFor(campus.ready());
      return false;
    };
    canvas.addEventListener(
      "districtready",
      () => {
        game.canTravel = undefined;
        deferred = false;
        controller.abort();
      },
      { once: true },
    );
  }
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest<HTMLElement>(
        "#birdOpen,#photos,#collegeTour,#sceneTour,#sportsTour,#slopeOpen,#busOpen,#lingyun,#law",
      );
      if (!trigger) return;
      const view = trigger.matches("#birdOpen,#photos,#collegeTour,#sceneTour,#sportsTour");
      if (canvas.dataset.buildings === "ready" && (!view || photograph)) return;
      e.stopImmediatePropagation();
      if (waiting) return;
      // This is an explicit navigation, even on a metered connection.
      // Download in parallel but wait for the district before evaluating.
      if (view) prepareModules("guide", "auto");
      if (trigger.id === "birdOpen" || trigger.id === "sportsTour") prepareModules("bird", "auto");
      if (trigger.id === "slopeOpen") prepareModules("slopes", "auto");
      if (trigger.id === "busOpen") prepareModules("transit", "auto");
      const visit = generation;
      hint.textContent = "正在载入目的地…";
      waitFor(view ? guides() : campus.ready(), () => {
        if (visit === generation && menu.open) trigger.dispatchEvent(new MouseEvent("click", e));
      });
    },
    true,
  );
  let forest: Awaited<ReturnType<typeof import("./aerial-forest").aerialForest>>;
  const aboveCampus = () =>
    camera.position.y > 30 &&
    canvas.dataset.buildings === "ready" &&
    camera.position.y - terrainHeight(camera.position.x, camera.position.z) > 25;
  let preparing = false;
  function loadBuses(background = false) {
    if (loading) return loading;
    canvas.dataset.transit = "loading";
    // Direct tickets can open on the gate tile. Import the code immediately,
    // but sample route heights and attach shelters only once the full survey
    // and its collision list have replaced the temporary district.
    return (loading = Promise.all([import("./transit"), campus.ready()])
      .then(([m]) => m.transit(scene, game, tier === "high", background, tickets))
      .then((t) => {
        buses = t;
        canvas.dataset.transit = "ready";
      })
      .catch((e) => {
        loading = undefined;
        retryBuses = e instanceof MissingTransfer ? Infinity : performance.now() + 30000;
        canvas.dataset.transit = "error";
        throw e;
      }));
  }
  const tickets: import("./ride-stops").ShowTickets = async (id, line) => {
    if (
      rider?.active ||
      trials?.active ||
      document.getElementById("rideTicket") ||
      !document.getElementById("viewfinder")!.hidden
    )
      return;
    input.releaseMouse();
    input.clearInput();
    const ticket = document.createElement("dialog");
    ticket.id = "rideTicket";
    ticket.setAttribute("aria-label", "公交乘车");
    ticket.innerHTML =
      '<form method="dialog" class="buttons"><span role="status">正在查询班次…</span><button>取消</button></form>';
    ticket.onclose = () => ticket.remove();
    document.body.append(ticket);
    ticket.showModal();
    try {
      const [mod] = await Promise.all([import("./passenger"), loadBuses()]);
      if (!ticket.open || !buses) return;
      rider ??= new mod.Passenger(input, buses, scene, sound.cue);
      input.ride = rider;
      rider.choose(ticket, id, line);
    } catch (error) {
      console.warn(error);
      if (!ticket.open) return;
      ticket.querySelector("span")!.textContent = "班次加载失败，请稍后再试";
    }
  };
  document.getElementById("busOpen")!.onclick = () => {
    if (waiting || !menu.open) return;
    const request = generation;
    const panel = import("./transit-map");
    waitFor(
      Promise.all([loadBuses(), panel]).then(([, m]) => {
        if (request === generation && menu.open && buses)
          m.openTransit(game, buses, arrived, tickets);
      }),
    );
  };
  let retryForest = 0;
  const sites = monumentSites();
  const visitLandmarks = landmarkVisits(scene, canvas, camera);
  const { warm, pause } = nearby(sites);
  function monumentStatus(site: Monument, state: "loading" | "ready" | "error") {
    canvas.setAttribute("data-" + site.name, state);
    const has = (value: string) =>
      sites.some((s) => canvas.getAttribute("data-" + s.name) === value);
    canvas.dataset.monuments = has("loading") ? "loading" : has("error") ? "error" : "ready";
  }
  let elapsed = 0,
    first = true;
  let returningFromTour = tourLink && !!record.state;
  let photo = false;
  const canRest = standby(camera, game, tier === "high");
  const active = () =>
    !!album?.shooting ||
    (!photo &&
      !!(
        trials?.timing ||
        (rider?.active && !rider.waiting) ||
        input.steering ||
        game.inMotion ||
        input.navigation?.state === "planning"
      ));
  function frame(now: number, dt: number, settled: boolean, inputDt: number, refresh: boolean) {
    const t = now / 1000;
    const filming = album?.shooting;
    photo = filming || (photograph?.update() ?? false);
    // Closing a tour (or opening an unknown link) can reveal a saved
    // walker on the pontoon. A tour jump may have moved them elsewhere.
    if (!photo && returningFromTour) {
      const { x, z } = game.subject;
      if (needsDeck(x, z, 5) && canvas.dataset.watersports !== "ready") {
        if (!waiting && now >= retryAfter) waitFor(loadDock());
        return;
      }
      returningFromTour = false;
    }
    const seconds = Math.min(dt / 1000, 0.12);
    const playTime = Math.min(inputDt / 1000, seconds);
    if (!photo && !rider?.active && seconds > playTime) {
      // Advance pedestrians through the idle part of the interval, before
      // the first movement input. The traffic solver gets the full interval.
      for (let rest = seconds - playTime; rest > 1e-8; rest -= 1 / 60)
        game.crowd?.step(Math.min(rest, 1 / 60), game);
    }
    const playing = !photo && advance(playTime, t);
    autosave(t);
    sound(game, !playing);
    if (!playing && !photo) return;
    adapt(t, settled ? 0 : inputDt);
    input.navigation?.project(scene, !photo && !rider?.active && !trials?.active);
    const delta = seconds * (filming ? album!.rate : 1);
    elapsed += delta;
    if (filming) album!.compose(elapsed, delta);
    if (!photo) {
      if (skyMode !== game.daylight) {
        skyMode = game.daylight;
        setLight(scene, sun, skyMode);
        lightOffset.copy(sunVector).multiplyScalar(67);
      }
      if (rider?.active) rider.view.compose(camera);
      else follow(game, camera, chase, seconds);
      const { x, z } = game.subject;
      sun.target.position.set(Math.round(x), Math.round(game.height), Math.round(z));
      sun.position.copy(sun.target.position).add(lightOffset);
      trials?.draw(t);
    } else skyMode = -1;
    // Update avatar visibility with this frame's chase clearance.
    updateActors(game, elapsed, photo);
    if (buses && !rider?.active && !filming && delta > 0) buses.move(delta);
    const still =
      !refresh &&
      (canRest(settled && !active(), photo, canvas.height) || (settled && rider?.waiting));
    // Pick pedestrian detail from this frame’s camera, including immediately after a jump.
    if (!still) {
      petals(elapsed, game);
      walk(elapsed, photo, camera, canvas.height);
    }
    if (forest) {
      if (!still) forest.update(camera);
    } else if (!preparing && now > retryForest && aboveCampus()) {
      preparing = true;
      const view = photo ? document.getElementById("viewfinder") : null;
      void import("./aerial-forest")
        .then(({ aerialForest }) =>
          aerialForest(scene, game, tier === "high", () => !view?.hidden && aboveCampus()),
        )
        .then((result) => {
          preparing = false;
          forest = result;
          if (forest) canvas.dataset.grove = String(forest.count);
        })
        .catch((e) => {
          console.warn(e);
          preparing = false;
          retryForest = performance.now() + 30000;
        });
    }
    // Station collisions belong to the district. Keep explicit bus map
    // visits available even when the connection cannot spare background work.
    if (buses) {
      if (!still) buses.update(camera, rider?.hiddenBus);
    } else if (
      playable &&
      !loading &&
      elapsed > 5 &&
      now > retryBuses &&
      canvas.dataset.buildings === "ready" &&
      (canvas.dataset.quality !== "high" || canvas.dataset.materials) &&
      canWarm()
    )
      void loadBuses(true).catch(console.warn);
    if (!still) {
      scene.userData.fullSigns = photo;
      // Desktop already updates window and canopy geometry together.
      if (canvas.dataset.quality !== "high") campus.updateDetail(camera, canvas.height, photo);
      draw(() => sky(elapsed, camera, renderer));
      if (filming) album!.capture();
      else if (photo) photograph?.capture();
    }
    if (first) {
      first = false;
      requestAnimationFrame(() => {
        performance.mark("xmu-playable");
        playable = true;
        background();
        streamFinishes();
        startTelemetry();
        const params = new URLSearchParams(location.search);
        const requested = params.get("challenge");
        if (!tourLink && !document.querySelector("dialog[open]")) {
          if (requested) void openTrials(requested);
          else if (params.get("story") === "graduation") void openAlbum();
          else if (params.get("ride") === "coast") tickets("huliBack", "2");
          else if (params.get("ride") === "campus") tickets("village", "思明校区环线");
        }
      });
    }
    if (!playable) return;
    if (deferred && (game.speed !== 0 || game.flying)) startDistrict();
    // An aerial camera can be hundreds of metres from its focus. A broad
    // overview has no local destination to prepare.
    if (photo) pause();
    if (filming) return;
    const focus = photo && photograph ? photograph.focus() : camera.position;
    if (!focus) return;
    const walking =
      !rider?.active && !game.driving && !game.boating && !game.biking && !game.flying;
    const landmark =
      canvas.dataset.buildings === "ready"
        ? visitLandmarks(focus.x, focus.z, photo ? photograph?.inFrame : undefined)
        : undefined;
    const dockDistance =
      !waterTraining && now >= retryDock
        ? Math.hypot(focus.x - dockOrigin.x, focus.z - dockOrigin.z)
        : Infinity;
    const behind =
      !photo &&
      dockDistance < dockRange &&
      dockDistance > 500 &&
      walking &&
      !game.onRoof &&
      game.speed === 0 &&
      dockBehind(camera, tier === "high");
    if (
      import.meta.env.PROD &&
      !photo &&
      canvas.dataset.buildings === "ready" &&
      (canvas.dataset.quality !== "high" || canvas.dataset.materials)
    ) {
      warm(
        now,
        focus.x,
        focus.z,
        !waterTraining && !retryDock && (behind ? "behind" : true),
        game.relocations,
        walking,
        landmark,
      );
    }
    // Load the independent Blender collection when approaching Siyuan Valley.
    if (
      dockDistance < dockRange &&
      !behind &&
      (!photo || photograph!.inFrame(dockOrigin.x, lakeLevel, dockOrigin.z, 70))
    ) {
      void loadDock().catch((error) => {
        if (error instanceof MissingTransfer) {
          status.hidden = false;
          offerRefresh(status, "水上训练基地已更新，请刷新页面");
        } else console.warn(error);
      });
    }
    // Each plaza claims only its own transfer. A late response or failure
    // cannot start a neighbour's model, or prevent a visit to that plaza.
    for (const site of sites) {
      if (
        now < site.retryAt ||
        Math.hypot(focus.x - site.x, focus.z - site.z) >= monumentRange ||
        (photo && !photograph!.inFrame(site.x, terrainHeight(site.x, site.z), site.z, 18))
      )
        continue;
      site.retryAt = Infinity;
      monumentStatus(site, "loading");
      void Promise.all([import("./monuments"), modelBytes(site.name + ".glb")])
        .then(([{ loadMonument }, bytes]) => loadMonument(scene, site, bytes))
        .then(() => monumentStatus(site, "ready"))
        .catch((error) => {
          monumentStatus(site, "error");
          site.retryAt = error instanceof MissingTransfer ? Infinity : performance.now() + 15000;
          console.warn(error);
        });
    }
  }
  contextEvents(
    renderer,
    (...args) => {
      frame(...args);
      return active();
    },
    () => !!album?.shooting,
    () => {
      sound(game, true);
      autosave(performance.now() / 1000, true);
    },
  );
}

export function boot(record: ReturnType<typeof localSave>) {
  canvas = document.querySelector<HTMLCanvasElement>("#world")!;
  status = document.querySelector<HTMLElement>("#status")!;
  const tier = detectTier();
  const gl = canvas.getContext("webgl2", contextOptions(tier));
  if (gl)
    void start(gl, tier, record).catch((error) => {
      status.hidden = false;
      offerRefresh(status, "校园加载失败，请刷新重试");
      console.error(error);
    });
  else status.textContent = "需要 WebGL 2 支持，请启用浏览器硬件加速。";
}

function createRenderer(context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  return renderer;
}
