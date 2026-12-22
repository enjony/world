import { expect, test } from "bun:test";
import * as T from "three";
import { loadDistrictShaders, sceneDraw } from "../src/pages/home/draw-scene";

test("compile once for the first visible meshes without moving or reparenting them", () => {
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 40);
  camera.position.set(90, 3, 15);
  const scene = new T.Scene(),
    group = new T.Group(),
    hidden = new T.Group();
  hidden.visible = false;
  group.position.set(90, 3, 0);
  const visible = new T.Mesh(new T.BoxGeometry());
  const behind = visible.clone(),
    uncullable = visible.clone();
  behind.position.z = 30;
  uncullable.position.z = 30;
  uncullable.frustumCulled = false;
  hidden.add(visible.clone());
  group.add(visible, behind, uncullable, hidden);
  scene.add(group);
  const calls: string[] = [];
  const draw = sceneDraw(
    {
      compile(objects: T.Group, eye: T.Camera, context: T.Scene) {
        calls.push("compile");
        expect(objects.children.length).toEqual(2);
        expect(objects.children[0]).toBe(visible);
        expect(objects.children[1]).toBe(uncullable);
        expect(eye).toBe(camera);
        expect(context).toBe(scene);
      },
      render(target: T.Scene, eye: T.Camera) {
        calls.push("render");
        expect(target).toBe(scene);
        expect(eye).toBe(camera);
      },
    } as unknown as T.WebGLRenderer,
    camera,
  );
  draw(scene);
  camera.rotateY(Math.PI);
  draw(scene);
  expect(calls).toEqual(["compile", "render", "render"]);
  expect(visible.parent).toBe(group);
  expect(uncullable.parent).toBe(group);
  expect(group.children.length).toBe(4);
  expect(hidden.visible).toBe(false);
});

test("stage visible district resources once and restore the active render target", async () => {
  const scene = new T.Scene();
  scene.userData.streamingGate = true;
  const district = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 100);
  const terrain = new T.CanvasTexture({} as HTMLCanvasElement);
  const distant = new T.CanvasTexture({} as HTMLCanvasElement);
  const geometry = new T.PlaneGeometry(1, 1);
  const tile = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: terrain }));
  tile.position.z = -10;
  const other = tile.clone();
  other.position.x = 1;
  const behind = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: distant }));
  behind.position.z = 4;
  district.add(tile, other, behind);
  const screen = new T.WebGLRenderTarget(1, 1);
  let target: T.WebGLRenderTarget | null = screen;
  let fail = false;
  let lost = false;
  let targetChanges = 0;
  const uploads: T.Texture[] = [];
  const compiled: T.Object3D[][] = [];
  const renderer = {
    domElement: { height: 900 },
    getContext: () => ({ isContextLost: () => lost }),
    getRenderTarget: () => target,
    setRenderTarget: (t: T.WebGLRenderTarget | null) => {
      targetChanges++;
      target = t;
    },
    initTexture: (map: T.Texture) => uploads.push(map),
    compile(group: T.Group, eye: T.Camera, lights: T.Scene) {
      expect(eye).toBe(camera);
      expect(lights).toBe(scene);
      expect(target).toBe(screen);
      if (fail) throw Error("context lost");
      compiled.push(group.children);
    },
    render() {},
  } as unknown as T.WebGLRenderer;
  const prepare = loadDistrictShaders(scene, camera, renderer, screen);
  // An immediate handoff must skip a pending import, even on a cached page.
  expect(prepare(district)).toBeUndefined();
  const draw = sceneDraw(renderer, camera);
  draw(scene);
  target = null;
  const original = globalThis.requestAnimationFrame;
  let frames = 0;
  let loseAt = Infinity;
  try {
    globalThis.requestAnimationFrame = (fn) => {
      queueMicrotask(() => {
        if (frames === loseAt) lost = true;
        fn(performance.now());
      });
      return ++frames;
    };
    // A separate import can resolve before the loader's own callback.
    // Observe the first actual preparation and let that single pass finish.
    const deadline = performance.now() + 2000;
    let pass = prepare(district);
    while (!pass && performance.now() < deadline) {
      await Bun.sleep(1);
      pass = prepare(district);
    }
    expect(pass).toBeDefined();
    await pass;
    expect(target).toBeNull();
    expect(frames).toBeGreaterThanOrEqual(2);
    expect(compiled.length).toBe(2);
    // Clones that share a material need only one shader and texture upload.
    expect(compiled[1]!).toHaveLength(1);
    expect(compiled[1]![0]).toBe(tile);
    expect(uploads.length).toBe(1);
    expect(uploads[0]).toBe(terrain);
    expect(other.parent).toBe(district);
    expect(behind.parent).toBe(district);
    expect(targetChanges).toBe(2);

    // Losing the context before compilation must leave the active target alone.
    loseAt = frames + 1;
    await prepare(district);
    expect(targetChanges).toBe(2);
    expect(target).toBeNull();
    expect(compiled.length).toBe(2);
    expect(uploads.length).toBe(1);

    // A later loss can still interrupt the upload phase after compile().
    lost = false;
    loseAt = frames + 2;
    await prepare(district);
    expect(targetChanges).toBe(4);
    expect(target).toBeNull();
    expect(compiled.length).toBe(3);
    expect(uploads.length).toBe(1);

    lost = false;
    fail = true;
    await expect(prepare(district)).rejects.toThrow("context lost");
    expect(target).toBeNull();
    expect(uploads.length).toBe(1);
  } finally {
    if (original) globalThis.requestAnimationFrame = original;
    else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
  }
});
