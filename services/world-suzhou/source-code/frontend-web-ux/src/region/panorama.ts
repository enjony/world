import * as T from "three";
import horizon from "virtual:suzhou-survey-horizon";
import { resources } from "@libraries/city-runtime/resources";
import { overview } from "./overview";
import { Batch, tone } from "../mesh";
import { origin, type Shape } from "./survey";
import type { Vec } from "../geography";

let skyline: Promise<ArrayBuffer> | undefined;
function sky() {
  return (skyline ??= resources.read(horizon.map(([, chunk]) => chunk)).catch((e) => {
    skyline = undefined;
    throw e;
  }));
}
// Keep deep-water inlets and islands. Exaggerate only the edge of the
// tabletop, not the heights of surveyed buildings or the terrain samples.
export async function panorama(white: boolean, material: T.Material) {
  const [survey, model] = await Promise.all([overview(), sky()]);
  const raw = new DataView(model),
    n = raw.getUint16(0, true),
    m = raw.getUint32(2, true);
  if (6 + n * 83 + m * 8 !== model.byteLength) throw Error("城市体量数据不完整");
  const slate = new Batch(),
    canopy = new Batch();
  const outline = (s: Shape, color: number, y: number) => slate.patch(s.path, s.holes, y, color);
  const base = white ? 0xe2e4dc : 0xc5c997;
  const water = white ? 0x8db9c4 : 0x548c98;
  const top = (x: number, z: number, y: number): Vec => [x, y, z];
  for (const s of survey.districts) {
    outline(s, base, -6);
    for (let i = 0; i < s.path.length; i++) {
      const a = s.path[i]!,
        b = s.path[(i + 1) % s.path.length]!;
      slate.quad(
        top(...a, -350),
        top(...b, -350),
        top(...b, -6),
        top(...a, -6),
        0x9b9887,
        0x616156,
      );
    }
  }
  for (const s of survey.ground) {
    const k = s.kind;
    const ink = white
      ? k <= 4
        ? 0xbbccbd
        : 0xd2d2c9
      : [0, 0, 0x8db072, 0x73995c, 0xb9b77e, 0xc7b99d, 0xc5b8a7, 0xaeb2a9, 0xc8bda3][k]!;
    if (k === 1) outline(s, water, 1);
    else if (k <= 4) canopy.patch(s.path, s.holes, -2 - k * 0.53, ink);
    else outline(s, ink, k * 0.51 - 5);
  }
  for (const w of survey.ways) {
    const color =
      w.kind === 16
        ? water
        : white
          ? w.kind === 26
            ? 0x849494
            : 0xfafaf4
          : w.kind === 26
            ? 0x5d665b
            : w.kind === 25
              ? 0xd3b47f
              : 0xe8dabd;
    const side = w.kind === 16 ? 24 : w.kind === 25 ? 21 : w.kind === 24 ? 13 : 8;
    for (let j = 1; j < w.path.length; j++) {
      const [x, z] = w.path[j - 1]!,
        [u, v] = w.path[j]!;
      const k = side / (Math.hypot(u - x, v - z) || 1),
        dx = (v - z) * k,
        dz = (x - u) * k;
      const y = w.kind === 16 ? 1.4 : 3 + (w.kind - 24);
      slate.quad(
        [x - dx, y, z - dz],
        [x + dx, y, z + dz],
        [u + dx, y, v + dz],
        [u - dx, y, v - dz],
        color,
      );
    }
  }
  let off = 6;
  for (let j = 0; j < n; j++, off += 83) {
    const [x, z] = origin(raw.getUint16(off, true));
    const pos = (a: number, b: number): Vec => [
      x + a * 256,
      raw.getUint8(off + 2 + 9 * b + a) * 2 - 1,
      z + b * 256,
    ];
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 8; b++) {
        const u = pos(a, b),
          v = pos(a + 1, b),
          q = pos(a, b + 1),
          r = pos(a + 1, b + 1);
        const height = Math.max(u[1], v[1], q[1], r[1]);
        if (height < 1) continue;
        const ink = tone(white ? 0x9fbaa7 : 0x557c50, 1 + height * 0.0016);
        slate.tri(u, q, v, ink);
        slate.tri(v, q, r, ink);
      }
  }
  const root = new T.Group(),
    vegetation = new T.Group();
  const land = slate.finish("太湖与六区", material);
  land.castShadow = false;
  root.add(land);
  const parks = canopy.finish("林地", material);
  parks.castShadow = false;
  if (white) root.add(parks);
  else vegetation.add(parks);
  const roofs = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), m);
  const matrix = new T.Matrix4(),
    color = new T.Color();
  for (let i = 0; i < m; i++, off += 8) {
    const x = raw.getUint16(off, true) * 2 - 68000,
      z = raw.getUint16(off + 2, true) * 2 - 27000;
    const w = raw.getUint8(off + 4) * 2,
      d = raw.getUint8(off + 5) * 2,
      h = raw.getUint8(off + 6) * 2,
      y = raw.getUint8(off + 7) * 2;
    roofs.setMatrixAt(i, matrix.makeScale(w, h + 6, d).setPosition(x, y + h / 2 - 3, z));
    roofs.setColorAt(
      i,
      color.set(white ? 0xf7f6f1 : h > 80 ? 0xb7ccce : h > 28 ? 0xe2ded2 : 0xd1c1a6),
    );
  }
  roofs.name = "苏州天际线";
  roofs.computeBoundingSphere();
  root.add(roofs);
  return { root, vegetation };
}
