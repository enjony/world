import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { drape } from "./terrain";
import { elevation } from "./elevation";

// Campus map 384274. Interpolate between the slanted south boundary and north tree line.
export function golfRange(model: T.Group) {
  const groups = new Map<string, T.BufferGeometry[]>();
  function add(c: string, g: T.BufferGeometry) {
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c)!.push(g);
  }
  for (let i = 0; i < 18; i++) {
    const g = new T.PlaneGeometry(1, 1, 4, 48).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = (i + p.getX(j) + 0.5) / 18,
        s = p.getZ(j) + 0.5;
      p.setXYZ(
        j,
        (-340 + 90 * t) * (1 - s) + (-401 + 149 * t) * s,
        0.11,
        (-904 + 6 * t) * (1 - s) + (-766 + 50 * t) * s,
      );
    }
    add(i % 2 ? "629950" : "689e56", drape(g));
  }
  function patch(x: number, z: number, w: number, d: number, y: number, c: string) {
    const g = new T.PlaneGeometry(2, 2, 20, 20).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j),
        v = p.getZ(j),
        a = Math.atan2(v, u);
      const r =
        (1 + 0.13 * Math.sin(3 * a) + 0.06 * Math.cos(5 * a)) * Math.max(Math.abs(u), Math.abs(v));
      p.setXYZ(j, x + w * r * Math.cos(a), y, z + d * r * Math.sin(a));
    }
    add(c, drape(g));
  }
  for (const [x, z] of [
    [-327, -871],
    [-276, -852],
    [-294, -799],
    [-345, -808],
  ]) {
    patch(x, z, 12, 9, 0.17, "87b964");
    patch(x + 8, z - 8, 5, 3, 0.23, "ddcba0");
    const h = elevation(x, z);
    add("ecede0", new T.BoxGeometry(0.09, 2.2, 0.09).translate(x, h + 1.25, z));
    add("c64039", new T.BoxGeometry(0.85, 0.45, 0.04).translate(x + 0.43, h + 2.12, z));
  }
  // The curved red shelter follows the edge of the practice field.
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22,
      a = -0.93 + 1.02 * t;
    const x = -369 + 97 * (Math.sin(a) - Math.sin(-0.93));
    const z = -791 + 97 * (Math.cos(a) - Math.cos(-0.93));
    const h = elevation(x, z);
    function box(c: string, u: number, v: number, w: number, d: number, y: number, height: number) {
      add(
        c,
        new T.BoxGeometry(w, height, d)
          .translate(u, y + height / 2, v)
          .rotateY(a)
          .translate(x, h, z),
      );
    }
    box("d1c7b7", 0, 0, 4.55, 7, -0.45, 0.78);
    box("387858", 0, -1.6, 2.4, 2, 0.33, 0.04);
    for (const v of [-3, 3]) box("eeeadd", -2.1, v, 0.18, 0.18, 0.3, 4);
    box("c54d4b:roof", 0, 0, 4.7, 8, 4.3, 0.24);
    box("903d39:roof", 0, 3.95, 4.7, 0.14, 4.1, 0.24);
  }
  for (const [key, parts] of groups) {
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ color: "#" + key.split(":")[0] }),
    );
    mesh.name = "Golf_" + key;
    mesh.userData.visualProxy = key.endsWith(":roof");
    mesh.castShadow = mesh.userData.visualProxy;
    mesh.receiveShadow = true;
    model.add(mesh);
  }
}
