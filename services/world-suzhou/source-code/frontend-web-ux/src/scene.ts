import { cockpit } from "@libraries/city-runtime/cockpit";
import { vicinity } from "./vicinity";
import * as T from "three";
import { places, worldBounds, poseOf, tea, type Place, type Pose } from "./geography";
import {
  loadDistricts,
  needsGarden,
  needsStreet,
  needsMuseum,
  onApproach,
  type Districts,
} from "./districts";
import { move, look, grade, walkable } from "./walking";
import { controls } from "@libraries/city-runtime/controls";
import { renderCadence } from "@libraries/city-runtime/frames";
import { daylight } from "./light";
import { ripples } from "./water";
import { land, type ParkSurvey } from "./terrain";
import { hangSigns } from "./workshop";
import { foliage } from "./foliage";
import { canPrefetch, resources } from "@libraries/city-runtime/resources";
import files from "virtual:suzhou-models";

interface Callbacks {
  active(): boolean;
  notice(message: string): void;
  menu(): void;
  aerial(): void;
  locationLabel(): void;
}
type Street = ReturnType<typeof import("./street").street>;
type Sculta = Awaited<ReturnType<typeof import("./collection").carver>>;
type Garden = ReturnType<typeof import("./garden").garden>;
export async function play(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  p: Pose,
  landing: Districts,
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
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(62, 1, 0.069, 695);
  const clock = { value: 0 };
  const light = daylight(scene, renderer, mobile);
  const leaf = foliage(clock);
  const reflect = ripples(renderer, scene, camera, light.noise, mobile);
  const control = controls(canvas, p, ui, { move, look, maxRadius: 124 });
  const { view } = control;
  const shouldDraw = renderCadence(p, view);
  const needle = document.querySelector<HTMLElement>("#compass svg")!;
  type Avenue = ReturnType<typeof import("./dongbei").avenue>;
  let approach: Avenue | undefined;
  let museum: ReturnType<typeof import("./museum").museum> | undefined;
  let terrain!: ReturnType<typeof land>;
  const grounds = new Map<ParkSurvey | undefined, ReturnType<typeof land>>();
  let street: Street | undefined, garden: Garden | undefined, trim: Sculta | undefined;
  let background: ReturnType<typeof import("./skyline").skyline> | undefined;
  let loadingSkyline = false;
  const above = () => view.aerial || canvas.dataset.travel === "flight";
  let retrySkyline = 0;
  function fillSkyline() {
    if (
      !above() ||
      !needsStreet(p) ||
      background ||
      loadingSkyline ||
      performance.now() < retrySkyline
    )
      return;
    loadingSkyline = true;
    import("./skyline")
      .then((m) => {
        background = m.skyline(light.material, leaf);
        background.root.visible = above() && needsStreet(p);
        if (background.root.visible) background.focus(p);
        scene.add(background.root);
        canvas.dataset.courts = "ready";
        dirty = true;
      })
      .catch(() => {
        canvas.dataset.courts = "retry";
        retrySkyline = performance.now() + 5000;
      })
      .finally(() => (loadingSkyline = false));
  }
  let dirty = true,
    saveTime = -1,
    lastCheck = 0,
    craftPending = false,
    furnished = false,
    teaPending = false;
  let lastFrame = performance.now();
  const attach = (g: T.Group) => {
    hangSigns(g);
    trim?.(g);
    dirty = true;
  };
  function showGround(survey?: ParkSurvey) {
    // Cache at most three lightweight ground pairs. A distant garden's
    // paths and lake edges should not stay in the canal or museum draw.
    let next = grounds.get(survey);
    if (!next) {
      next = land(survey, light.material);
      grounds.set(survey, next);
    }
    if (next === terrain) return;
    if (terrain) scene.remove(terrain.landMesh, terrain.waterMesh);
    scene.add(next.landMesh, next.waterMesh);
    terrain = next;
    dirty = true;
  }
  function addDistricts([park, road, dongbei, collection]: Districts) {
    if (park && !garden) {
      garden = park.garden(light.material, leaf);
      scene.add(garden.root);
      garden.root.children.forEach((o) => {
        if (o instanceof T.Group) attach(o);
      });
    }
    if (road && !street) {
      street = road.street(light.material, leaf);
      scene.add(street.root);
    }
    if (dongbei && !approach) {
      approach = dongbei.avenue(light.material, leaf);
      scene.add(approach.root);
    }
    if (collection && !museum) {
      museum = collection.museum(light.material, leaf, reflect);
      scene.add(museum.root);
      attach(museum.root);
    }
  }
  const refresh = () => {
    if (above() && !background) fillSkyline();
    if (background) {
      background.root.visible = above() && needsStreet(p);
      if (background.root.visible) background.focus(p);
    }
    if (museum) {
      const visible = p.x < -454 && p.z > -1188;
      if (museum.root.visible !== visible) {
        museum.root.visible = visible;
        dirty = true;
      }
    }
    if (approach?.focus(p, attach)) dirty = true;
    if (street?.focus(p, attach)) dirty = true;
    if (garden) {
      // Keep a short overlap beyond the load boundary on Dongbei Street.
      // The museum's north wall occludes the pond, even from its front steps.
      const visible = p.x < -223 && (p.x > -533 || p.z < -1131);
      if (garden.root.visible !== visible) {
        garden.root.visible = visible;
        dirty = true;
      }
      if (visible && garden.focus(p, attach, above())) dirty = true;
    }
    showGround(
      garden?.root.visible ? garden.survey : museum?.root.visible ? museum.survey : undefined,
    );
  };
  addDistricts(landing);
  if (!walkable(p.x, p.z)) {
    Object.assign(p, poseOf(places[0]!));
    addDistricts(await loadDistricts(p));
  }
  refresh();
  const hud = cockpit({
    canvas,
    scene,
    camera,
    light,
    p,
    places,
    view,
    ui,
    key: "world-suzhou:visited:v1:",
    vicinity: vicinity(() => garden?.survey),
    route: {
      bounds: worldBounds,
      move,
      look,
      walkable,
      grade,
      ready: () =>
        !loading &&
        (!needsGarden(p) || !!garden) &&
        (!needsMuseum(p) || !!museum) &&
        (!onApproach(p) || !!approach) &&
        (!needsStreet(p) || !!street),
    },
    reset: control.reset,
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
        mobile ? 1.43 : 1.65,
        Math.sqrt(((mobile ? 1.15 : 3.3) * 1e6) / (w * h)),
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
  function draw(time: number) {
    const y = grade(p.x, p.z) + 1.61;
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
    if (scene.fog instanceof T.FogExp2) scene.fog.density = above() ? 0.0072 : 0.0096;
    clock.value = time;
    hud.draw(clock.value);
    needle.style.transform =
      "rotate(" + ((view.aerial ? view.yaw : -p.yaw) * 180) / Math.PI + "deg)";
    light.ground.update(p, museum?.root.visible ? museum.shadow : garden?.shadow);
    light.update(camera.position, dirty);
    const glazing = !view.aerial && museum?.root.visible ? museum.glass?.(p) : undefined;
    reflect(terrain.waterMesh, time, dirty, glazing);
    renderer.render(scene, camera);
    dirty = false;
  }
  // Avoid hammering a missing optional model on a long visit. The player
  // can still move on the geometric shell while the connection recovers.
  let retryCraft = 0,
    retryTea = 0,
    craftFailures = 0,
    teaFailures = 0;
  const nextRetry = (failures: number) => performance.now() + Math.min(30000, 700 * 2 ** failures);
  const teaFiles = [
    files.chinese_screen_panels,
    files.chinese_tea_table,
    files.chinese_stool,
    files.teaware,
  ];
  function teaZone() {
    const range = Math.hypot(p.x - tea.x, p.z - tea.z);
    return range < 49 ? "here" : range < 166 ? "nearby" : "away";
  }
  let lastZone = teaZone();
  window.addEventListener("online", () => {
    retryTea = retryCraft = retryDistrict = 0;
    lastCheck = -Infinity;
  });
  function stageTea(explicit = false) {
    if (furnished) return;
    const zone = teaZone();
    const visiting = zone === "here";
    // Crossing the threshold on foot is as intentional as using the map.
    if (visiting && (explicit || lastZone !== zone)) retryTea = teaFailures = 0;
    lastZone = zone;
    // A cached district can be entered offline. Retire requests for the
    // previous location before a connectivity event can wake the queue.
    const available = !document.hidden && navigator.onLine !== false;
    resources.prioritize(
      teaFiles,
      visiting && available ? "high" : zone === "nearby" ? "low" : "paused",
    );
    if (!available || teaPending || zone === "away" || performance.now() < retryTea) return;
    // A direct visit does not depend on the separate stone/lantern kit.
    // Speculative furniture always waits for that kit to finish first.
    if (!visiting && (!trim || !canPrefetch())) return;
    teaPending = true;
    Promise.all([
      import("./collection"),
      Promise.all(teaFiles.map((file) => resources.read(file, !visiting))),
    ])
      .then(([m, buffers]) => m.furnish(buffers))
      .then((group) => {
        scene.add(group);
        furnished = true;
        dirty = true;
        canvas.dataset.tea = "ready";
      })
      .catch(() => {
        canvas.dataset.tea = "retry";
        // A prefetch can fail after the player enters. Give the missing
        // piece its first foreground attempt on the next active frame.
        if (!visiting && teaZone() === "here") {
          retryTea = 0;
          lastCheck = -Infinity;
        } else retryTea = nextRetry(teaFailures++);
      })
      .finally(() => {
        teaPending = false;
      });
  }
  function stage(explicit = false) {
    if (
      !document.hidden &&
      navigator.onLine !== false &&
      !trim &&
      !craftPending &&
      (explicit || performance.now() >= retryCraft)
    ) {
      craftPending = true;
      // Once playable, load the near ornament kit alongside its decoder.
      Promise.all([import("./collection"), resources.read(files.riverside)])
        .then(([m, bytes]) => m.carver(bytes))
        .then((dress) => {
          trim = dress;
          for (const root of [street?.root, garden?.root, approach?.root])
            root?.children.forEach((g) => {
              if (g instanceof T.Group) dress(g);
            });
          canvas.dataset.craft = "ready";
          dirty = true;
          stageTea();
        })
        .catch(() => {
          canvas.dataset.craft = "retry";
          retryCraft = nextRetry(craftFailures++);
        })
        .finally(() => {
          craftPending = false;
        });
    }
    stageTea(explicit);
  }
  let loading = false,
    retryDistrict = 0;
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    if (!ui.active() || document.hidden) {
      lastFrame = now;
      return;
    }
    const delta = Math.min(0.1, Math.max(0, (now - lastFrame) * 0.001));
    lastFrame = now;
    control.tick(delta, hud.drive);
    if (!shouldDraw(now, dirty)) return;
    if (
      !loading &&
      now >= retryDistrict &&
      ((needsGarden(p) && !garden) ||
        (needsStreet(p) && !street) ||
        (onApproach(p) && !approach) ||
        (needsMuseum(p) && !museum))
    ) {
      loading = true;
      loadDistricts(p)
        .then(([park, road, dongbei, collection]) => {
          // A map trip can complete before a walking request. Reuse the
          // imported modules later without constructing an abandoned scene.
          addDistricts([
            needsGarden(p) ? park : undefined,
            needsStreet(p) ? road : undefined,
            onApproach(p) ? dongbei : undefined,
            needsMuseum(p) ? collection : undefined,
          ]);
        })
        .catch(() => {
          retryDistrict = performance.now() + 5500;
          ui.notice("区域加载失败，稍后重试");
        })
        .finally(() => {
          loading = false;
        });
    }
    refresh();
    const report = dirty || now - saveTime > 92;
    draw(now * 0.001);
    if (report) {
      saveTime = now;
      canvas.dataset.pose = JSON.stringify({
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        pitch: p.pitch,
        height: grade(p.x, p.z),
      });
      canvas.dataset.frame = renderer.info.render.calls + "/" + renderer.info.render.triangles;
      ui.locationLabel();
    }
    if (now - lastCheck > 800 || (!furnished && lastZone !== teaZone())) {
      lastCheck = now;
      stage();
    }
  };
  draw(performance.now() * 0.001);
  canvas.dataset.ready = "true";
  performance.mark("suzhou-playable");
  lastFrame = lastCheck = performance.now();
  requestAnimationFrame((now) => {
    animate(now);
    requestAnimationFrame(() => stage());
  });
  async function visit(place: Place, signal?: AbortSignal) {
    const destination = await loadDistricts(place);
    signal?.throwIfAborted();
    addDistricts(destination);
    if (!walkable(place.x, place.z)) throw Error("无法到达" + place.name);
    Object.assign(p, poseOf(place));
    dirty = true;
    refresh();
    stage(true);
    hud.arrive();
    hud.reset();
  }
  function toggle() {
    hud.reset();
    view.aerial = !view.aerial;
    view.yaw = -p.yaw;
    view.tilt = 0.73;
    view.radius = 42;
    fillSkyline();
    dirty = true;
  }
  return { reset: hud.reset, canSave: hud.canSave, toggle, aerial: () => view.aerial, visit };
}
