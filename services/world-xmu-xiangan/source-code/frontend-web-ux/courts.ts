import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";

// XA14, approximate dimensions from the z19 orthographic map.
export function courts(model: T.Group) {
  for (const mesh of [...model.children])
    if (mesh.name.startsWith("XA14_Courts")) model.remove(mesh);
  const parts = new Map<string, T.BufferGeometry[]>();
  function add(c: string, g: T.BufferGeometry, overhead = false) {
    if (overhead) c += ":overhead";
    if (!parts.has(c)) parts.set(c, []);
    parts.get(c)!.push(g);
  }
  function box(c: string, x: number, z: number, w: number, d: number, y: number, h: number) {
    add(c, new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), y > 3);
  }
  const white = "f2f4ed",
    steel = "42666a";
  function lines(x: number, z: number, w: number, d: number, width: number) {
    for (const s of [-1, 1]) {
      box(white, x + (s * w) / 2, z, width, d, 0.51, 0.015);
      box(white, x, z + (s * d) / 2, w, width, 0.51, 0.015);
    }
  }
  box("4096ce", 514, -216, 88, 96, 0, 0.44);
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++) {
      const x = 514 + i * 17.5,
        z = -216 + j * 32;
      box("489d78", x, z, 15.4, 28.4, 0.44, 0.07);
      lines(x, z, 15, 28, 0.095);
      box(white, x, z, 15, 0.095, 0.51, 0.015);
      add(white, new T.RingGeometry(1.75, 1.85, 40).rotateX(-Math.PI / 2).translate(x, 0.53, z));
      for (const s of [-1, 1]) {
        box("467ec0", x, z + s * 11.1, 4.9, 5.8, 0.51, 0.012);
        box(steel, x, z + s * 15.1, 0.14, 0.14, 0.44, 3.4);
        box(steel, x, z + s * 14, 0.12, 2.25, 3.7, 0.14);
        box(white, x, z + s * 12.85, 1.8, 0.07, 3.41, 1.05);
        add(
          "e56531",
          new T.TorusGeometry(0.23, 0.025, 6, 24)
            .rotateX(Math.PI / 2)
            .translate(x, 3.56, z + s * 12.56),
          true,
        );
      }
    }
  for (const z of [-319, -356, -385]) {
    const small = z === -385;
    const w = small ? 6.1 : 10.97,
      d = small ? 13.4 : 23.77;
    box(small ? "b997bf" : "55866e", 514, z, 86, small ? 19 : 35, 0, 0.44);
    for (let i = -2; i <= 2; i++) {
      const x = 514 + i * 17;
      box(small ? "95d6ea" : "355c92", x, z, w + 0.5, d + 0.5, 0.44, 0.07);
      const width = small ? 0.04 : 0.05;
      const singles = small ? 5.18 : 8.23;
      lines(x, z, w, d, width);
      for (const s of [-1, 1]) {
        box(white, x + (s * singles) / 2, z, width, d, 0.51, 0.015);
        if (small) {
          for (const offset of [1.98, d / 2 - 0.76])
            box(white, x, z + s * offset, w, width, 0.51, 0.015);
          const length = d / 2 - 1.98;
          box(white, x, z + s * (1.98 + length / 2), width, length, 0.51, 0.015);
        } else {
          box(white, x, z + s * 6.4, singles, width, 0.51, 0.015);
          box(white, x, z + s * (d / 2 - 0.05), width, 0.1, 0.51, 0.015);
        }
        box(steel, x + s * (w / 2 + 0.45), z, 0.09, 0.09, 0.44, small ? 1.61 : 1.15);
      }
      if (!small) box(white, x, z, width, 12.8, 0.51, 0.015);
      const top = small ? 2.05 : 1.59;
      box(white, x, z, w + 0.9, 0.04, top, 0.05);
      for (let k = 1; k <= 8; k++) box(steel, x, z, w + 0.9, 0.02, top - k * 0.09, 0.018);
    }
  }
  for (const [c, geos] of parts) {
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color: "#" + c.split(":")[0] }),
    );
    mesh.userData.visualProxy = c.endsWith(":overhead");
    mesh.position.y = elevation(514, -216);
    mesh.name = "XA14_Courts_" + c;
    mesh.castShadow = mesh.receiveShadow = true;
    model.add(mesh);
  }
}
