import * as T from "three";
import { base, canalWings, rearWings } from "./city-board";
import { blocks, cornerHouses } from "./dongbei-plan";
import { bridges, deck, entryWay, houses, tea, type Bridge, type Lot, type Vec } from "./geography";
import { lanePanel } from "./lane-plan";
import { Batch, frame } from "./mesh";
import { museumShell } from "./museum-shell";
import * as park from "./park";
import { massBridge, massHouse } from "./terrain";

const white = 0xf6f6f1;

// Preserve the polygonal pavilion silhouettes without loading timber screens,
// tile rows or any walking-scene furniture into the architectural model.
function pavilion(b: Batch, h: Lot) {
  const n = h.id === 485084751 ? 6 : h.id === 485084748 ? 8 : 4;
  const r = Math.max(1.29, Math.min(h.width, h.depth) * (n === 4 ? 0.65 : 0.569));
  const height = 3.04 + r * 0.262;
  const point = (i: number, radius: number, y: number): Vec => {
    const a = h.angle + (i * Math.PI * 2) / n;
    return [h.x + radius * Math.cos(a), y, h.z + radius * Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    const [x, , z] = point(i, r, 0);
    b.pole(x, 0, z, 0.114, height, white, 6);
    b.tri([h.x, 0.396, h.z], point(i + 1, r + 0.25, 0.396), point(i, r + 0.25, 0.396), white);
    b.quad(
      point(i, r + 0.25, -0.68),
      point(i + 1, r + 0.25, -0.68),
      point(i + 1, r + 0.25, 0.396),
      point(i, r + 0.25, 0.396),
      white,
    );
    const factor = (k: number) => (Number.isInteger(k) ? 1 : Math.cos(Math.PI / n));
    const eave = (k: number) =>
      point(k, (r + 1.17) * factor(k), height + (Number.isInteger(k) ? 0.38 : 0));
    const inner = (k: number) => point(k, r * 0.71 * factor(k), height + 0.53);
    for (const k of [i, i + 0.5]) {
      b.quad(eave(k), eave(k + 0.5), inner(k + 0.5), inner(k), white);
      b.tri(inner(k), inner(k + 0.5), [h.x, height + r * 0.68 + 0.87, h.z], white);
    }
  }
}

function bridge(b: Batch, q: Bridge) {
  massBridge(b, q);
  const { at } = frame(b, q.x, q.z, q.axis);
  const p = (i: number, y: number, v: number) => {
    const u = (i / 12 - 0.5) * (q.length - 0.28);
    return at(u, deck(q, u) + y, v);
  };
  for (const s of [-1, 1]) {
    const z = s * (q.width / 2 - 0.107);
    for (let i = 0; i <= 12; i++) {
      if (i % 3 === 0) b.beam(p(i, 0, z), p(i, q.roof ? 2.78 : 0.81, z), 0.16, 0.16, white);
      if (i === 12) break;
      b.beam(p(i, 0.72, z), p(i + 1, 0.72, z), 0.143, 0.16, white);
      if (q.roof) {
        const e = z + s * 0.62;
        b.quad(p(i, 2.69, e), p(i + 1, 2.69, e), p(i + 1, 3.46, 0), p(i, 3.46, 0), white);
      }
    }
  }
}

export function whiteModel() {
  const root = new T.Group(),
    mass = new Batch();
  const surface = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  base(root, surface, true);
  for (const lot of houses) massHouse(mass, lot);
  for (let row = -18; row < 6; row += 2) for (const lot of canalWings(row)) massHouse(mass, lot);
  for (const lot of rearWings()) massHouse(mass, lot);
  for (const { fronts, pavings } of blocks) {
    for (const { shop } of fronts) if (shop) massHouse(mass, shop);
    for (const { corners } of pavings) mass.quad(...corners, white);
  }
  for (const h of cornerHouses) massHouse(mass, h);
  const [x, z] = entryWay[1]!;
  massHouse(mass, { x, z, angle: -0.12, width: 6.36, depth: 2.64, height: 4.22, id: 17372 }, true);
  for (const h of park.halls) {
    if (h.name!.endsWith("亭") || h.id === 485084767) pavilion(mass, h);
    else massHouse(mass, h, true);
  }
  for (const side of [-1, 1])
    for (let z = -1152; z < 352; z += 8) massHouse(mass, lanePanel(z, side).rear);
  massHouse(mass, tea, true);
  for (const crossing of bridges) bridge(mass, crossing);
  museumShell(mass);
  const geometry = mass.finish("measured-controls", surface);
  // A slightly shaded plinth keeps adjoining white facades distinct when
  // the viewer is running without a real-time shadow pass.
  const positions = geometry.geometry.getAttribute("position");
  const colors = geometry.geometry.getAttribute("color");
  const ivory = new T.Color(white);
  for (let i = 0; i < positions.count; i++) {
    const shade = 0.72 + 0.28 * T.MathUtils.smoothstep(positions.getY(i), 0, 3.1);
    colors.setXYZ(i, ivory.r * shade, ivory.g * shade, ivory.b * shade);
  }
  root.add(geometry);
  return root;
}
