import * as T from "three";
import { Finish, num } from "./kit";
import type { XYZ } from "./survey";
const axis = new T.Vector3(0, 1, 0);

// Build one indexed mesh per independently moving part. The campus
// material supplies the same sunlight, shadow and evening exposure.
export function batch(material: T.Material, small: boolean, metal?: (color: number) => boolean) {
  const positions: number[] = [],
    normals: number[] = [],
    day: number[] = [],
    paint: number[] = [],
    ids: number[] = [];
  const sides = small ? 10 : 14;
  function add(shape: T.BufferGeometry, color: number) {
    const start = positions.length / 3,
      p = shape.getAttribute("position"),
      n = shape.getAttribute("normal");
    const rgb = num(color);
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      day.push(...rgb);
      paint.push(0, 0, 0, metal?.(color) ? Finish.Steel : Finish.Plaster);
    }
    for (const i of shape.index!.array) ids.push(start + i);
    shape.dispose();
  }
  function rod(a: XYZ, b: XYZ, r: number, color: number, end = r, count = sides) {
    const delta = new T.Vector3(...b).sub(new T.Vector3(...a));
    const g = new T.CylinderGeometry(end, r, delta.length(), count);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis, delta.normalize()));
    add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color);
  }
  function dome(p: XYZ, w: number, h: number, d: number, c: number) {
    add(new T.SphereGeometry(1, sides + 4, small ? 8 : 12).scale(w, h, d).translate(...p), c);
  }
  function mesh(name: string) {
    const g = new T.BufferGeometry();
    for (const [key, data] of Object.entries({
      position: positions,
      normal: normals,
      day,
      illustration: paint,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(data, key === "illustration" ? 4 : 3));
    g.setIndex(ids);
    const part = new T.Mesh(g, material);
    part.name = name;
    return part;
  }
  return { add, rod, dome, mesh };
}
