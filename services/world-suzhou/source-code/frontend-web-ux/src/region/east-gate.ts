import { Glass, TowerGlass } from "../finishes";
import { courtsPaths, openSpace, paving, fixtures, trees } from "./gate-courts";
import type { Kit } from "./sculta-parts";
import solids from "../../../../data/survey/landmarks/orient.json" with { type: "json" };
import { frame, type Batch } from "../mesh";
import { type Vec } from "../geography";
import { panel, silver } from "./east-kit";
import { centre, course } from "./gate-centre";
import {
  eave,
  galleryDepth,
  galleryEdge,
  podiumWings,
  podiumDeck,
  podiumSpring,
  vaultY,
} from "./gate-podium";
import {
  barrel,
  base,
  bronzeAt,
  exclude,
  gate,
  localPlan,
  setback,
  solid,
  archHeight,
  roof,
  inlayTop,
  shaftLevel,
  shaftCourses,
  serviceBands,
  vaultDepth,
  widthAt,
  wingEdge,
} from "./gate-plan";
import type { Landmark } from "./landmark";
import { addSolids, type Position } from "./sculta-parts";

const brass = 0xc9c4bb;
function shafts(b: Batch, at: Position, detail: boolean, fins?: Kit) {
  // The bands return onto the recessed spandrels and continue overhead on
  // the inside faces. They never bridge across the free space under the arch.
  const n = shaftCourses;
  for (const s of [-1, 1]) {
    const p = (u: number, y: number, v: number) => at(s * u, y, setback + v);
    for (let j = 0; j < n; j++) {
      const y = shaftLevel(j),
        hi = shaftLevel(j + 1);
      const exposed = y < archHeight,
        truss = serviceBands.includes(j);
      if (!detail && !truss) continue;
      const gap = widthAt(y),
        tau = bronzeAt(y),
        next = bronzeAt(hi);
      const band = truss ? 1.03 : 0.38;
      const glass = y > 222 ? 0xb7cadb : y > 134 ? 0x92afc5 : 0x68889e;
      const lo = hi - band;
      const belt = (v: number) =>
        [p(tau, y, v), p(wingEdge, y, v), p(wingEdge, hi, v), p(next, hi, v)] as const;
      for (const side of [-1, 1]) {
        const v = side * 22.8,
          l = side * 20.92;
        if (detail) panel(b, ...belt(v + side * 0.065), glass, 13, j * 29, false, TowerGlass);
        b.surface = 0;
        b.quad(
          p(bronzeAt(lo), lo, v + side * 0.13),
          p(wingEdge, lo, v + side * 0.13),
          p(wingEdge, hi, v + side * 0.13),
          p(next, hi, v + side * 0.13),
          silver,
        );
        b.quad(
          p(widthAt(lo), lo, l + side * 0.16),
          p(bronzeAt(lo), lo, l + side * 0.16),
          p(next, hi, l + side * 0.16),
          p(widthAt(hi), hi, l + side * 0.16),
          brass,
        );
        if (truss && detail) {
          const width = (wingEdge - Math.max(tau, next)) / 12;
          for (let k = 0; k < 12; k++) {
            const h = (i: number) =>
              p(wingEdge - i * width, i % 2 === 0 ? y + 0.23 : hi - 0.47, v + side * 0.32);
            b.beam(h(k), h(k + 1), 0.24, 0.39, 0xd9d6c3);
          }
        }
      }
      b.surface = 0;
      if (detail)
        panel(
          b,
          p(wingEdge + 0.043, y, -22.8),
          p(wingEdge + 0.043, y, 22.8),
          p(wingEdge + 0.043, hi, 22.8),
          p(wingEdge + 0.043, hi, -22.8),
          0x425f78,
          9,
          j * 71,
          false,
          TowerGlass,
        );
      b.surface = 0;
      b.quad(
        p(wingEdge + 0.18, lo, -22.79),
        p(wingEdge + 0.18, lo, 22.79),
        p(wingEdge + 0.18, hi, 22.79),
        p(wingEdge + 0.18, hi, -22.79),
        truss ? 0xbda890 : silver,
      );
      if (exposed && !fins) {
        const r = gap - 0.27;
        if (r > 0.1) {
          const color = truss ? brass : 0x8c9fa5;
          b.beam(p(r, y + 0.14, -21.17), p(r, y + 0.14, 21.17), 0.92, 0.34, color);
        }
      }
    }
    if (detail && fins) {
      // The dark spandrel wraps the jamb. Its two ends follow the bronze
      // seam while the narrow return follows the narrowing arch. Rotate
      // the opposite part through 180° to preserve the original winding.
      const jamb = { JambFin: fins.JambFin! },
        arch = { ArchFin: fins.ArchFin! };
      for (let j = 0; j < n; j++) {
        const y = shaftLevel(j);
        if (y < archHeight) {
          const point = (u: number, h: number, v: number) => {
            const lip = widthAt(y + h) - 0.72,
              edge = bronzeAt(y + h);
            return p(u <= 0.25 ? lip + u * 3.52 : edge, y + h, s * v);
          };
          addSolids(b, point, jamb);
          // A narrow silver arris catches light on the edge, even as the
          // rest of the soffit stays in shade looking up from the square.
          b.quad(
            point(-0.007, 0.72, -22.42),
            point(-0.007, 0.72, 22.42),
            point(-0.007, 0.83, 22.42),
            point(-0.007, 0.83, -22.42),
            0x8198aa,
          );
        } else {
          addSolids(b, (u, h, v) => p(u * bronzeAt(y + h), y + h, s * v), arch);
        }
      }
      // At the vaulted crown the surface curls away from the vertical.
      for (let j = 0; j < 5; j++) {
        const y = barrel + ((inlayTop - barrel) * j) / 5;
        const depth = vaultDepth(y, true);
        addSolids(b, (u, h, v) => p(u * bronzeAt(y + h), y + h, s * (depth + v - 20.92)), arch);
      }
    }
    if (detail) {
      for (const face of [-1, 1]) {
        // Long silver fins keep the two front leaves separate from the arch.
        for (let i = 0; i <= 21; i++) {
          const u = wingEdge - i * 2;
          const a = 22.98 * face;
          b.quad(
            p(u - 0.065, base, a),
            p(u + 0.065, base, a),
            p(u + 0.065, barrel, a),
            p(u - 0.065, barrel, a),
            i % 4 === 0 ? 0xb2c4cc : 0x99b4bf,
          );
        }
        for (let i = 1; i < localPlan.seam.length; i++) {
          const [lo, u] = localPlan.seam[i - 1]!,
            [top, v] = localPlan.seam[i]!;
          b.beam(
            p(u!, lo!, face * (vaultDepth(lo!) + 0.09)),
            p(v!, Math.min(top!, roof - 0.3), face * (vaultDepth(top!) + 0.09)),
            0.46,
            0.42,
            0x536a74,
          );
        }
      }
      // Short maintenance rails stand proud of each curved roof in the
      // SWA and sbp obliques. Keep a clear recess between the two leaves.
      b.beam(p(19, roof + 3.25, 0), p(69, roof + 3.25, 0), 0.46, 0.52, 0x788b94);
      b.beam(p(43, roof - 0.12, 0), p(43, roof + 3.2, 0), 2.25, 1.9, 0x586775);
      b.beam(p(43, roof + 0.1, 0), p(33, roof + 3.2, 0), 0.22, 0.32, 0x728a94);
      b.beam(p(43, roof + 0.1, 0), p(54, roof + 3.2, 0), 0.22, 0.32, 0x728a94);
      for (let j = 0; j <= 14; j++) {
        if (j === 7) continue;
        const a = (Math.PI * j) / 14,
          h = barrel + (roof - barrel) * Math.sin(a),
          v = 22.8 * Math.cos(a);
        b.beam(p(bronzeAt(h), h + 0.08, v), p(wingEdge, h + 0.08, v), 0.21, 0.23, 0xb6c7cd);
      }
      for (let k = 0; k < 6; k++) {
        const h = barrel + ((roof - barrel) * k) / 6;
        b.beam(
          p(wingEdge + 0.07, h, -vaultDepth(h)),
          p(wingEdge + 0.07, h, vaultDepth(h)),
          0.21,
          0.3,
          silver,
        );
      }
    }
  }
}

function galleries(b: Batch, at: Position, detail: boolean) {
  for (const [i, { ring, street, rear }] of podiumWings.entries()) {
    const sign = i === 0 ? -1 : 1;
    for (let j = 0; j < 5; j++) {
      const y = j * (podiumDeck / 5);
      if (detail)
        course(b, at, ring, y + 0.4, y + 5.69, 0.12, j < 3 ? 0x355764 : 0x536f7a, TowerGlass);
      if (detail || j === 2 || j === 4)
        course(b, at, ring, y + 5.7, y + 6.7, 0.22, j === 4 ? 0xd0ccbc : 0x9eaaa9);
    }
    course(b, at, street, 45.32, 46.01, 0.14, silver);
    if (!detail) continue;
    course(b, at, street, podiumDeck + 0.31, 45.32, 0.1, 0x536f7a, TowerGlass);
    course(b, at, street, 39.32, 40.12, 0.18, 0x9eaaa9);
    course(b, at, rear, podiumDeck + 0.1, eave - 0.19, 0.07, 0x496466, Glass);
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j]!,
        d = ring[(j + 1) % ring.length]!;
      const n = Math.round(Math.hypot(d[0] - a[0], d[1] - a[1]) / 4.8);
      for (let k = 0; k < n; k++) {
        const u = a[0] + ((d[0] - a[0]) * k) / n,
          v = a[1] + ((d[1] - a[1]) * k) / n;
        b.beam(
          at(u, 0, v),
          at(u, v < -3 ? 45.8 : podiumDeck, v),
          0.42,
          0.42,
          k % 3 === 0 ? 0xb3c2c3 : 0x819397,
        );
      }
    }
    // Entrance canopies only along the lake elevation. Follow the slight
    // skew of the surveyed base. Glazed light boxes face the inland court.
    for (let k = 0; k < 5; k++) {
      const u = sign * (34 + 11.2 * k);
      const v = -50.9 + (Math.abs(u) - 30) * (sign > 0 ? 0.027 : 0.013);
      const q = (x: number, z: number, y: number) => at(u + x, y, v + z);
      b.quad(
        q(-5.52, -5.1, 7.1),
        q(5.52, -5.1, 7.1),
        q(5.52, 0.7, 7.1),
        q(-5.52, 0.7, 7.1),
        0x91acb5,
      );
      b.beam(q(-5.52, -5.1, 7.1), q(5.52, -5.1, 7.1), 0.21, 0.32, 0xd5d0b4);
      for (const dx of [-4.7, 4.7])
        b.beam(q(dx, -4.7, 7.06), q(dx, 0.7, 9.45), 0.13, 0.16, 0xaabfca);
    }
  }
  for (const shift of [0, -galleryDepth]) {
    const q = (u: number, y: number, offset = 0): Vec =>
      at(u, y, galleryEdge(u) + shift + (shift === 0 ? 0.18 + offset : -0.28 - offset));
    const topAt = (u: number) =>
      shift === 0 ? eave : vaultY(1 + shift / (galleryEdge(u) - podiumSpring));
    for (let j = 0; j < 20; j++) {
      const u = (j - 10) * 3,
        v = u + 3;
      const roof = topAt(u);
      b.beam(q(u, roof), q(v, topAt(v)), 0.61, 0.56, 0xbaafa0);
      if (!detail) continue;
      // Suzhou Center3.jpg. Two scales of glazing on the projecting
      // footbridge girders, narrow exterior fins, and a raised roof guard.
      b.surface = Glass;
      for (const [low, high] of [
        [24.65, 31.45],
        [31.52, roof - 0.15],
      ] as const) {
        const light = shift === 0 ? 0x668074 : Math.abs(u) < 17 ? 0xa5b4bc : 0x59717c;
        b.quad(
          q(u, low),
          q(v, low),
          q(v, high),
          q(u, high),
          low < 25 ? 0xbcc5c5 : light,
          low < 25 ? 0x75838a : 0x64757d,
        );
      }
      b.surface = 0;
      b.beam(q(u, 24.35), q(v, 24.35), 0.51, 0.69, silver);
      b.beam(q(u, 24.35, 0.16), q(u, roof - 0.11, 0.16), 0.118, 0.14, 0x324550);
      b.beam(
        q(u, j % 2 === 0 ? 25 : 31, 0.11),
        q(v, j % 2 === 0 ? 31 : 25, 0.11),
        0.3,
        0.35,
        0xb8bdbc,
      );
      for (const h of [25.42, 30.2, 31.6, 33.28, 34.92, 36.56, 38.2, 39.84, 41.48, 43.12]) {
        if (h + 0.19 > roof) continue;
        const top = h + 0.19;
        b.quad(q(u, h, 0.39), q(v, h, 0.39), q(v, top, 0.39), q(u, top, 0.39), 0x23303a);
        b.quad(q(u, top, 0.06), q(v, top, 0.06), q(v, top, 0.4), q(u, top, 0.4), 0x586468);
      }
      if (shift) {
        b.beam(q(u, roof), q(u, roof + 1.45, 0.28), 0.12, 0.12, 0x26373e);
        b.beam(q(u, roof + 1.45, 0.28), q(v, topAt(v) + 1.45, 0.28), 0.21, 0.18, 0x37464a);
      }
    }
  }
}

function draw(b: Batch, detail: boolean, trim?: Kit) {
  const { at } = frame(b, gate.x, gate.z, gate.angle);
  addSolids(b, at, solids, (name) => !name.endsWith("Vault"));
  if (detail && trim) {
    const { JambFin, ArchFin, ...fixed } = trim;
    if (!JambFin || !ArchFin) throw Error("Missing arch sections");
    addSolids(b, at, fixed);
  }
  centre(b, at, detail);
  shafts(b, at, detail, detail ? trim : undefined);
  galleries(b, at, detail);
}

export const orient: Landmark = {
  id: "orient",
  name: "东方之门",
  x: gate.x,
  z: gate.z,
  radius: 498,
  solid: [...solid, ...fixtures],
  trees,
  courts: courtsPaths,
  openSpace,
  paving,
  exclude,
  spawn: [4524, -514, -1.87276, 0.4118],
  draw,
};
