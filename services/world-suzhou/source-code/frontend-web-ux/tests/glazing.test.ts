import { expect, test } from "bun:test";
import * as T from "three";
import { entranceGlass } from "../src/museum";
import { museumPoint } from "../src/museum-plan";
import { ripples } from "../src/water";

const pose = (u: number, v: number) => {
  const [x, z] = museumPoint(u, v);
  return { x, z };
};
function point(u: number, y: number, v: number) {
  const { x, z } = pose(u, v);
  return new T.Vector3(x, y, z);
}

test("the glass reflects through the door panes and fanlight but leaves the circular stone screen open", () => {
  const map = { reflected: { value: new T.Texture() }, projection: { value: new T.Matrix4() } };
  const { glass, face } = entranceGlass(map);
  const ray = new T.Raycaster();
  const hit = (u: number, y: number) => {
    const a = point(u, y, -17),
      b = point(u, y, -28);
    ray.set(a, b.sub(a).normalize());
    return ray.intersectObject(glass).length > 0;
  };
  try {
    for (const x of [-4, -2, 2, 4]) {
      expect(hit(x, 1.4)).toBe(true);
      expect(hit(x, 3.5)).toBe(true);
    }
    for (const x of [-1, 0, 1]) expect(hit(x, 1.4)).toBe(false);
    expect(hit(0, 7.3)).toBe(true);
    expect(hit(3.6, 7.3)).toBe(false);
    expect(face(pose(0, -26))).toBeUndefined();
    expect(face(pose(24, 6))).toBeUndefined();
    expect(face(pose(0, 17))!.pane).toBe(glass);
  } finally {
    glass.geometry.dispose();
    (glass.material as T.Material).dispose();
    map.reflected.value.dispose();
  }
});

test("the museum borrows one water reflection target, crops distant panels and restores the full water viewport", () => {
  const camera = new T.PerspectiveCamera(62, 1.6, 0.069, 695);
  const scene = new T.Scene(),
    water = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial()),
    noise = new T.Texture();
  const targets = new Set<T.WebGLRenderTarget>();
  const widths: number[] = [];
  let active: T.WebGLRenderTarget | null = null;
  // Run the actual Three.js mirror camera, clipping and target switching on
  // the CPU. Capture the viewport at the same point WebGL would draw it.
  const renderer = {
    xr: { enabled: false },
    shadowMap: { autoUpdate: false },
    autoClear: true,
    getRenderTarget: () => active,
    setRenderTarget: (target: T.WebGLRenderTarget | null) => {
      active = target;
    },
    state: { buffers: { depth: { setMask: () => {} } } },
    render() {
      expect(active).not.toBeNull();
      expect(water.visible).toBe(false);
      expect(glass.visible).toBe(false);
      targets.add(active!);
      widths.push(active!.viewport.z);
      if (active!.viewport.z < active!.width) expect(active!.scissorTest).toBe(true);
      else expect(active!.scissorTest).toBe(false);
    },
  } as unknown as T.WebGLRenderer;
  const reflect = ripples(renderer, scene, camera, noise, false);
  const { glass, face } = entranceGlass(reflect);
  scene.add(water, glass);
  const aim = (u: number, v: number, front: boolean) => {
    camera.position.copy(point(u, 1.7, v));
    camera.lookAt(point(0, 3, front ? -23 : 56));
  };
  try {
    aim(0, 17, true);
    reflect(water, 0, true, face(pose(0, 17)));
    expect(glass.visible).toBe(true);
    expect(water.visible).toBe(false);
    expect(widths[0]!).toBeLessThan(450);
    reflect(water, 0.02, false, face(pose(0, 17)));
    expect(widths).toHaveLength(1);
    aim(0, 17, false);
    reflect(water, 1, true, face(pose(0, 17)));
    expect(glass.visible).toBe(false);
    expect(widths).toHaveLength(1);
    aim(-2, -16, true);
    reflect(water, 2, true, face(pose(-2, -16)));
    expect(widths[1]).toBe(768);
    expect(glass.visible).toBe(true);
    reflect(water, 2.01, false);
    expect(water.visible).toBe(true);
    expect(glass.visible).toBe(false);
    expect(widths[2]).toBe(768);
    expect(targets.size).toBe(1);
    expect(active).toBeNull();
    expect(reflect.projection.value.elements.every(Number.isFinite)).toBe(true);
  } finally {
    for (const t of targets) t.dispose();
    water.geometry.dispose();
    water.material.dispose();
    glass.geometry.dispose();
    (glass.material as T.Material).dispose();
    noise.dispose();
  }
});
