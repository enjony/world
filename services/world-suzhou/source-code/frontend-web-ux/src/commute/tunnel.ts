import type { Vec, Point } from "../geography";
import type { Batch } from "../mesh";
import { Display } from "../finishes";
import type { Landmark, Sign } from "../region/landmark";
import {
  bends,
  east,
  height,
  lane,
  laneWidth,
  laneCount,
  median,
  passage,
  station,
  total,
  west,
  width,
} from "./crossing";
import { signage } from "./signage";
import { excavate } from "./excavation";

const top = 5.62;
function at(s: number, u: number, h: number): Vec {
  const p = station(s);
  // Bisect the tangents at vertices so both sides keep a common seam.
  const yaw = (station(s - 0.2).yaw + station(s + 0.2).yaw) * 0.5;
  return [p.x + Math.cos(yaw) * u, height(s) + h, p.z + Math.sin(yaw) * u];
}

function canopy(b: Batch, s: number, d: number, detail: boolean) {
  const mat = 0xdcddd9;
  const w = width(s);
  const start = s - d * 36;
  // The central spine splits into two cantilevered white fans. Alternating
  // sandblasted panels and hoops follow a quarter ellipse, not a flat awning.
  for (const side of [-1, 1]) {
    const point = (n: number, t: number, lift = 0) => {
      const k = (n / 16) * Math.PI * 0.5;
      const x = side * (0.16 + (w + 0.15) * (1 - Math.cos(k)));
      const y = 1.25 + Math.sin(k) * 7.6 + lift;
      const [a, , z] = at(start + d * t, x, 0);
      return [a, height(s) + y + (1 - t / 36) * 1.15, z] as Vec;
    };
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 9; j++) {
        const l = 4 * j,
          r = l + 4;
        const q = [point(i, l), point(i + 1, l), point(i + 1, r), point(i, r)] as const;
        if (side * d === -1) b.quad(...q, j % 2 ? 0x899da5 : 0xc7d0cd);
        else b.quad(q[3], q[2], q[1], q[0], j % 2 ? 0x899da5 : 0xc7d0cd);
      }
      for (let j = 0; j <= 9; j += detail ? 1 : 3)
        b.beam(point(i, j * 4), point(i + 1, j * 4), j ? 0.26 : 0.66, j ? 0.24 : 0.58, mat);
      if (i % 4 === 0) b.beam(point(i, 0), point(i, 36), 0.16, 0.23, mat);
    }
    b.beam(point(16, 0), point(16, 36), 0.4, 0.45, mat);
    for (let j = 0; j <= 36; j += 9)
      b.beam(at(start + d * j, 0.18 * side, 0), point(0, j, 0.25), 0.36, 0.52, mat);
  }
  const front = station(start);
  b.box(front.x, height(s) + 10.04, front.z, 11.1, 1.65, 0.3, 0x24566c, front.yaw);
}

function draw(b: Batch, detail: boolean) {
  const beamColor = 0x384049;
  const emit = (on: boolean) => {
    b.surface = on ? Display : 0;
  };
  // End the open trenches right at the portal. Include every survey turn
  // and every tangent break in the height profile in the ring sequence.
  const breaks = new Set([
    ...bends,
    0,
    24,
    west,
    376,
    400,
    total - 400,
    total - 376,
    east,
    total - 24,
    total,
  ]);
  for (let s = 0; s < total; s += 8) breaks.add(s);
  const spans = [...breaks].sort((a, c) => a - c);
  for (let i = 1; i < spans.length; i++) {
    const s = spans[i - 1]!,
      t = spans[i]!;
    const roof = s >= west && t <= east;
    if (!detail && roof && s > west + 32 && t < east - 32) continue;
    const left = width(s),
      right = width(t);
    function band(u: number, y: number, v: number, h: number, c: number, du = u, dv = v) {
      b.quad(at(s, u, y), at(s, v, h), at(t, dv, h), at(t, du, y), c);
    }
    band(-left, 0, left, 0, roof ? 0x47494d : 0x555960, -right, right);
    for (const side of [-1, 1]) {
      const a = side * left,
        r = side * right,
        m = side * median;
      const base = 0x929795;
      const hs = roof ? top : 1.1 - height(s),
        ht = roof ? top : 1.1 - height(t);
      function wall(
        u: number,
        v: number,
        lo: number,
        hi: number,
        endHi: number,
        c: number,
        reverse: boolean,
      ) {
        const a = at(s, u, lo),
          d = at(s, u, hi),
          e = at(t, v, endHi),
          f = at(t, v, lo);
        if (reverse) b.quad(f, e, d, a, c, base);
        else b.quad(a, d, e, f, c, base);
      }
      wall(a, r, 0, hs, ht, roof ? 0xf1eee8 : 0xe0e1df, side < 0);
      wall(m, m, 0, roof ? top : 1, roof ? top : 1, roof ? 0xf1eee8 : 0xdbd9ce, side > 0);
      if (!roof) {
        b.quad(
          at(s, a, hs),
          at(s, a + side * 0.48, hs),
          at(t, r + side * 0.48, ht),
          at(t, r, ht),
          0xaaaead,
        );
        wall(a + side * 0.44, r + side * 0.44, 0, hs, ht, 0x777d7a, side > 0);
      }
      for (const [outer, sign, end] of [
        [a, -side, r],
        [m, side, m],
      ] as const) {
        const kerb = outer + sign * 0.44,
          tail = end + sign * 0.44;
        band(outer, 0.18, kerb, 0.18, 0xb5b4ae, end, tail);
        wall(kerb, tail, 0, 0.18, 0.18, 0x787b78, sign > 0);
        band(
          kerb + sign * 0.18,
          0.013,
          kerb + sign * 0.34,
          0.013,
          0xe8e5da,
          tail + sign * 0.18,
          tail + sign * 0.34,
        );
        if (!detail) continue;
        if (roof) {
          const lamp = outer + sign * 0.83,
            lampEnd = end + sign * 0.83;
          band(
            lamp,
            top - 0.21,
            lamp + sign * 0.52,
            top - 0.21,
            0x151e28,
            lampEnd,
            lampEnd + sign * 0.52,
          );
          emit(true);
          for (const offset of [0.06, 0.3]) {
            band(
              lamp + sign * offset,
              top - 0.25,
              lamp + sign * (offset + 0.15),
              top - 0.25,
              0xffffff,
              lampEnd + sign * offset,
              lampEnd + sign * (offset + 0.15),
            );
          }
          emit(false);
          wall(outer + sign * 0.025, end + sign * 0.025, top - 0.55, top, top, beamColor, sign > 0);
        }
        const panel = (h: number, c: number) =>
          b.beam(at(s, outer + sign * 0.04, h), at(t, end + sign * 0.04, h), 0.06, 0.046, c);
        panel(1.2, 0x929d9e);
        if (roof) panel(3.56, 0x9ba3a3);
        b.beam(
          at(s, outer + sign * 0.021, 0.2),
          at(s, outer + sign * 0.021, hs - 0.24),
          0.045,
          0.034,
          0x899499,
        );
        emit(true);
        b.beam(
          at(s, outer + sign * 0.08, 0.54),
          at(s + 0.32, outer + sign * 0.08, 0.54),
          0.092,
          0.079,
          0xabffe2,
        );
        emit(false);
      }
      const count = laneCount(s);
      if (Math.round(s) % 16 === 0)
        for (let j = 1; j < count; j++) {
          const u = side * (median + laneWidth(s) * j);
          const v = side * (median + laneWidth(t) * j);
          b.quad(
            at(s, u - 0.087, 0.019),
            at(s, u + 0.087, 0.019),
            at(Math.min(t, s + 6), v + 0.087, 0.019),
            at(Math.min(t, s + 6), v - 0.087, 0.019),
            0xf3efe2,
          );
        }
      if (roof) {
        band(a, top, m, top, 0x262d37, r, m);
        if (detail && Math.round(s) % 48 === 0) {
          for (let j = 0; j < count; j++) {
            const u = side * (median + laneWidth(s) * (j + 0.5));
            emit(true);
            for (const k of [-1, 1])
              b.beam(at(s, u + k * 0.34, top - 0.79), at(s, u, top - 1.11), 0.1, 0.085, 0x3ff4b8);
            emit(false);
          }
          b.beam(at(s, m, top - 0.3), at(s, a, top - 0.3), 0.34, 0.55, beamColor);
        }
      }
    }
    if (!roof) band(-median, 1, median, 1, 0x718946);
  }
  for (const [s, d] of [
    [west, 1],
    [east, -1],
  ] as const) {
    const w = width(s);
    b.quad(at(s, -w, top), at(s, w, top), at(s, w, top + 2.1), at(s, -w, top + 2.1), 0x858c92);
    canopy(b, s, d, detail);
  }
}

const sign = (s: number, d: number): Sign => {
  const p = station(s - d * 36);
  return {
    at: [p.x - d * Math.sin(p.yaw) * 0.17, height(s) + 10.04, p.z + d * Math.cos(p.yaw) * 0.17],
    angle: p.yaw + (d < 0 ? Math.PI : 0),
    w: 10.9,
    h: 1.6,
    title: "独墅湖南隧道",
    color: "#24566c",
  };
};
function trench(s: number, t: number): Point[] {
  return [
    [s, -1],
    [s, 1],
    [t, 1],
    [t, -1],
  ].map(([v, i]) => {
    const [x, , z] = at(v!, i! * (width(s) + 1.5), 0);
    return [x, z];
  });
}
export const tunnel: Landmark = {
  id: "dushu-south",
  name: "独墅湖南隧道",
  x: 7085,
  z: 6248,
  radius: 1405,
  spawn: [...lane(9), station(9).yaw, -0.045],
  solid: [],
  exclude: [],
  openSpace: [trench(0, west), trench(east, total)],
  passage,
  excavate,
  draw,
  lettering: signage,
  signs: [sign(west, 1), sign(east, -1)],
  keepClear: (x, z) => !!passage(x, z),
};
