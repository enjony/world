import { expect, test, spyOn } from "bun:test";
import * as T from "three";
import { Game } from "../src/pages/home/game";
import { beamAt, headlamps } from "../src/pages/home/headlamps";

test("dipped beam lights the lane below eye level and fades across the kerb", () => {
  const road = beamAt(0, -0.04);
  expect(road).toBeGreaterThan(0.78);
  expect(beamAt(0, 0.08)).toBeLessThan(road / 12);
  expect(beamAt(0.27, 0.01)).toBeGreaterThan(beamAt(-0.27, 0.01));
  expect(beamAt(0.32, -0.04)).toBeLessThan(road / 2);
  expect(beamAt(0.7, -0.04)).toBeLessThan(road / 16);
  expect(beamAt(0, -0.6)).toBeLessThan(road / 10);
  let peak = 0;
  for (let y = -80; y <= 80; y++)
    for (let x = -80; x <= 80; x++) peak = Math.max(peak, beamAt(x / 100, y / 100));
  expect(peak).toBeLessThanOrEqual(1);
});

function setup(quality: string, fail?: "prepare" | "depth" | "light", hdr = true) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 80);
  const mesh = new T.Mesh(new T.BoxGeometry());
  mesh.frustumCulled = false;
  const hidden = mesh.clone(),
    glass = mesh.clone(),
    behind = mesh.clone();
  hidden.visible = false;
  glass.material = new T.MeshBasicMaterial({ transparent: true });
  behind.frustumCulled = true;
  behind.position.set(2000, 0, 2000);
  scene.add(mesh, hidden, glass, behind);
  scene.updateMatrixWorld();
  const initial = quality === "high" ? new T.WebGLRenderTarget() : null;
  let target = initial;
  let finish!: () => void;
  const compiling = new Promise<void>((resolve) => (finish = resolve));
  let overlay: T.Scene | undefined;
  const lights: number[] = [];
  const eye = new T.PerspectiveCamera();
  const renderer = {
    domElement: { dataset: { quality } },
    autoClear: true,
    extensions: { has: () => hdr },
    getRenderTarget: () => target,
    getContext: () => ({ isContextLost: () => false }),
    setRenderTarget: (t: T.WebGLRenderTarget | null) => (target = t),
    compileAsync(list: T.Scene, view: T.Camera) {
      expect(target).toBe(initial);
      expect(view).toBe(camera);
      expect(list).not.toBe(scene);
      expect(list.children.some((node) => node instanceof T.InstancedMesh)).toBe(true);
      expect(list.children).not.toContain(mesh);
      if (fail === "prepare") throw Error("shader unavailable");
      return compiling;
    },
    render(layer: T.Scene, view: T.PerspectiveCamera) {
      overlay = layer;
      expect(layer.children).toEqual([mesh]);
      expect(mesh.parent).toBe(scene);
      const material = layer.overrideMaterial;
      if (material instanceof T.MeshDepthMaterial) {
        expect(target?.width).toBe(256);
        expect(target?.depthTexture?.compareFunction).toBeNull();
        expect(target?.depthTexture?.minFilter).toBe(T.NearestFilter);
        expect(view).not.toBe(camera);
        expect(this.autoClear).toBe(true);
        eye.copy(view);
        if (fail === "depth") throw Error("depth interrupted");
      } else {
        expect(view).toBe(camera);
        expect(target).toBe(initial);
        expect(this.autoClear).toBe(false);
        if (!(material instanceof T.ShaderMaterial)) throw Error("missing projector");
        expect(material.uniforms.hdr!.value).toBe(quality === "high" && hdr);
        expect(material.depthWrite).toBe(false);
        expect(material.blendDstAlpha).toBe(T.OneFactor);
        expect(material.blendSrcAlpha).toBe(T.ZeroFactor);
        if (fail === "light") throw Error("light interrupted");
        expect(material.uniforms.halfSpacing!.value).toBe(eye.aspect === 1 ? 0 : 0.69);
        const projection = material.uniforms.projection!.value as T.Matrix4;
        expect(projection.elements).toEqual(eye.projectionMatrix.elements);
        lights.push(material.uniforms.intensity!.value);
      }
    },
  };
  const loading = headlamps(scene, renderer as unknown as T.WebGLRenderer, camera);
  function clean() {
    expect(renderer.autoClear).toBe(true);
    expect(target).toBe(initial);
    expect(scene.children).toEqual([mesh, hidden, glass, behind]);
    expect(mesh.parent).toBe(scene);
    expect(overlay?.children.length ?? 0).toBe(0);
  }
  clean();
  expect(scene.userData.paintHeadlights).toBeUndefined();
  return {
    scene,
    finish,
    loading,
    eye,
    lights,
    clean,
    paint: () => scene.userData.paintHeadlights(),
  };
}

test("failed preparation never installs an unfinished projector", async () => {
  const { loading, scene, clean } = setup("high", "prepare");
  await expect(loading).rejects.toThrow("shader unavailable");
  expect(scene.userData.paintHeadlights).toBeUndefined();
  clean();
});

for (const pass of ["depth", "light"] as const) {
  test("restore the frame and the scene after an interrupted " + pass + " pass", async () => {
    const { loading, finish, paint, clean, scene } = setup("high", pass);
    finish();
    const update = await loading;
    const game = new Game();
    game.interact();
    update(game, true);
    const warning = spyOn(console, "warn").mockImplementation(() => {});
    try {
      paint();
      expect(warning).toHaveBeenCalledTimes(1);
      expect(warning.mock.calls[0]?.[1]).toMatchObject({ message: pass + " interrupted" });
      expect(scene.userData.paintHeadlights).toBeUndefined();
      expect(update(game, true)).toBe(false);
      clean();
    } finally {
      warning.mockRestore();
    }
  });
}

for (const [tier, hdr] of [
  ["mobile", false],
  ["balanced", false],
  ["high", true],
  ["high", false],
] as const) {
  test(
    tier + (hdr ? " HDR" : "") + " aims along the slope, follows steering and retires cleanly",
    async () => {
      const { finish, loading, paint, lights, eye, clean } = setup(tier, undefined, hdr);
      finish();
      const update = await loading;
      paint();
      expect(lights).toHaveLength(0);
      const game = new Game();
      game.daylight = 2;
      game.interact();
      expect(game.driving).toBe(true);
      const yaw = game.car.yaw;
      game.groundGrade = () => 0.16;
      game.steer = 1;
      update(game, true);
      paint();
      clean();
      expect(eye.aspect).toBeGreaterThan(1);
      const cutoff = eye.projectionMatrix.elements[5];
      const direction = eye.getWorldDirection(new T.Vector3());
      expect(direction.y).toBeCloseTo(0.16 / Math.hypot(1, 0.16));
      expect(Math.atan2(direction.x, -direction.z)).toBeCloseTo(yaw + 0.145);
      const ahead = 2.28 / Math.hypot(1, 0.16);
      expect(eye.position.x - game.car.x).toBeCloseTo(Math.sin(yaw) * ahead);
      expect(eye.position.y - game.height).toBeCloseTo(0.64 + 0.16 * ahead);
      game.daylight = 1;
      update(game, true);
      paint();
      expect(lights[1]!).toBeLessThan(lights[0]!);
      game.interact();
      game.toggleBike();
      expect(game.biking).toBe(true);
      game.groundGrade = () => -0.21;
      update(game, true);
      paint();
      expect(eye.aspect).toBe(1);
      expect(eye.projectionMatrix.elements[5]).toBe(cutoff);
      expect(eye.getWorldDirection(direction).y).toBeCloseTo(-0.21 / Math.hypot(1, 0.21));
      expect(eye.position.y - game.height).toBeCloseTo(0.86 - (0.21 * 1.08) / Math.hypot(1, 0.21));
      update(game, false);
      paint();
      expect(lights).toHaveLength(3);
      clean();
    },
  );
}
