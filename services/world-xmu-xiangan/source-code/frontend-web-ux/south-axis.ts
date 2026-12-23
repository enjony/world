import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";

export function onStairs(x: number, z: number) {
  return Math.abs(x + 67) < 17 && z >= 170 && z <= 195;
}

// The original approach paving is draped 0.35 m above the ground.
// Cap the sloped substrate with level granite treads and a resting platform.
export function southAxis(model: T.Group) {
  const stone: T.BufferGeometry[] = [],
    edges: T.BufferGeometry[] = [];
  function slab(
    parts: T.BufferGeometry[],
    x: number,
    z: number,
    w: number,
    d: number,
    top: number,
    h: number,
  ) {
    parts.push(new T.BoxGeometry(w, h, d).translate(x, top - h / 2, z));
  }
  for (const start of [195, 180]) {
    for (let i = 0; i < 10; i++) {
      const z = start - i - 1;
      const top = elevation(-67, z) + 0.4;
      slab(stone, -67, z + 0.5, 34, 1, top, 0.42);
      slab(edges, -67, z + 0.965, 34, 0.075, top + 0.009, 0.04);
    }
  }
  slab(stone, -67, 182.5, 34, 5, elevation(-67, 182.5) + 0.4, 0.3);
  for (const side of [-1, 1]) {
    for (const [a, b] of [
      [195, 185],
      [185, 180],
      [180, 170],
    ]) {
      const dy = elevation(-67, b) - elevation(-67, a);
      stone.push(
        new T.BoxGeometry(0.62, 0.72, Math.hypot(a - b, dy))
          .rotateX(Math.atan2(dy, a - b))
          .translate(-67 + side * 17.31, elevation(-67, a) + dy / 2 + 0.53, (a + b) / 2),
      );
    }
  }
  function add(parts: T.BufferGeometry[], name: string, color: number) {
    const m = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ color, roughness: 0.92 }),
    );
    m.name = name;
    m.receiveShadow = true;
    model.add(m);
    for (const part of parts) part.dispose();
  }
  add(stone, "SouthAxisSteps", 0xdacdb6);
  add(edges, "SouthAxisNosing", 0x958875);
}
