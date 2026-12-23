import { expect, test } from "bun:test";
import * as T from "three";
import { illumination } from "../src/light";

function fixture(small: boolean) {
  const draws: T.Matrix4[] = [];
  const distant: T.Matrix4[] = [];
  const targets = new Set<T.WebGLRenderTarget>();
  let active: T.WebGLRenderTarget | null = null;
  const scene = new T.Scene();
  const buildings = new T.Group();
  scene.add(buildings);
  const renderer = {
    capabilities: { getMaxAnisotropy: () => 4 },
    getRenderTarget: () => active,
    setRenderTarget(next: T.WebGLRenderTarget | null) {
      active = next;
    },
    clear() {},
    render(casters: T.Object3D, camera: T.OrthographicCamera) {
      if (!active?.depthTexture) throw Error("Expected a shadow depth texture");
      targets.add(active);
      const passes = active.depthTexture.compareFunction == null ? draws : distant;
      expect(casters).toBe(passes === distant ? buildings : scene);
      passes.push(
        new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
    },
  } as unknown as T.WebGLRenderer;
  const { shadows, uniforms } = illumination(renderer, small);
  const draw = (eye: T.Vector3, map = false, force = false) => {
    shadows(scene, buildings, eye, map, force);
    expect(active).toBeNull();
    expect(uniforms.uLightSpace.value.elements).toEqual(draws.at(-1)!.elements);
    return draws.at(-1)!;
  };
  return { draw, draws, distant, targets, uniforms };
}

test("the entrance eaves remain in the distant pass while the player crosses the forecourt", () => {
  for (const small of [false, true]) {
    const { draw, distant, targets } = fixture(small);
    const eye = new T.Vector3(4.9, -1.46, 115);
    draw(eye, true);
    draw(new T.Vector3(eye.x, 110, eye.z));
    expect(distant).toHaveLength(0);
    expect(targets.size).toBe(1);

    const near = draw(eye);
    expect(distant).toHaveLength(1);
    const eave = new T.Vector3(0, 41, 0);
    expect(eave.clone().applyMatrix4(near).y).toBeGreaterThan(1);
    expect(Math.abs(eave.clone().applyMatrix4(distant[0]!).y)).toBeLessThan(0.62);
    eye.z -= 12;
    draw(eye);
    expect(distant).toHaveLength(1);
    eye.z -= 32;
    draw(eye);
    expect(distant).toHaveLength(2);
    expect(targets.size).toBe(2);
    const texels = [...targets].reduce((sum, target) => {
      expect(target.texture.format).toBe(T.RedFormat);
      expect(target.depthTexture!.type).toBe(T.UnsignedIntType);
      return sum + target.width * target.height;
    }, 0);
    // R8 + depth32 for both cascades must fit the old RGBA8 + depth32 budget.
    expect(texels * 5).toBeLessThan((small ? 2048 : 4096) ** 2 * 8);
    const step = [...targets].find((t) => t.depthTexture?.compareFunction != null)!.width;
    const before = eave.clone().applyMatrix4(distant[0]!);
    const after = eave.clone().applyMatrix4(distant[1]!);
    for (const delta of [after.x - before.x, after.y - before.y]) {
      const shift = (delta * step) / 2;
      expect(shift).toBeCloseTo(Math.round(shift), 7);
    }
  }
});

test("walk and flight reuse depth while the shadow fade follows the eye across texel-aligned refreshes", () => {
  for (const small of [false, true]) {
    for (const y of [-1.46, 100]) {
      const { draw, draws, uniforms } = fixture(small);
      const size = small ? 2048 : 4096;
      const r = y > 70 ? 255 : small ? 74 : 101;
      const eye = new T.Vector3(4.9, y, 115);
      const threshold = r * 0.08;
      const original = draw(eye);
      expect(uniforms.uTexel.value).toBe(1 / size);
      const e = original.elements;
      expect(r * Math.hypot(e[0], e[4], e[8])).toBeCloseTo(1, 10);
      expect(r * Math.hypot(e[1], e[5], e[9])).toBeCloseTo(1, 10);
      const point = new T.Vector3(-22, 7, 68);
      const texels = (matrix: T.Matrix4) => {
        const p = point.clone().applyMatrix4(matrix);
        return new T.Vector2(p.x, p.y).multiplyScalar(size / 2);
      };
      const relative = (matrix: T.Matrix4) =>
        texels(matrix)
          .multiplyScalar(1 / size)
          .sub(uniforms.uRimOffset.value);
      const start = relative(original);
      eye.z -= threshold - 0.004;
      const cached = draw(eye);
      expect(draws.length).toBe(1);
      expect(relative(cached).distanceTo(start)).toBeGreaterThan(0.01);
      const before = relative(cached);
      eye.z -= 0.008;
      const refreshed = draw(eye);
      expect(draws.length).toBe(2);
      const delta = texels(refreshed).sub(texels(original));
      for (const n of [delta.x, delta.y]) expect(n).toBeCloseTo(Math.round(n), 8);
      eye.z += 0.008;
      draw(eye);
      expect(draws.length).toBe(2);
      expect(relative(refreshed).distanceTo(before)).toBeLessThan(1e-10);
      draw(eye, false, true);
      expect(draws.length).toBe(3);
    }
  }
});

test("the atlas keeps its fixed orthographic shadow across turns and trips to ground level", () => {
  const { draw, draws, uniforms } = fixture(false);
  const eye = new T.Vector3(-90, 2, 147);
  draw(eye);
  eye.x += 1;
  draw(eye);
  expect(uniforms.uRimOffset.value.length()).toBeGreaterThan(0);
  const map = draw(eye, true);
  expect(uniforms.uRimOffset.value.length()).toBe(0);
  const center = new T.Vector3(-59, 0, -151);
  const projected = center.clone().applyMatrix4(map);
  expect(Math.hypot(projected.x, projected.y)).toBeLessThan(1e-12);
  eye.set(712, 734, -433);
  expect(draw(eye, true)).toBe(map);
  expect(draws.length).toBe(2);
  draw(eye);
  expect(draws.length).toBe(3);
  expect(draw(eye, true).elements).toEqual(map.elements);
  expect(draws.length).toBe(4);
});

test("foliage upgrades refresh the cached silhouettes even with the camera at rest", () => {
  for (const map of [false, true]) {
    const { draw, draws, distant, uniforms } = fixture(false);
    const eye = new T.Vector3(4.9, -1.46, 115);
    draw(eye, map);
    // Opaque materials do not change coverage.
    uniforms.uSky.value = new T.Texture();
    uniforms.uStone.value = new T.Texture();
    draw(eye, map);
    expect(draws).toHaveLength(1);
    for (const mask of [uniforms.uRain, uniforms.uSpray, uniforms.uFrond]) {
      const previous = draws.length;
      mask.value = new T.Texture();
      draw(eye, map);
      draw(eye, map);
      expect(draws).toHaveLength(previous + 1);
    }
    // The distant pass contains buildings only.
    expect(distant).toHaveLength(map ? 0 : 1);
  }
});
