import * as T from "three";
import { tea, type Pose } from "./geography";
import {
  loadDistricts,
  needsGarden,
  needsStreet,
  needsMuseum,
  onApproach,
  type Districts,
} from "./districts";
import type { daylight } from "./light";
import { ripples } from "./water";
import { land, type ParkSurvey } from "./terrain";
import { hangSigns } from "./workshop";
import { foliage } from "./foliage";
import { canPrefetch, resources } from "@libraries/city-runtime/resources";
import files from "virtual:suzhou-models";

type Street = ReturnType<typeof import("./street").street>;
type Sculta = Awaited<ReturnType<typeof import("./collection").carver>>;
type Garden = ReturnType<typeof import("./garden").garden>;

export function oldTown({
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
  retryAt,
}: {
  canvas: HTMLCanvasElement;
  p: Pose;
  renderer: T.WebGLRenderer;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  clock: { value: number };
  light: ReturnType<typeof daylight>;
  mobile: boolean;
  above: () => boolean;
  ui: { notice(message: string): void };
  invalidate(): void;
  retryAt(time: number): void;
}) {
  const root = new T.Group();
  scene.add(root);
  root.visible = false;
  const leaf = foliage(clock);
  const reflect = ripples(renderer, scene, camera, light.noise, mobile);
  type Avenue = ReturnType<typeof import("./dongbei").avenue>;
  let approach: Avenue | undefined;
  let museum: ReturnType<typeof import("./museum").museum> | undefined;
  let terrain!: ReturnType<typeof land>;
  const grounds = new Map<ParkSurvey | undefined, ReturnType<typeof land>>();
  let street: Street | undefined, garden: Garden | undefined, trim: Sculta | undefined;
  let background: ReturnType<typeof import("./skyline").skyline> | undefined;
  let loadingSkyline = false;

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
        root.add(background.root);
        canvas.dataset.courts = "ready";
        invalidate();
      })
      .catch(() => {
        canvas.dataset.courts = "retry";
        retrySkyline = performance.now() + 5000;
        retryAt(retrySkyline);
      })
      .finally(() => (loadingSkyline = false));
  }
  let lastCheck = -Infinity,
    craftPending = false,
    furnished = false,
    teaPending = false;

  const attach = (g: T.Group) => {
    hangSigns(g);
    trim?.(g);
    invalidate();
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
    if (terrain) root.remove(terrain.landMesh, terrain.waterMesh);
    root.add(next.landMesh, next.waterMesh);
    terrain = next;
    invalidate();
  }
  function addDistricts([park, road, dongbei, collection]: Districts) {
    if (park && !garden) {
      garden = park.garden(light.material, leaf);
      root.add(garden.root);
      garden.root.children.forEach((o) => {
        if (o instanceof T.Group) attach(o);
      });
    }
    if (road && !street) {
      street = road.street(light.material, leaf);
      root.add(street.root);
    }
    if (dongbei && !approach) {
      approach = dongbei.avenue(light.material, leaf);
      root.add(approach.root);
    }
    if (collection && !museum) {
      museum = collection.museum(light.material, leaf, reflect);
      root.add(museum.root);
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
        invalidate();
      }
    }
    if (approach?.focus(p, attach)) invalidate();
    if (street?.focus(p, attach)) invalidate();
    if (garden) {
      // Keep a short overlap beyond the load boundary on Dongbei Street.
      // The museum's north wall occludes the pond, even from its front steps.
      const visible = p.x < -223 && (p.x > -533 || p.z < -1131);
      if (garden.root.visible !== visible) {
        garden.root.visible = visible;
        invalidate();
      }
      if (visible && garden.focus(p, attach, above())) invalidate();
    }
    showGround(
      garden?.root.visible ? garden.survey : museum?.root.visible ? museum.survey : undefined,
    );
  };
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
    retryTea = retryCraft = retryDistrict = retrySkyline = 0;
    lastCheck = -Infinity;
  });
  function stageTea(explicit = false) {
    if (furnished || !root.visible) return;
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
        root.add(group);
        furnished = true;
        invalidate();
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
        retryAt(retryTea);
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
          invalidate();
          stageTea();
        })
        .catch(() => {
          canvas.dataset.craft = "retry";
          retryCraft = nextRetry(craftFailures++);
          retryAt(retryCraft);
        })
        .finally(() => {
          craftPending = false;
        });
    }
    stageTea(explicit);
  }
  let loading = false,
    retryDistrict = 0;

  function update(now: number, settled: boolean) {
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
          invalidate();
        })
        .catch(() => {
          retryDistrict = performance.now() + 5500;
          retryAt(retryDistrict);
          ui.notice("区域加载失败，稍后重试");
        })
        .finally(() => {
          loading = false;
        });
    }
    refresh();
    if (settled || now - lastCheck > 800 || (!furnished && lastZone !== teaZone())) {
      lastCheck = now;
      stage();
    }
  }
  function draw(aerial: boolean, dirty: boolean) {
    light.ground.update(p, museum?.root.visible ? museum.shadow : garden?.shadow);
    light.update(camera.position, dirty);
    const glazing = !aerial && museum?.root.visible ? museum.glass?.(p) : undefined;
    reflect(terrain.waterMesh, clock.value, dirty, glazing);
  }
  return {
    addDistricts,
    draw,
    update,
    refresh,
    stage,
    show(visible: boolean) {
      root.visible = visible;
      if (!visible) resources.prioritize(teaFiles, "paused");
    },
    survey: () => garden?.survey,
    ready: (at = p) =>
      (!needsGarden(at) || !!garden) &&
      (!needsMuseum(at) || !!museum) &&
      (!onApproach(at) || !!approach) &&
      (!needsStreet(at) || !!street),
  };
}
