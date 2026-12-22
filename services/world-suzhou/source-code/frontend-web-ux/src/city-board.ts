import * as T from "three";
import { Flags, Grass } from "./finishes";
import { bank, inside, sample, transform, type Lot, type Point } from "./geography";
import { Batch } from "./mesh";
import * as park from "./park";
import { plots } from "./plots";
import { land, ribbon, riverLine } from "./terrain";
import { zAt } from "./dongbei-plan";

// The cut follows the surveyed canal district, widening at Dongbei Street to
// take in both the museum and the garden. Values are in the walking world frame.
const boundary: Point[] = [
  [-706, -1390],
  [-686, -1407],
  [-322, -1407],
  [-303, -1390],
  [-273, -1222],
  [-26, -1222],
  [-11, -1204],
  [-2, -924],
  [57, -588],
  [158, -137],
  [256, 378],
  [242, 407],
  [-138, 407],
  [-158, 390],
  [-217, 116],
  [-313, -338],
  [-401, -763],
  [-429, -992],
  [-448, -1015],
  [-686, -1031],
  [-706, -1050],
];

export function base(root: T.Group, material: T.Material, whitebox = false) {
  const { landMesh, waterMesh } = land(park, material, boundary);
  const rim = new Batch();
  for (const [i, [x, z]] of boundary.entries()) {
    const [u, v] = boundary[(i + 1) % boundary.length]!;
    const side = (lo: number, hi: number, top: number, bottom = top) =>
      rim.quad([u, lo, v], [x, lo, z], [x, hi, z], [u, hi, v], top, bottom);
    side(-2.6, 0, 0xded0ad, 0xc5b592);
    side(-3.5, -2.6, 0x916d35);
    side(-10.4, -3.5, 0x49554c, 0x313b38);
    side(-11, -10.4, 0xccaf72);
  }
  rim.patch(boundary, [], -11, 0x303c36);
  for (const [[x, z], [u, v]] of [riverLine[0]!, riverLine.at(-1)!])
    rim.quad([x, -1.2, z], [u, -1.2, v], [u, 0, v], [x, 0, z], 0x968a78, 0x586456);
  const west: Point[] = [],
    east: Point[] = [];
  for (let z = -1150; z <= 370; z += 4) {
    const section = bank(z);
    west.push([section.west - 33, z]);
    east.push([section.road + 31, z]);
  }
  for (const line of [west, east]) ribbon(rim, line, 4.1, 0.005, whitebox ? 0xf4eee1 : 0xb7b09c);
  const edge = rim.finish("底座", material);
  edge.castShadow = false;
  // The miniature uses the same water level and shore cuts as the street.
  // A brighter celadon tint keeps narrow stretches legible between dark roofs.
  const colors = waterMesh.geometry.getAttribute("color");
  const water = new T.Color(whitebox ? 0x6d9394 : 0x479f9b);
  const finish = landMesh.geometry.getAttribute("finish");
  const ground = landMesh.geometry.getAttribute("color");
  const plain = new T.Color(whitebox ? 0xb9b9ac : 0x90a06b);
  const paving = new T.Color(0xf4eee1);
  for (let i = 0; i < ground.count; i++) {
    const f = finish.getX(i);
    if (f === Grass) ground.setXYZ(i, plain.r, plain.g, plain.b);
    if (whitebox && f === Flags) ground.setXYZ(i, paving.r, paving.g, paving.b);
  }
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, water.r, water.g, water.b);
  root.add(edge, landMesh, waterMesh);
}

export function* rearWings(): Generator<Lot> {
  // Extend the shop courtyards in the same axis as the street. These are
  // inferred rear wings only, kept off the surveyed garden and museum.
  const angle = -0.266;
  for (let col = 0; col < 29; col++)
    for (let row = -8; row <= 7; row++) {
      if (row === 0) continue;
      const id = 78304 + col * 16 + row;
      const [x, z] = transform(-673, zAt(-673), angle, col * 12.9, row * 12 + Math.sign(row) * 14);
      if ((row > 0 && x > -425) || (row < 0 && (x < -530 || x > -322))) continue;
      if (Math.abs(z - zAt(x)) < 22 || sample(id + 63) < 0.19) continue;
      if (
        ![-6, 6].every((dx) =>
          [-5, 5].every((dz) => {
            const [u, v] = transform(x, z, angle, dx, dz);
            return inside(u, v, boundary) && !inside(u, v, park.outline) && !park.onPath(u, v, 2.6);
          }),
        )
      )
        continue;
      yield {
        x,
        z,
        id,
        angle,
        width: 9.6 + sample(id + 11) * 2,
        depth: 6.5 + sample(id + 15),
        height: sample(id) > 0.62 ? 6.02 : 3.52,
      };
    }
}
export function* canalWings(row: number): Generator<Lot> {
  for (const i of [row, row + 1])
    for (const h of plots(i)) {
      // The northernmost strip meets the measured shops on Dongbei Street.
      if (h.x < -242 && h.z < zAt(h.x) + 21 + h.depth / 2) continue;
      yield h;
    }
}
