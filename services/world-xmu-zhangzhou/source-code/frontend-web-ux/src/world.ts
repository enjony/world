import { groundSite, type Site } from "./landmark-sites";
import { LandmarkStream } from "./landmark-stream";
import { hideOwners } from "./instance-filter";
import { nearSports } from "./sports-sites";
import { plantings } from "./plantings";
import { canPrefetch, resources } from "./resources";
import relief from "./assets/relief.bin?url&chunks";
import * as T from "three";
import { architecture } from "./architecture";
import { daylight, solids } from "./daylight";
import { readKit } from "./kit";
import { decode, Land } from "./land";
import { ground, px, nearArcade } from "./survey";
import dataUrl from "./assets/land.bin?url&chunks";

export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number; fov: number };
export type Chart = { u: number; v: number; scale: number };
export const startView: Eye = { x: 0, y: 1.68, z: 175.4, yaw: 0, pitch: 0.335, fov: 52.8 };
export const bird: Chart = { u: 4670, v: 4190, scale: 0.17 };
export type View = Eye | Chart;
export const isMap = (view: View): view is Chart => "u" in view;

export async function createWorld(
  canvas: HTMLCanvasElement,
  small: boolean,
  seed = 517,
  antialias = !small,
  invalidate: () => void = () => {},
  startWalking = false,
) {
  const loading = Promise.all([
    readKit(),
    resources.read(dataUrl).then((data) => new Land(decode(data))),
  ]);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias,
    powerPreference: "default",
    alpha: false,
  });
  renderer.setClearColor(0xeae5db);
  const scene = new T.Scene();
  const perspective = new T.PerspectiveCamera(57, 1, 0.075, 5400);
  const chart = new T.OrthographicCamera(-1, 1, 1, -1, 10, 7800);
  const eye = new T.Vector3(),
    focus = new T.Vector3();
  const light = daylight(renderer, scene, small);
  const landmarks = new LandmarkStream(light.uniforms, small);
  let lastSite: Site | undefined;
  let activeSite: Site | undefined;
  const inspect = new URLSearchParams(location.search).has("inspect");
  let sheet: T.Mesh | undefined;
  let pending: Promise<void> | undefined;
  function prepareMap() {
    return (pending ??= Promise.all([
      import("./chart").then(({ chartGround }) => chartGround(light.uniforms, buildings.panels)),
      light.prepare(true),
    ])
      .then(([mesh]) => {
        sheet = mesh;
        sheet.visible = false;
        scene.add(mesh);
      })
      .catch((error) => {
        pending = undefined;
        throw error;
      }));
  }
  // Load the requested walking route in parallel with the shared kit.
  // Neither campus entrance needs the walking modules or their textures.
  function walkAssets() {
    return Promise.all([
      import("./walk"),
      small ? undefined : import("./contact"),
      resources.read(relief),
      light.prepare(false),
    ]);
  }
  const shared = loading.then(([kit, land]) => {
    const structure = solids(light.uniforms);
    const buildings = architecture().build(kit, structure);
    scene.add(buildings.root);
    return { kit, land, structure, buildings, trees: plantings(land, seed) };
  });
  const [{ kit, land, structure, buildings, trees }, initial] = await Promise.all([
    shared,
    startWalking ? walkAssets() : undefined,
  ]);
  let walk: ReturnType<(typeof import("./walk"))["buildWalk"]> | undefined;
  let windows: ReturnType<(typeof import("./contact"))["reflectionPass"]> | undefined;
  let contact: ReturnType<(typeof import("./contact"))["contactPass"]> | undefined;
  let starting: Promise<void> | undefined;
  function prepareWalk() {
    return (starting ??= (initial ? Promise.resolve(initial) : walkAssets())
      .then(([{ buildWalk }, effects, terrain]) => {
        if (effects) {
          contact = effects.contactPass(renderer);
          if (renderer.extensions.has("EXT_color_buffer_float"))
            windows = effects.reflectionPass(renderer, light.uniforms);
        }
        walk = buildWalk(scene, land, trees, light.uniforms, small, kit, structure, terrain);
        light.refresh();
        invalidate();
      })
      .catch((error) => {
        starting = undefined;
        throw error;
      }));
  }
  let refining = false;
  function nearby() {
    if (canPrefetch() && walk && !refining) {
      refining = true;
      void light
        .refine(invalidate)
        .then((updated) => {
          if (updated) invalidate();
        })
        .catch(() => {
          refining = false;
        });
    }
  }
  let lotus: ReturnType<(typeof import("./lotus"))["pond"]> | undefined;
  let loadingPond: Promise<void> | undefined;
  function preparePond() {
    return (loadingPond ??= import("./lotus")
      .then(({ pond }) => {
        lotus = pond(land, light.uniforms, small);
        lotus.root.visible = false;
        scene.add(lotus.root);
        light.refresh();
        invalidate();
      })
      .catch((error) => {
        loadingPond = undefined;
        throw error;
      }));
  }
  let sports: T.Group | undefined;
  let loadingSports: Promise<void> | undefined;
  function prepareSports() {
    return (loadingSports ??= import("./recreation")
      .then(({ recreation }) => {
        sports = recreation(kit, structure);
        sports.visible = false;
        scene.add(sports);
        light.refresh();
        invalidate();
      })
      .catch((error) => {
        loadingSports = undefined;
        throw error;
      }));
  }
  let gallery: T.Group | undefined;
  let gloss: ReturnType<(typeof import("./polished-stone"))["galleryFloor"]> | undefined;
  let loadingGallery: Promise<void> | undefined;
  function prepareGallery() {
    return (loadingGallery ??= Promise.all([
      import("./exhibits"),
      small ? undefined : import("./polished-stone"),
    ])
      .then(([{ exhibits }, floor]) => {
        gallery = exhibits();
        gallery.visible = false;
        scene.add(gallery);
        if (floor) {
          gloss = floor.galleryFloor(light.uniforms);
          scene.add(gloss.plane);
        }
        invalidate();
      })
      .catch((error) => {
        loadingGallery = undefined;
        throw error;
      }));
  }
  let retryAt = 0,
    sportsRetry = 0,
    galleryRetry = 0;
  const clay = new T.MeshStandardMaterial({ color: 0xb9b9b9, roughness: 0.94, side: T.FrontSide });
  // The override material inherits InstancedMesh colors unless the per-vertex
  // tint is bypassed. Keep the light and shadow passes for structural reviews.
  clay.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "");
  };
  let width = 1,
    height = 1,
    density = 1,
    currentRatio = 0;
  function resolution(moving: boolean) {
    // Expensive contact shading and multisampling scale with pixel count.
    // Only cap the moving view. The final frame, atlas and photos stay sharp.
    const pixels = small ? (moving ? 630000 : 935000) : moving ? 1485000 : 3456000;
    const ratio = Math.min(density, Math.sqrt(pixels / (width * height)));
    if (ratio !== currentRatio) {
      renderer.setDrawingBufferSize(width, height, ratio);
      currentRatio = ratio;
    }
  }
  function resize(w: number, h: number, dpr: number) {
    width = w;
    height = h;
    density = dpr;
    currentRatio = 0;
    resolution(false);
    perspective.aspect = w / h;
  }
  function draw(
    frame: View,
    time: number,
    dusk: number,
    layer = "scene",
    moving = false,
    rate: 30 | 60 = 30,
  ) {
    resolution(moving && rate === 30);
    let camera: T.Camera;
    const plan = isMap(frame);
    if (!plan && !moving) light.settle();
    if (plan) {
      const { x, z } = ground(frame.u, frame.v);
      const w = width / (px * frame.scale * 2),
        h = height / (px * frame.scale * 2);
      Object.assign(chart, { left: -w, top: h, right: w, bottom: -h });
      chart.position.set(x - 2050, 2050, z + 2050);
      chart.lookAt(x, 0, z);
      chart.updateProjectionMatrix();
      eye.set(x, 0, z);
      camera = chart;
    } else {
      eye.set(frame.x, frame.y, frame.z);
      perspective.position.copy(eye);
      perspective.rotation.set(frame.pitch, -frame.yaw, 0, "YXZ");
      perspective.fov = frame.fov;
      perspective.updateProjectionMatrix();
      camera = perspective;
    }
    light.uniforms.inspectLayer.value =
      layer === "base"
        ? 1
        : layer === "shell"
          ? 2
          : layer === "survey"
            ? 3
            : layer === "panels"
              ? 4
              : 0;
    const diagnostic = layer === "survey" || layer === "panels";
    // The survey drawing uses the original per-panel lookup. Leave it
    // untouched, including during an in-flight close-up download.
    lastSite =
      !plan && ["scene", "unfiltered", "clay", "contact"].includes(layer)
        ? groundSite(frame, lastSite)
        : undefined;
    const fine = landmarks.show(scene, lastSite, invalidate);
    const visible = fine ? lastSite : undefined;
    if (visible !== activeSite) {
      hideOwners(buildings.root.children, new Set(visible?.owners));
      activeSite = visible;
      light.refresh();
    }
    if (inspect) canvas.dataset.detail = visible?.id ?? "";
    light.update(eye, time, plan ? 0 : dusk, plan);
    scene.overrideMaterial = layer === "clay" ? clay : null;
    if (plan) {
      focus.set(eye.x, 0, eye.z);
    } else {
      camera
        .getWorldDirection(focus)
        .multiplyScalar(Math.min(100, Math.max(0, eye.y - 3)))
        .add(eye);
    }
    buildings.update(focus, small, plan);
    renderer.setClearColor(diagnostic ? 0 : 0xeae5db);
    if (sheet) sheet.visible = plan && !diagnostic;
    if (walk) walk.update(eye, camera, plan, time, layer, activeSite);
    const byGallery = !plan && nearArcade(eye);
    if (gallery) gallery.visible = byGallery;
    else if (byGallery && !loadingGallery && time > galleryRetry) {
      void prepareGallery().catch(() => {
        galleryRetry = time + 15;
      });
    }
    gloss?.update(
      eye,
      byGallery && (layer === "scene" || layer === "unfiltered" || layer === "contact"),
    );
    const byField = !plan && nearSports(eye);
    if (sports) sports.visible = byField;
    else if (byField && !loadingSports && time > sportsRetry) {
      void prepareSports().catch(() => {
        sportsRetry = time + 15;
      });
    }
    const pondDistance = plan ? Infinity : Math.hypot(eye.x + 75, eye.z + 229, eye.y);
    if (lotus) lotus.update(pondDistance, eye);
    else if (!loadingPond && pondDistance < 231 && time > retryAt) {
      void preparePond().catch(() => {
        retryAt = time + 15;
      });
    }
    windows?.(
      scene,
      perspective,
      !plan && (layer === "scene" || layer === "unfiltered") && !gloss?.plane.visible,
    );
    if (!plan && contact && (layer === "scene" || layer === "contact"))
      contact(scene, perspective, layer === "contact");
    else renderer.render(scene, camera);
  }
  return {
    scene,
    renderer,
    resolution,
    structures: buildings.root,
    landmarks,
    perspective,
    resize,
    draw,
    land,
    prepareEvening: () => light.prepareEvening().then(invalidate),
    prepareMap,
    preparePond,
    prepareSports,
    prepareGallery,
    trees,
    prepareWalk,
    nearby,
    total: buildings.total,
    panels: buildings.panels,
    info: renderer.info,
    refresh: light.refresh,
  };
}
export type World = Awaited<ReturnType<typeof createWorld>>;
