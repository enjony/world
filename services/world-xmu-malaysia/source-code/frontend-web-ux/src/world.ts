import type { Explorer } from "./player";
import { findPlace } from "./places";
import { onCampus, type Extension } from "./navigation";
import { parkingDetail } from "./street";
import { streetLights } from "./lamps";
import { downloads } from "./downloads";
import planting from "./assets/planting.bin?url&campus";
import { westernCampus } from "./west";
import { sports } from "./sports";
import { lake } from "./lake";
import { waterfront, waterfrontRanges } from "./waterfront";
import { bridge, island } from "./landform";
import { residences } from "./residences";
import { garden, plantContact } from "./trees";
import * as T from "three";
import { components, Model, type SurveyObserver } from "./kit";
import { modelSites } from "./model-sites";
import { mainHall, teachingHalls } from "./academic";
import { illumination, stoneMaterial, prepareFacades } from "./light";
import { entrance, monument, casting } from "./entry";
import { makeGround } from "./ground";
import {
  projection,
  azimuth,
  tilt,
  px,
  distance,
  statue,
  nearEntrance,
  type Point,
} from "./survey";

export type Eye = Point & { y: number; yaw: number; pitch: number; door?: number };
export type View = { u: number; v: number; zoom: number; turn: number; elevation: number };
export const mapDetail = 0.55;
export async function createWorld(
  canvas: HTMLCanvasElement,
  initial: "walk" | "map" | "detail" | "white" | "survey" = "survey",
  observe?: SurveyObserver,
  initialTrees = true,
) {
  const small = matchMedia("(pointer:coarse)").matches || innerWidth < 740;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
  });
  const gl = renderer.getContext();
  const canvasSamples = gl.getParameter(gl.SAMPLES) as number;
  const scene = new T.Scene();
  let wake = () => {};
  function redraw() {
    // A newly installed model also changes reflected geometry.
    light.invalidateReflections();
    wake();
  }
  const exterior = new T.Group();
  scene.add(exterior);
  const air = new T.Color(0xc7dfea),
    paper = new T.Color(0xe9ebe5);
  scene.background = air;
  const light = illumination(renderer, small);
  const material = stoneMaterial(light);
  const kit = components();
  const beds = downloads.read(planting);
  const detailed = initial === "detail" || initial === "survey";
  const starting =
    initial === "detail"
      ? undefined
      : initial === "white"
        ? light.materials.silhouettes(initialTrees)
        : light.materials.prepare(initial !== "walk", detailed, initialTrees);
  const survey = () => import("./map-finishes").then((m) => m.survey());
  const opening = initial === "map" || initial === "detail";
  // Resolve the surface and survey alongside the geometry. A failed detail
  // request leaves a usable overview and can be retried from the same view.
  const mapData =
    initial === "detail"
      ? Promise.all([survey(), light.materials.prepare(true, true, initialTrees)]).then(
          ([apply]) => ({ apply }),
          (error) => ({ error }),
        )
      : undefined;
  const blades = initial === "walk" ? import("./turf") : undefined;
  let lawn: ReturnType<typeof import("./turf").turf> | undefined;
  const crowns = initial === "walk" ? import("./shade-trees") : undefined;
  type Fringe = Awaited<ReturnType<typeof import("./surroundings").surroundings>>;
  let outskirts: Fringe | undefined, outerLoad: Promise<Fringe> | undefined;
  const region: Extension = {};
  function loadRegion() {
    return (outerLoad ??= import("./surroundings")
      .then(({ surroundings }) =>
        surroundings(parts, material, plants, small, sites.codes, () => {
          dirtyShadow = true;
          redraw();
        }),
      )
      .then((group) => {
        outskirts = group;
        exterior.add(group.root);
        land.join(group.board);
        region.clear = group.clear;
        dirtyShadow = true;
        redraw();
        return group;
      })
      .catch((error) => {
        outerLoad = undefined;
        throw error;
      }));
  }
  function atEdge(p: Eye) {
    // The opening walk faces into the university. Do not fetch a whole
    // street behind the visitor. Side and rear safety margins still load
    // collision geometry before one can back across the outer kerb.
    if (p.y > 46 || !onCampus(p.x, p.z)) return true;
    for (const angle of [0, -0.98, 0.98, -1.95, 1.95, Math.PI]) {
      const reach = Math.abs(angle) < 1 ? 88 : 16;
      if (!onCampus(p.x - reach * Math.sin(p.yaw + angle), p.z - reach * Math.cos(p.yaw + angle)))
        return true;
    }
    return false;
  }
  async function prepareRegion(p: Point, view: View | null = null, selection = "") {
    const section = await loadRegion();
    await section.prepare(p, view, selection);
  }
  const glass = initial === "walk" ? import("./reflections") : undefined;
  const desktop = initial === "walk" && !small ? import("./ambient") : undefined;
  const walk = new T.PerspectiveCamera(65, 1, 0.085, 2500);
  let compose: ReturnType<typeof import("./ambient").ambientPass> | undefined;
  let portals: ReturnType<typeof import("./reflections").entrances> | undefined;
  let groundReady = false;
  let sculpture: T.Group | undefined,
    high = false,
    dirtyShadow = false;
  const sites = modelSites(observe);
  const atlas = {
    white: initial === "white",
    trees: initialTrees,
    selection: "",
    codes: sites.codes,
    get blocks() {
      return outskirts?.blocks;
    },
    get neighbouring() {
      return outskirts?.views ?? [];
    },
    get casting() {
      return sculpture;
    },
  };
  let indexed = false;
  const loading = new Map<boolean, Promise<void>>();
  function installSculpture(full: boolean) {
    const fine = full || typeof casting === "string";
    if (high || (sculpture && !fine)) return;
    if (!loading.has(fine)) {
      const next = monument(material, !fine)
        .then((result) => {
          if (high) {
            release(result);
            return;
          }
          if (sculpture) release(sculpture);
          sculpture = result;
          high = fine;
          if (indexed) sites.markCasting(result);
          exterior.add(result);
          dirtyShadow = true;
        })
        .finally(() => {
          loading.delete(fine);
          redraw();
        });
      loading.set(fine, next);
    }
    return loading.get(fine);
  }
  function release(group: T.Group) {
    group.removeFromParent();
    group.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
  }
  function near(eye: Eye) {
    return Math.hypot(distance(eye, statue), eye.y) < 112;
  }
  let decoration: ReturnType<typeof import("./memorial").memorial> | undefined;
  let hall: ReturnType<typeof import("./foyer").entranceHall> | undefined;
  let preparingHall: Promise<void> | undefined;
  function prepareHall() {
    if (hall) return;
    return (preparingHall ??= import("./foyer")
      .then(({ entranceHall }) => {
        const shell = buildings.root.getObjectByName("A3 shell");
        if (!(shell instanceof T.Mesh)) throw Error("Missing A3 shell");
        hall = entranceHall(parts, light, small, shell);
        scene.add(hall.group);
      })
      .finally(() => {
        preparingHall = undefined;
        redraw();
      }));
  }
  let pending: Promise<void> | undefined;
  function approach(eye: Eye) {
    if (decoration || !near(eye)) return;
    return (pending ??= import("./memorial")
      .then(({ memorial, coralShrub }) => {
        decoration = memorial(light, small, plants.shader);
        plants.dressBed(coralShrub());
        exterior.add(decoration.group);
        land.mesh.material.uniforms.uStones!.value = 1;
        dirtyShadow = true;
      })
      .finally(() => {
        pending = undefined;
        redraw();
      }));
  }
  let shore: ReturnType<typeof import("./waterfront-detail").waterfrontDetail> | undefined;
  let shoreLoad: Promise<void> | undefined;
  const range = waterfrontRanges(small);
  let shoreFailed = false;
  function approachWater(eye: Eye) {
    if (shore || shoreFailed) return;
    const within = (p: Point, r: number) =>
      (eye.x - p.x) ** 2 + eye.y ** 2 + (eye.z - p.z) ** 2 < r * r;
    if (!within(island, range.glass) && !within(bridge, range.guide)) return;
    return (shoreLoad ??= import("./waterfront-detail")
      .then(({ waterfrontDetail }) => {
        shore = waterfrontDetail(light, small);
        exterior.add(shore.group);
      })
      .catch(() => {
        shoreFailed = true;
      })
      .finally(() => {
        shoreLoad = undefined;
        redraw();
      }));
  }
  let sector = "";
  let lastHint = "",
    retryAfter = 0;
  function stream(eye: Eye, changing = false) {
    if (!outskirts && !outerLoad && atEdge(eye) && performance.now() > retryAfter)
      void loadRegion().catch(() => {
        retryAfter = performance.now() + 10000;
      });
    void approachWater(eye);
    portals?.approach(eye);
    const next =
      eye.y > 70
        ? "sky"
        : nearEntrance(eye)
          ? near(eye)
            ? "entrance"
            : "rear"
          : !small && Math.hypot(distance(eye, statue), eye.y) < 14
            ? "portrait"
            : near(eye)
              ? "avenue"
              : "campus";
    const block = outskirts ? Math.floor(eye.x / 80) + "," + Math.floor(eye.z / 80) : "";
    if (next === sector && !changing && lastHint === block) return;
    lastHint = block;
    sector = next;
    const close = next === "avenue" || next === "portrait" || next === "entrance";
    if (next === "entrance" || next === "rear") void prepareHall()?.catch(() => {});
    if (close) {
      void installSculpture(next === "portrait")?.catch(() => {});
      void approach(eye)?.catch(() => {});
    }
    const hints = light.materials.nearby(close, next === "sky");
    if (close && !small) hints.unshift(casting);
    const neighbor = outskirts?.hint(eye);
    if (neighbor) hints.push(neighbor);
    function refine() {
      light.materials.refresh(wake);
      if (close && downloads.has(casting)) void installSculpture(true)?.catch(() => {});
    }
    downloads.nearby(hints, refine);
    refine();
  }
  function prepareMirrors(m: typeof import("./reflections")) {
    if (waves) return;
    prepareFacades(material, m.walkFacades);
    waves = m.lakeReflection(light, water, small);
  }
  async function prepareWalk(eye: Eye) {
    const post =
      small || compose
        ? undefined
        : (desktop ?? import("./ambient")).then((module) => {
            compose ??= module.ambientPass(renderer, walk);
          });
    const entry = portals
      ? portals.approach(eye)
      : (glass ?? import("./reflections")).then((m) => {
          prepareMirrors(m);
          portals ??= m.entrances(light, small, parts, buildings.root, exterior, () => redraw());
          return portals.approach(eye);
        });
    const grass = lawn
      ? undefined
      : (blades ?? import("./turf")).then(({ turf }) => {
          if (lawn) return;
          lawn = turf(light, land, small);
          exterior.add(lawn.group);
        });
    const vegetation = (crowns ?? import("./shade-trees")).then((m) => {
      plants.prepare(m);
    });
    await Promise.all([
      post,
      entry,
      grass,
      vegetation,
      atEdge(eye) ? prepareRegion(eye) : undefined,
      approachWater(eye),
      approach(eye),
      light.materials.prepare(false),
      near(eye) ? installSculpture(false) : undefined,
      nearEntrance(eye) ? prepareHall() : undefined,
    ]);
    groundReady = true;
  }

  const water = lake(light);
  let waves: ReturnType<typeof import("./reflections").lakeReflection> | undefined;
  const land = makeGround(light, small);
  const model = new Model(sites.record);
  model.site("A3");
  mainHall(model);
  teachingHalls(model);
  model.site("gate");
  entrance(model);
  residences(model);
  waterfront(model);
  sports(model);
  westernCampus(model);
  model.site();
  parkingDetail(model);
  streetLights(model);
  const [parts, data, plan] = await Promise.all([
    kit,
    mapData,
    beds,
    starting,
    opening || initial === "white" ? installSculpture(false) : undefined,
    desktop,
  ]);
  const plants = garden(light, plan, small);
  const buildings = model.build(parts, material);
  let finishes: Promise<void> | undefined;
  let surveyed = false,
    openingSurvey = data;
  async function prepareMap(zoom: number, white = false, view?: View) {
    sector = "";
    downloads.nearby([]);
    // Diagnostic layers inspect the walking materials even from above.
    if (!white && !lawn && light.uniforms.uLayer.value !== 0) {
      const [ground, mirrors] = await Promise.all([import("./turf"), import("./reflections")]);
      land.prepareWalk(ground.walkSurface);
      prepareMirrors(mirrors);
    }
    if (!indexed) {
      sites.attach(buildings.root);
      if (sculpture) sites.markCasting(sculpture);
      indexed = true;
    }
    const bronze = Promise.all([
      installSculpture(false),
      view ? prepareRegion(statue, view, atlas.selection) : undefined,
    ]);
    if (white) return Promise.all([light.materials.silhouettes(atlas.trees), bronze]);
    if (zoom >= mapDetail && openingSurvey && "error" in openingSurvey) {
      const failure = openingSurvey.error;
      openingSurvey = undefined;
      return Promise.all([bronze, Promise.reject(failure)]);
    }
    const surface = light.materials.prepare(true, zoom >= mapDetail, atlas.trees);
    // A single cladding bay is smaller than a pixel at the campus overview.
    // Both views use the same complete solids and road plan at all scales.
    if (zoom < mapDetail) return Promise.all([surface, bronze]);
    const map = (finishes ??= (async () => {
      const apply =
        openingSurvey && "apply" in openingSurvey ? openingSurvey.apply : await survey();
      openingSurvey = undefined;
      const { cladding, parcels } = apply(buildings.root);
      light.uniforms.uCladding.value = cladding;
      light.uniforms.uParcels.value = parcels;
      surveyed = true;
    })().catch((error) => {
      finishes = undefined;
      throw error;
    }));
    return Promise.all([map, surface, bronze]);
  }

  land.mesh.material.uniforms.uContact!.value = plantContact(plants.plants);
  exterior.add(water, light.sky, land.mesh, buildings.root, plants.root);

  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, -1800, 4700);
  let ratio = 1;
  function resize() {
    ratio = Math.min(
      devicePixelRatio,
      small ? 1.25 : 1.65,
      Math.sqrt((small ? 1150000 : 3500000) / (innerWidth * innerHeight)),
    );
    ratio = Math.max(1, ratio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    walk.aspect = innerWidth / innerHeight;
    walk.fov = walk.aspect < 1 ? 76 : 65;
    walk.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);
  let bike: ReturnType<typeof import("./bicycle").bicycle> | undefined;
  let loadingBike: Promise<void> | undefined,
    failedMount = false;
  let third:
    | {
        camera: import("./follow").FollowCamera;
        model: ReturnType<typeof import("./traveller").traveller>;
      }
    | undefined;
  async function prepareThirdPerson() {
    if (third) return;
    const { traveller, FollowCamera } = await import("./traveller");
    if (third) return;
    const model = traveller(material, small);
    scene.add(model.group);
    model.group.visible = false;
    third = { camera: new FollowCamera(), model };
  }
  let lastSetup = -Infinity;
  function render(
    eye: Eye,
    view: View | null,
    now: number,
    dusk: number,
    actor?: Explorer,
    waterOnly = false,
  ) {
    const rider = actor?.ride === "bike" ? actor : undefined;
    light.uniforms.uTime.value = now;
    // The still lake, grass and leaves move in their shaders. Reuse camera,
    // transforms and visibility between the usual 5 Hz mirror refreshes.
    // A bicycle has moving parts even as the rider settles to a stop.
    if (waterOnly && !rider && now - lastSetup < 0.2) {
      scene.matrixWorldAutoUpdate = false;
      try {
        draw(walk, dusk);
      } finally {
        scene.matrixWorldAutoUpdate = true;
      }
      return;
    }
    lastSetup = now;
    // Exclude the rider from the cached shadow and all reflection passes.
    if (bike) bike.group.visible = false;
    if (third) third.model.group.visible = false;
    const follow = actor?.thirdPerson && !view ? third?.camera : undefined;
    if (actor && !follow) third?.camera.reset();
    const origin = eye;
    if (follow && actor) eye = follow.follow(actor, now, walk.aspect);
    if (!rider) failedMount = false;
    const cam = view ? ortho : walk;
    if (view) {
      const a = azimuth + view.turn,
        t = tilt + view.elevation;
      const point = projection(view.turn, view.elevation).ground(view.u, view.v);
      ortho.position.set(
        point.x + 1400 * Math.sin(a) * Math.cos(t),
        1400 * Math.sin(t),
        point.z + 1400 * Math.cos(a) * Math.cos(t),
      );
      // At a vertical view the default up vector is parallel to the viewing
      // direction. Set both axes explicitly to retain the map's heading.
      if (view.elevation === 0) ortho.up.set(0, 1, 0);
      else ortho.up.set(-Math.sin(a) * Math.sin(t), Math.cos(t), -Math.cos(a) * Math.sin(t));
      ortho.lookAt(point.x, 0, point.z);
      ortho.right = innerWidth / (2 * px * view.zoom);
      ortho.left = -ortho.right;
      ortho.top = innerHeight / (2 * px * view.zoom);
      ortho.bottom = -ortho.top;
      ortho.updateProjectionMatrix();
    } else {
      walk.position.set(eye.x, eye.y, eye.z);
      walk.rotation.set(eye.pitch, eye.yaw, 0, "YXZ");
    }
    cam.updateMatrixWorld();
    exterior.visible = true;

    light.uniforms.uMap.value = view ? 1 : 0;
    const white = !!view && atlas.white;
    const trees = !view || (atlas.trees && light.materials.treesReady(white));
    if (outskirts) {
      outskirts.update(view ? ortho.position : walk.position, view, atlas.selection, trees);
      canvas.dataset.sites = outskirts.detailed;
      canvas.dataset.near = outskirts.active;
    }
    if (plants.root.visible !== trees) {
      plants.root.visible = trees;
      dirtyShadow = true;
    }
    scene.background = white ? paper : air;
    light.uniforms.uWhite.value = Number(white);
    land.mesh.material.uniforms.uTrees!.value = Number(trees);
    const coverage =
      surveyed && view && !white ? T.MathUtils.smoothstep(view.zoom, mapDetail, 0.84) : 0;
    // A land-use sample spans 75 cm. As it resolves into several
    // pixels fall back to the continuous paths under the tree canopy.
    const parcel = view ? 0.75 * px * view.zoom * Math.sqrt(Math.sin(tilt + view.elevation)) : 0;
    light.uniforms.uSurvey.value = coverage;
    land.mesh.material.uniforms.uParcelDetail!.value = T.MathUtils.smoothstep(parcel, 2.25, 5);
    // The colour survey samples groups of windows. As each metre takes
    // up more pixels, resolve the mullions and the glass independently.
    light.uniforms.uCoating.value = view
      ? coverage * (1 - 0.93 * T.MathUtils.smoothstep(px * view.zoom, 3.45, 8.5))
      : 0;
    // Keep the detailed storefronts visible in the coloured atlas. The
    // gold pin marks the selection. The study retains the full site tint.
    light.uniforms.uSelected.value =
      view && (white || findPlace(atlas.selection)?.category !== "建筑")
        ? Math.max(0, atlas.codes.indexOf(atlas.selection))
        : 0;
    light.uniforms.uNight.value = dusk;
    light.sky.visible = !view;
    decoration?.update(cam.position, !!view);
    hall?.reset();
    buildings.update(cam.position, small, !!view);
    plants.update(cam.position, !!view);
    portals?.reset();
    if (lawn) lawn.group.visible = false;
    if (shore) shore.group.visible = false;
    water.visible = false;
    // The shadow and mirror targets have one sample per pixel.
    plants.multisample(false);
    light.shadows(scene, buildings.root, cam.position, !!view, dirtyShadow);
    dirtyShadow = false;
    water.visible = true;
    if (!view) {
      if (hall?.enclosed(walk)) exterior.visible = false;
      if (exterior.visible) {
        land.detailAt(walk.position);
        shore?.update(walk.position);
        waves?.reflect(renderer, scene, walk, now);
      }
      hall?.update(walk.position, eye.door ?? 0);
      portals?.reflect(renderer, scene, walk, now);
      portals?.show(eye);
      if (hall?.group.visible) hall.reflect(renderer, scene, walk, now, exterior);
      if (exterior.visible) lawn?.update(walk);
    }
    const layer = light.uniforms.uLayer.value;
    if (rider && !view && layer === 0) {
      if (bike) bike.update(origin, rider, now);
      else if (!failedMount)
        loadingBike ??= import("./bicycle")
          .then((m) => {
            bike = m.bicycle(material, small);
            scene.add(bike.group);
          })
          .catch(() => {
            failedMount = true;
          })
          .finally(() => {
            loadingBike = undefined;
            redraw();
          });
    }
    if (third && follow?.visible && actor && layer === 0 && (!rider || bike))
      third.model.update(actor, rider ? bike : undefined);
    const camera = view ? "map" : third?.model.group.visible ? "third" : "first";
    if (canvas.dataset.camera !== camera) canvas.dataset.camera = camera;
    draw(cam, dusk);
  }
  function draw(cam: T.Camera, dusk: number) {
    const layer = light.uniforms.uLayer.value;
    const ambient = cam === walk && (layer === 0 || layer === 6) ? compose : undefined;
    if (cam === walk)
      plants.multisample((ambient ? renderer.capabilities.maxSamples : canvasSamples) > 1);
    if (ambient) {
      light.uniforms.uPost.value = 1;
      try {
        ambient(scene, dusk, layer === 6);
      } finally {
        light.uniforms.uPost.value = 0;
      }
    } else renderer.render(scene, cam);
  }
  if (initial === "survey") await installSculpture(false);
  return {
    obstacles: plants.obstacles,
    region,
    loadRegion,
    prepareRegion,
    atlas,
    prepareMap,
    prepareWalk,
    prepareHall,
    get hallPlan() {
      return hall?.hallPlan;
    },
    prepareThirdPerson,
    get following() {
      return third?.camera.settling ?? false;
    },
    get groundReady() {
      return groundReady;
    },
    onChange(callback: () => void) {
      wake = callback;
    },
    get ripples() {
      return exterior.visible && !!waves?.nearby;
    },
    get statueState() {
      return sculpture ? "ready" : loading.size ? "loading" : "absent";
    },
    stream,
    render,
    light,
    renderer,
    walk,
    ortho,
    buildings,
    land,
    scene,
    small,
  };
}
