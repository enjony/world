import { expect, test } from "bun:test";
import * as T from "three";
import { prepareDistrict } from "../src/pages/home/district-shaders";

function setup(lost = false) {
  const scene = new T.Scene(),
    district = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.19, 100);
  const history: (T.WebGLRenderTarget | null)[] = [];
  const selected: T.Object3D[] = [];
  const renderer = {
    getContext: () => ({ isContextLost: () => lost }),
    getRenderTarget: () => history.at(-1) ?? null,
    setRenderTarget: (value: T.WebGLRenderTarget | null) => history.push(value),
    compile: (root: T.Group, eye: T.Camera, world: T.Scene) => {
      expect(world).toBe(scene);
      expect(eye).toBe(camera);
      selected.push(...root.children);
    },
  } as unknown as T.WebGLRenderer;
  return { scene, camera, district, history, selected, renderer };
}

test("prepare only one visible mesh per material, without moving or rendering anything", () => {
  const { scene, camera, district, history, selected, renderer } = setup();
  const obj = new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial());
  obj.position.z = -5;
  const behind = obj.clone();
  behind.position.z = 5;
  const hidden = new T.Group();
  hidden.visible = false;
  hidden.add(new T.Mesh());
  const excluded = new T.Mesh();
  excluded.position.z = -6;
  excluded.layers.set(2);
  const nested = new T.Group();
  nested.position.z = -6;
  const inner = new T.Mesh();
  nested.add(inner);
  district.add(behind, obj, obj.clone(), hidden, excluded, nested);
  const original = district.children.slice();
  const target = new T.WebGLRenderTarget();
  prepareDistrict(scene, camera, renderer, target)(district);
  expect(selected.map((mesh) => mesh.id)).toEqual([obj.id, inner.id]);
  expect(history).toEqual([target, null]);
  expect(obj.parent).toBe(district);
  expect(inner.parent).toBe(nested);
  expect(district.children.map((m) => m.id)).toEqual(original.map((m) => m.id));
  expect(scene.children).toHaveLength(0);
});

test("the mobile pass keeps its existing framebuffer and skips lost contexts", () => {
  for (const lost of [true, false]) {
    const { scene, camera, district, history, selected, renderer } = setup(lost);
    const item = new T.Mesh();
    item.frustumCulled = false;
    district.add(item);
    prepareDistrict(scene, camera, renderer)(district);
    expect(history).toEqual([]);
    expect(selected).toHaveLength(lost ? 0 : 1);
  }
});

test("the original target survives a driver error", () => {
  const { scene, camera, district, history, renderer } = setup();
  const item = new T.Mesh();
  item.frustumCulled = false;
  district.add(item);
  const previous = new T.WebGLRenderTarget();
  const target = new T.WebGLRenderTarget();
  renderer.setRenderTarget(previous);
  renderer.compile = () => {
    throw Error("interrupted");
  };
  expect(() => prepareDistrict(scene, camera, renderer, target)(district)).toThrow("interrupted");
  expect(history).toEqual([previous, target, previous]);
});
