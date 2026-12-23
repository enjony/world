import { westGable } from "./science-roof";
import * as T from "three";
import { type Campus, post } from "./campus";
import { walls } from "./terrain";
import { science } from "./science-plan";

// The western portico is open from the top step to the recessed glass.
// The paired shafts, curved southern return and ribbed soffit are visible
// in the university's entrance and conference photographs.
const stone = "#d7d2c4",
  trim = "#e0ded3",
  glass = "#314656";
const columnZ = 49.38;
const soffit = 11.34;

// The lower portions of the front shafts are polished. Only the upper
// drums have narrow vertical grooves. Keep a round silhouette on phones.
function frontShaft(detail: boolean) {
  const shaft = new T.CylinderGeometry(0.97, 1, 1, detail ? 72 : 16, detail ? 3 : 1);
  if (!detail) return shaft;
  const pos = shaft.getAttribute("position");
  for (let i = 0; i < 73 * 4; i++) {
    const y = pos.getY(i);
    const r = y > 0 && (i % 73) % 4 === 2 ? 0.94 : 1;
    pos.setXYZ(i, pos.getX(i) * r, Math.abs(y) < 0.4 ? y * 0.05 : y, pos.getZ(i) * r);
  }
  shaft.computeVertexNormals();
  return shaft;
}
function canopy(c: Campus) {
  // The nearly flat eave sweeps around the southern wing. At the
  // opposite end it narrows to a short return beside the lake.
  const slab = new T.Shape();
  slab.moveTo(-25.4, 43);
  slab.lineTo(-25.4, 46.9);
  slab.bezierCurveTo(-25.4, 51.45, -21.3, 53.54, -16.9, 53.54);
  slab.lineTo(22.7, 53.54);
  slab.bezierCurveTo(38.2, 53.54, 46.45, 44.85, 46.45, 34.9);
  slab.lineTo(46.45, 31.2);
  slab.lineTo(21, 31.2);
  slab.lineTo(21, 43);
  slab.closePath();
  const eave = new T.ExtrudeGeometry(slab, { depth: 1, bevelEnabled: false, curveSegments: 24 });
  eave.rotateX(Math.PI / 2);
  const rooftop = c.rooftop;
  c.rooftop = true;
  c.add(eave, 0, soffit + 0.31, 0, 1, 0.31, 1, trim);
  c.rooftop = rooftop;
  for (let i = -36; i <= 42; i++)
    c.box(i * 0.58, soffit - 0.079, 47.4, 0.18, 0.16, 6.49, "#665044");
  // The stone fins continue from the thin eave to the recessed truss.
  for (let k = 0; k < 8; k++) {
    const u = (k - 3.5) * 2.04;
    for (let j = 0; j < 18; j++) {
      const a = j / 18,
        b = (j + 1) / 18;
      const depth = 15.57 * (b - a),
        rise = 7.54 * (b * b - a * a);
      c.box(
        u,
        soffit + 0.45 + (7.54 * (a * a + b * b)) / 2,
        50.74 - (15.57 * (a + b)) / 2,
        0.32,
        0.46,
        Math.hypot(depth, rise) + 0.04,
        stone,
        0,
        0,
        Math.atan2(rise, depth),
      );
    }
  }
  westGable(c);
}

// Wrap the west-facing brick drum at the end of the south wing in the
// two glazed storeys shown on the right of the stairs. Keep the source
// footprint, the drum itself and the full south-facing wing in place.
function roundWing(c: Campus) {
  const x = 33.11,
    z = 33.54,
    r = 11.87,
    d = 13.58;
  const drum: [number, number][] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const pt = c.project(x + (r + 0.15) * Math.sin(a), z + (d + 0.15) * Math.cos(a));
    drum.push([pt.x, pt.z]);
  }
  walls(c.game, drum, soffit);
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 18,
      b = a + Math.PI / 18;
    const dx = r * (Math.sin(b) - Math.sin(a)),
      dz = d * (Math.cos(b) - Math.cos(a));
    const u = x + r * Math.sin(a) + dx / 2,
      v = z + d * Math.cos(a) + dz / 2;
    const ang = Math.atan2(-dz, dx);
    for (const h of [5.07, 9.36]) {
      c.box(u, h, v, Math.hypot(dx, dz) + 0.06, 3.78, 0.34, glass, ang);
      c.box(
        u + 0.18 * Math.sin(ang),
        h,
        v + 0.18 * Math.cos(ang),
        0.079,
        3.78,
        0.06,
        "#4e4742",
        ang,
      );
    }
    c.box(u, 7.22, v, Math.hypot(dx, dz) + 0.12, 0.58, 0.54, stone, ang);
    if (i % 3 === 0) {
      const px = x + (r + 0.6) * Math.sin(a),
        pz = z + (d + 0.6) * Math.cos(a);
      c.support(px, soffit / 2, pz, 0.34, soffit, 0.34, stone, 0, post);
      c.solid(px, pz, 0.68, 0.68, soffit);
    }
  }
  // The recessed joint hides the seam with the original east-west hall.
  c.box(23.9, 6.96, 45.84, 4.57, 8.23, 0.32, glass);
  c.box(23.9, 7.22, 46.04, 4.57, 0.57, 0.55, stone);
}

export function westPortico(c: Campus, top: number) {
  const { door, lip, half } = science;
  const y = top - c.base!;
  const span = lip - door;
  const shaft = frontShaft(c.high);
  c.support(0, y / 2, door + span / 2, 44.12, y, span, "#9f9483");
  c.box(0, y - 0.065, door + span / 2, 44.14, 0.13, span, "#b5a895");
  for (const s of [-1, 1]) {
    // On the central axis a double bay is clear, with a close pair of
    // columns on each side and the outer bays widening to the returns.
    for (const offset of [4.25, 5.92, 10.1, 15.52, 20.21]) {
      const u = s * offset;
      const h = soffit - y;
      c.solid(u, columnZ, 0.8, 0.8, soffit);
      c.add(shaft, u, y + h / 2, columnZ, 0.38, h, 0.38, stone);
      c.add(post, u, y + h / 2, columnZ, 0.394, 0.054, 0.394, trim);
      c.add(post, u, y + 0.12, columnZ, 0.41, 0.24, 0.41, trim);
      c.add(post, u, soffit - 0.76, columnZ, 0.47, 0.21, 0.47, trim);
      c.add(post, u, soffit - 0.55, columnZ, 0.46, 0.23, 0.46, trim, 0, Math.PI);
    }
    const length = 22.06 - half,
      m = half + length / 2;
    c.solid(s * 21.96, door + span / 2, 0.23, span, y + 1);
    c.solid(s * m, lip - 0.1, length, 0.2, y + 1);
    c.box(s * 21.96, y + 0.43, door + span / 2, 0.22, 0.87, span, "#b7b5ac");
    c.box(s * m, y + 0.43, lip - 0.1, length, 0.87, 0.22, "#b7b5ac");
    c.box(s * m, y + 0.89, lip - 0.1, length, 0.12, 0.31, trim);
    // Continue the stone courses around the face of the raised plinth.
    const level = science.apron - c.base!;
    const course = (y - level) / 9;
    for (let j = 0; j < 9; j++) {
      const left = half + 0.94 + Math.max(0, j - 6) * 1.025;
      const w = 22.06 - left - (j % 2) * 0.48;
      const blocks = Math.ceil(w / 1.1);
      for (let i = 0; i < blocks; i++)
        c.box(
          s * (left + ((i + 0.5) * w) / blocks),
          level + (j + 0.5) * course,
          lip + 0.017,
          w / blocks - 0.018,
          course - 0.02,
          0.046,
          (i + j) % 3 ? "#726b64" : "#79736b",
        );
    }
  }
  for (let i = -1; i <= 1; i++) {
    const u = i * 5.44;
    c.box(u, y + 1.65, 44.035, 4.42, 3.3, 0.14, "#34424a");
    for (const j of [-1, 0, 1]) c.box(u + j * 2.16, y + 1.65, 44.12, 0.074, 3.3, 0.11, "#a9a59a");
    for (const j of [-1, 1]) c.box(u + j * 0.19, y + 1.28, 44.21, 0.048, 0.75, 0.064, "#d1ae70");
    c.box(u, y + 2.91, 44.12, 4.38, 0.078, 0.11, "#bdbab1");
  }
  canopy(c);
  roundWing(c);
}
