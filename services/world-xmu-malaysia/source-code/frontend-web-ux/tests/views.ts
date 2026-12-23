import { measureRun } from "./timing";
import * as T from "three";
import { createWorld, type Eye } from "../src/world";
import { support } from "../src/landform";
import { findPlace } from "../src/places";
import { local, start } from "../src/survey";
import { courts, track } from "../src/districts";

// These vertical views expose distances without foreshortening. Look
// across the middle of the sprint straight, accounting for its shear.
const markings = {
  field: { ...track, y: 21 },
  court: { ...courts[0]!, y: 4.4 },
  track: {
    ...local(track, 0.1 - 0.05 * 35.635, 35.635 - 0.1),
    y: 5.6,
    yaw: track.yaw + Math.PI / 2,
  },
};

// This separate Vite fixture is never reachable in the published client. Every
// capture calls the same renderer and camera used by a player on the ground.
async function study() {
  const canvas = document.querySelector("canvas")!;
  const game = await createWorld(canvas, "walk");
  const { renderer, scene, walk, buildings, light } = game;
  if (location.search === "?routes")
    return async () => (await import("./routes")).checkRoutes(game.obstacles);
  const gl = renderer.getContext();
  const gpu = gl.getExtension("WEBGL_debug_renderer_info");
  const passes: { pass: string; triangles: number; calls: number; target: number[] }[] = [];
  const batches: Record<string, number> = {};
  renderer.info.autoReset = false;
  if (location.search === "?timing")
    return (options: { code: string }) => measureRun(game, options.code);
  // Include late-loaded geometry and split instanced batches. A traversal
  // before prepareWalk misses the foyer, foreground grass and some trees.
  const draw = renderer.renderBufferDirect.bind(renderer);
  renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    const before = renderer.info.render.triangles;
    draw(camera, scene, geometry, material, object, group);
    if (camera !== walk) return;
    const key = object.name.split("/")[0] || "other";
    batches[key] = (batches[key] ?? 0) + renderer.info.render.triangles - before;
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (s, c) => {
    const target = renderer.getRenderTarget();
    const info = renderer.info.render;
    const { triangles, calls } = info;
    render(s, c);
    passes.push({
      pass:
        s === buildings.root
          ? "distant shadow"
          : s !== scene
            ? "compose"
            : c === walk
              ? "walk"
              : c instanceof T.OrthographicCamera
                ? "shadow"
                : c.name || "mirror",
      calls: info.calls - calls,
      triangles: info.triangles - triangles,
      target: target
        ? [target.width, target.height, target.samples]
        : [canvas.width, canvas.height, 0],
    });
  };
  const shell = buildings.root.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  const playFov = walk.fov;
  async function frame(options: {
    markings?: keyof typeof markings;
    code?: string;
    stand?: number;
    orbit?: number;
    altitude?: number;
    pitch?: number;
    eye?: Eye;
    layer?: number;
    time?: number;
    dark?: number;
    shift?: number;
    hfov?: number;
    rays?: [number, number][];
  }) {
    const stop = options.code ? findPlace(options.code) : undefined;
    const spawn = options.code ? stop?.spawn : start;
    const yaw = (stop?.spawn.yaw ?? 0) + ((options.orbit ?? 0) * Math.PI) / 180;
    const place =
      stop && options.stand
        ? {
            yaw,
            x: stop.target.x + Math.sin(yaw) * options.stand,
            z: stop.target.z + Math.cos(yaw) * options.stand,
            pitch: options.pitch ?? stop.spawn.pitch,
          }
        : spawn;
    if (!place && !options.eye) throw Error("Unknown place " + options.code);
    const overhead = options.markings ? markings[options.markings] : undefined;
    const eye = overhead
      ? { x: overhead.x, y: overhead.y, z: overhead.z, yaw: overhead.yaw, pitch: -Math.PI / 2 }
      : (options.eye ?? {
          ...place!,
          y: options.altitude ?? support(place!.x, place!.z) + 1.69,
        });
    const layer = options.layer ?? 0;
    await game.prepareWalk(eye);
    walk.fov = options.hfov
      ? (Math.atan(Math.tan((options.hfov * Math.PI) / 360) / walk.aspect) * 360) / Math.PI
      : playFov;
    if (walk.view?.enabled) walk.clearViewOffset();
    const pitch = options.pitch ?? eye.pitch;
    const horizontal = Math.cos(pitch);
    // Near the vertical, yaw rotates the frame instead of shifting the
    // subject. Move the frustum for both custom and survey cameras by the
    // requested CSS pixel distance instead, including at the corners.
    const shiftLens = Math.abs(horizontal) < 0.1;
    if (shiftLens && options.shift)
      walk.setViewOffset(innerWidth, innerHeight, options.shift, 0, innerWidth, innerHeight);
    walk.updateProjectionMatrix();
    const step = (2 * Math.tan((walk.fov * Math.PI) / 360)) / innerHeight;
    const camera = {
      ...eye,
      pitch,
      yaw: shiftLens ? eye.yaw : eye.yaw + ((options.shift ?? 0) * step) / horizontal,
    };
    shell.material.side = layer === 2 || layer === 3 ? T.FrontSide : T.DoubleSide;
    light.uniforms.uLayer.value = layer;
    renderer.info.reset();
    passes.length = 0;
    for (const key in batches) delete batches[key];
    game.render(camera, null, options.time ?? 0, options.dark ?? 0);
    // Every final image must cover the page, including raw and phone views
    // with no desktop composition pass. Read before browser compositing.
    const width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight;
    const rgba = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    let minAlpha = 255;
    for (let i = 3; i < rgba.length; i += 4) minAlpha = Math.min(minAlpha, rgba[i]!);
    const visits = [...passes];
    const total = Object.values(batches).reduce((sum, n) => sum + n, 0);
    if (total !== visits.find((v) => v.pass === "walk")?.triangles)
      throw Error("Incomplete geometry accounting");
    const stats = { ...renderer.info.memory, programs: renderer.info.programs?.length };
    const geometry = new Set<T.BufferGeometry>();
    const materials = new Set<T.Material>();
    const visible: T.Mesh[] = [];
    scene.traverseVisible((o) => {
      if (!(o instanceof T.Mesh) || o === light.sky) return;
      visible.push(o);
      geometry.add(o.geometry);
      materials.add(o.material);
    });
    const ray = new T.Raycaster();
    const hits = (options.rays ?? []).map(([x, y]) => {
      ray.setFromCamera(new T.Vector2(2 * x - 1, 1 - 2 * y), walk);
      const hit = ray.intersectObjects(visible, false)[0];
      if (!hit) return null;
      return { x, y, mesh: hit.object.name, instance: hit.instanceId, point: hit.point.toArray() };
    });
    const entry = scene.getObjectByName("A3 public foyer");
    return {
      camera,
      layer,
      minAlpha,
      samples: gl.getParameter(gl.SAMPLES),
      hits,
      visits,
      batches,
      stats,
      foyerVisible: entry?.visible ?? false,
      solids: buildings.solids,
      materials: materials.size,
      visibleGeometries: geometry.size,
      ratio: renderer.getPixelRatio(),
      fov: walk.fov,
      device: game.small ? "compact" : "desktop",
      gpu: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
      timer: !!gl.getExtension("EXT_disjoint_timer_query_webgl2"),
    };
  }
  return frame;
}
Object.assign(window, { study: study() });
