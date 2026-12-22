import { sportHall } from "./gym";
import { musicPlaza } from "./music";
import { northHall } from "./north-hall";
import { Pieces, Finish as F, stone, white, trim, glass } from "./kit";
import { local, type Pose, type Wing } from "./survey";

// Short tangent bays have enough overlap at the inside, and meet exactly
// at the outer radius. Preserve one local frame for rails and radial struts.
function arc(
  b: Pieces,
  center: Pose,
  inner: number,
  outer: number,
  start: number,
  end: number,
  steps: number,
  emit: (w: number, depth: number, t: number, i: number) => void,
) {
  const depth = outer - inner;
  const w = 2 * outer * Math.tan(Math.abs(end - start) / (2 * steps));
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps,
      a = start + (end - start) * t;
    const mid = (inner + outer) * 0.5;
    b.frame({ ...local(center, mid * Math.sin(a), mid * Math.cos(a)), yaw: center.yaw + a });
    emit(w, depth, t, i);
  }
}
function refectory(b: Pieces, p: Wing) {
  b.frame(p);
  const h = p.h;
  b.put("drum", 0, h / 2, 0, 39.85, h, 39.85, 0x3d4649, F.Glazing);
  for (let j = 0; j <= 4; j++) {
    const y = (h * j) / 4;
    b.put("ring", 0, y + 0.12, 0, 42.81, 0.31, 42.81, white);
    if (j !== 4) {
      b.put("ring", 0, y + 0.55, 0, 40.8, 0.58, 40.8, 0xab6255);
      b.put("ring", 0, y + 1.13, 0, 40.92, 0.16, 40.92, trim);
    }
  }
  b.put("ring", 0, h + 0.51, 0, 45.8, 0.74, 45.8, white);
  b.put("drum", 0, h + 0.24, 0, 33.6, 0.19, 33.6, 0x60757a, F.Glazing);
  b.put("drum", 0, h + 1.31, 0, 20, 0.23, 20, 0xd6dfda, F.Steel);
  for (let j = 0; j < 5; j++) {
    const d = 20 + j * 3.58;
    b.put("ring", 0, h + 1.48 - j * 0.15, 0, d, 0.18, d, 0x56595b, F.Steel);
    b.put(
      "drum",
      0,
      h + 1.57 - j * 0.15,
      0,
      d * 0.992,
      0.09,
      d * 0.992,
      j === 0 ? 0xd5d5d2 : 0x36464d,
      j === 0 ? F.Masonry : F.Glazing,
    );
  }
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14;
    b.box(
      13.48 * Math.sin(a),
      h + 1.39,
      13.48 * Math.cos(a),
      0.22,
      0.24,
      7.85,
      white,
      F.Steel,
      a,
      0.088,
    );
    b.post(Math.sin(a) * 20.5, h * 0.5, Math.cos(a) * 20.5, 0.56, h, stone, F.Stone);
    if (i % 2 === 0)
      b.box(Math.sin(a) * 21.12, h * 0.5, Math.cos(a) * 21.12, 0.28, h, 2.49, stone, F.Masonry, a);
    b.tier(1);
    for (let j = 1; j < 4; j++) {
      const t = a + (j * Math.PI) / 56;
      b.box(Math.sin(t) * 19.98, h * 0.5, Math.cos(t) * 19.98, 0.085, h, 0.15, trim, F.Steel, t);
    }
    b.tier(0);
  }
  b.put("drum", 0, h + 1.86, 0, 18.26, 0.45, 18.26, 0xdddedd);
  b.put("drum", 2.14, 6.83, 27.41, 5.84, 13.66, 5.84, 0x354a50, F.Glazing);
  for (let j = 0; j < 8; j++) b.put("ring", 2.14, 1.7 * j + 0.63, 27.41, 5.9, 0.135, 5.9, trim);
  b.box(2.14, 7, 23, 0.92, 14, 7.28, white);
}
function diningAnnex(b: Pieces) {
  arc(b, { x: -516, z: -15, yaw: 0 }, 23, 35.6, -2.41, -0.88, 23, (w, d) => {
    b.box(0, 4.25, 0, w, 8.5, d, 0x985744);
    b.box(0, 8.61, 0, w + 0.04, 0.33, d + 0.71, stone);
    b.box(0, 9, 0.5 * d, w, 0.72, 0.23, white);
    for (let j = 0; j < 2; j++) {
      b.box(0, 2.54 + j * 4.06, d * 0.5 + 0.04, w * 0.74, 2.41, 0.1, glass, F.Glazing);
      b.box(0, 1.31 + j * 4.06, d * 0.5 + 0.17, w * 0.92, 0.16, 0.33, stone);
    }
  });
}
function auditorium(b: Pieces) {
  // Fan of offices, the curved south concourse and the open steel grid
  // share the circular meeting hall. Photo 34 shows the tall split pylon.
  const p = { x: 620, z: -447, yaw: 0 };
  arc(b, p, 14.7, 25.6, -2.94, -0.2, 30, (w, d, _t, i) => {
    b.box(0, 7.26, 0, w, 14.52, d, 0x804438);
    b.box(0, 14.73, 0, w + 0.04, 0.57, d + 0.61, stone);
    b.box(0, 15.12, 0.5 * d, w, 0.52, 0.21, trim);
    b.box(0, 15.12, -0.5 * d, w, 0.52, 0.21, trim);
    for (let j = 0; j < 4; j++) {
      const y = 2.02 + j * 3.6;
      b.box(0, y, d * 0.5 + 0.04, w - 0.12, 2.44, 0.17, glass, F.Glazing);
      b.box(0, y - 1.57, d * 0.5 + 0.11, w + 0.28, 0.33, 0.44, white);
      if (i % 2 === 0) b.box(0.49 * w, y - 0.12, d * 0.5 + 0.21, 0.28, 3.62, 0.52, stone);
    }
  });
  b.frame(p);
  b.put("drum", 1.7, 5.73, -1.04, 26, 11.46, 26, 0x4e6b78, F.Glazing);
  for (let f = 0; f < 4; f++) b.put("ring", 1.7, f * 3.55 + 0.31, -1.04, 26.65, 0.36, 26.65, trim);
  b.put("cone", 1.7, 12.78, -1.04, 26.7, 2.64, 26.7, 0x49474a, F.Steel);
  b.put("ring", 1.7, 14.08, -1.04, 6.1, 0.42, 6.1, white, F.Steel);
  for (let i = 0; i <= 12; i++) {
    const u = i / 12,
      w = 41 - 26 * u;
    b.box(4.7 + 5.7 * u, 16.55 - u * 0.36, -20 + u * 38, w, 0.19, 0.19, stone, F.Steel);
    b.box(4.7 + 5.7 * u, 15.66 - u * 0.36, -20 + u * 38, w, 0.16, 0.16, trim, F.Steel);
    b.box(
      -15.66 + 3.31 * i,
      16.5,
      -1,
      0.145,
      0.21,
      38.15,
      white,
      F.Steel,
      Math.atan2(18.7 - i * 2.15, 38),
    );
  }
  for (const s of [-1, 1]) {
    const x = s > 0 ? 13.7 : 22.8,
      z = s > 0 ? 20 : -22;
    b.box(x, 11, z, 6.12, 22, 4.91, glass, F.Glazing);
    for (const k of [-1, 1]) b.box(x + k * 2.69, 11.94, z, 1.15, 23.88, 5.93, white);
    for (let j = 0; j <= 6; j++) b.box(x, 3 * j + 0.3, z, 4.71, 0.55, 5.27, stone);
    b.post(x, 23.57, z, 0.39, 10.25, trim);
  }
}
export function special(b: Pieces, p: Wing) {
  if (p.id === "music") {
    musicPlaza(b, p);
    return true;
  }
  if (p.id === "north-dining-1") {
    northHall(b, p);
    return true;
  }
  if (p.kind === "dining") {
    refectory(b, p);
    return true;
  }
  if (p.id === "south-hall-1") {
    diningAnnex(b);
    return true;
  }
  if (p.id === "activity-3") {
    auditorium(b);
    return true;
  }
  if (p.kind === "gym") {
    sportHall(b, p);
    return true;
  }
  return false;
}
