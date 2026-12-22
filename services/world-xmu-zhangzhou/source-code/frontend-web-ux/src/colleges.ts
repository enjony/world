import { Pieces, Finish as F, trim, white, stone, glass, red } from "./kit";
import { local, stairTower, type Wing } from "./survey";

const sides = [-1, 1] as const;
const sea = 0x396171,
  bronze = 0x625750,
  green = 0x427176;
type Tower = NonNullable<ReturnType<typeof stairTower>>;

function glassStair(b: Pieces, t: Tower, lab: boolean, arts: boolean) {
  const { w, d, h } = t;
  b.frame(t);
  b.box(0, h * 0.46, 0, w - 0.71, h * 0.92, d - 0.25, lab ? 0x325360 : green, F.Glazing);
  b.box(0, h * 0.5, -d * 0.38, w, h, d * 0.26, white);
  const step = (h - 1.16) / Math.round(h / 3.56);
  for (let y = 0.05; y < h - 0.6; y += step) {
    b.box(0, y + 0.08, 0.06, w - 0.22, 0.16, d + 0.11, arts ? white : trim, F.Steel);
    b.tier(1);
    b.box(0, y + step * 0.42, 0.15, w - 0.47, 0.115, d + 0.13, 0x8fa3a5, F.Steel);
    if (!arts)
      b.box(
        0,
        y + step * 0.5,
        d * 0.5 - 0.37,
        w - 0.69,
        0.164,
        step * 1.44,
        0xa1a9a4,
        F.Steel,
        0,
        0,
        0.4,
      );
    b.tier(0);
  }
  for (const s of sides) {
    b.box(s * (w * 0.5 - 0.35), h * 0.5, -0.09, 0.82, h, d + 0.14, stone);
    b.box(s * (w * 0.5 - 0.29), h * 0.5, d * 0.5, 0.93, h + 0.16, 0.52, white);
    for (let i = 1; i < 3; i++) {
      b.box(s * w * 0.15 * i, h * 0.458, d * 0.51, 0.12, h * 0.916, 0.16, trim, F.Steel);
    }
    if (arts) b.post(s * 0.97, h + 0.6, 0.3, 0.23, 4.85, trim);
  }
  b.box(0, h * 0.91, 0.05, w + 1.83, 0.41, d + 2.15, white);
  b.box(0, h * 0.918, 0.1, w + 1.96, 0.113, d + 2.3, bronze, F.Steel);
  b.box(0, h - 0.32, -d * 0.39, w + 0.67, 0.71, d * 0.43 + 0.2, white);
  if (!lab && !arts) {
    for (const s of sides) {
      b.box(s * (w * 0.5 - 0.39), h - 3.7, 0, 0.31, 0.34, d * 1.25, white, F.Steel, 0, 0.55);
    }
  }
}

function glassGable(b: Pieces, p: Wing) {
  // The outer ends of the economics wings use a pitched glass screen.
  const { w, d, h, rise } = p;
  for (const s of sides) {
    b.frame({ ...local(p, s * w * 0.5, 0), yaw: p.yaw + (s * Math.PI) / 2 });
    b.box(0, h * 0.42, 0.13, d - 0.42, h * 0.79, 0.49, stone);
    b.box(-0.21 * d, h * 0.53, 0.42, 3.09, h * 0.94, 0.21, green, F.Glazing);
    b.box(0, h - 1, 0.19, d - 0.49, 2.31, 0.24, green, F.Glazing);
    b.put("gable", 0, h + rise * 0.5 + 0.19, 0, d, rise, 0.65, green, F.Glazing);
    for (const side of sides)
      b.box(
        side * d * 0.25,
        h + 0.43 + rise * 0.5,
        0.29,
        Math.hypot(d * 0.5, rise) + 0.92,
        0.44,
        0.63,
        white,
        F.Masonry,
        0,
        0,
        -side * Math.atan2(rise, d * 0.5),
      );
    for (let floor = 1; floor < p.levels - 1; floor++) {
      for (const gap of [1.5, 2.64])
        b.box(gap, ((floor + 0.48) * h) / p.levels, 0.41, 0.56, 1.7, 0.19, glass, F.Glazing);
    }
  }
}

function commonRoom(b: Pieces, p: Wing) {
  for (const s of sides) {
    b.frame({ ...local(p, s * (p.w * 0.5 - 3.74), 0), yaw: p.yaw });
    b.put("drum", 0, 5.65, 0, 10.34, 10.6, p.d + 2.9, green, F.Glazing);
    b.put("cone", 0, 11, 0, 10.64, 0.63, p.d + 3.2, stone, F.Steel);
    for (let f = 0; f < 5; f++) {
      b.put("ring", 0, 1.47 + f * 2.15, 0, 10.51, 0.18, p.d + 3.12, trim, F.Steel);
    }
  }
}

// Profiles derived from the public gallery. Engineering has green curtain
// walls, humanities has deep galleries, labs have a shaded roof terrace.
export function college(b: Pieces, p: Wing) {
  const lab = p.id.startsWith("biochem-");
  const arts = p.id.startsWith("humanities-");
  const tech = p.id.startsWith("technology-");
  const econ = p.id.startsWith("economics-");
  if (!(lab || arts || tech || econ) || p.kind === "utility") return false;
  const curtain = p.id.startsWith("technology-glass");
  const { h, w, d, levels } = p;
  const step = h / levels;
  const bays = Math.max(3, Math.round(w / (lab ? 6.82 : 5.44))),
    span = w / bays;
  const ledge = arts ? 1.78 : lab ? 0.87 : curtain ? 0.27 : 1.03;
  b.frame(p);
  b.box(0, 0.16, 0, w + 0.4, 0.32, d + 0.47, trim, F.Stone);
  b.box(0, h / 2, 0, w - 0.73, h, d - ledge * 2 - 0.39, curtain ? sea : glass, F.Glazing);
  for (const s of sides) {
    b.box(
      s * (w / 2 - 0.33),
      h * 0.5,
      0,
      0.73,
      h,
      d - 0.34,
      arts || econ ? 0x9f4832 : white,
      arts || econ ? F.Brick : F.Masonry,
    );
    b.box(
      s * (w / 2 + 0.02),
      h * 0.51,
      0,
      0.13,
      h * 0.94,
      d * (arts ? 0.72 : 0.39),
      tech || lab ? green : glass,
      F.Glazing,
    );
  }
  for (let i = 0; i <= levels; i++) {
    const y = i * step;
    b.box(0, y + 0.16, 0, w + 0.15, 0.33, d + 0.36, white);
    if (i === levels) break;
    for (const s of sides) {
      const z = s * (d * 0.5 - ledge);
      const open = arts || (econ && i > 0);
      b.box(
        0,
        y + 0.54,
        z,
        w - 0.41,
        0.87,
        0.33,
        (arts && i < 3) || (econ && i === 0) ? 0xa34731 : stone,
      );
      b.box(0, y + step - 0.21, z, w - 0.22, 0.41, 0.45, 0xb3b5b0);
      if (!curtain) b.box(0, y + step - 0.56, z + s * 0.25, w, 0.18, ledge + 0.53, trim);
      if (open || lab) {
        b.box(0, y + 0.93, s * (d * 0.5 - 0.08), w - 0.12, 0.15, 0.24, 0xb9b9aa, F.Steel);
        b.box(
          0,
          y + 0.52,
          s * (d * 0.5 - 0.21),
          w,
          0.54,
          0.15,
          arts ? stone : sea,
          arts ? F.Masonry : F.Glazing,
        );
      }
      if (tech || lab) {
        b.tier(1);
        for (let n = 0; n < 3; n++)
          b.box(
            0,
            y + step - 0.44 + n * 0.15,
            s * (d * 0.5 + 0.024),
            w - 0.27,
            0.082,
            0.54,
            0xabb9b8,
            F.Steel,
          );
      }
      b.tier(1);
      for (let k = 0; k < bays; k++) {
        const x = (k + 0.5) * span - w * 0.5;
        b.box(
          x,
          y + step * 0.54,
          z + s * 0.035,
          span - 0.19,
          step * 0.61,
          0.1,
          (k + i) % 4 === 0 ? 0x33484b : tech ? sea : glass,
          F.Glazing,
        );
        for (const a of [-1, 0, 1])
          b.box(
            x + a * 0.236 * span,
            y + step * 0.56,
            z + s * 0.16,
            0.072,
            step * 0.65,
            0.12,
            0xadb7b3,
            F.Steel,
          );
        if (open) b.box(x, y + 0.59, s * (d * 0.5 - 0.1), 0.053, 0.84, 0.077, bronze, F.Steel);
      }
      b.tier(0);
    }
  }
  for (const s of sides)
    for (let j = 0; j <= bays; j++) {
      const x = span * j - w / 2;
      if (!curtain) b.box(x, h * 0.5, s * (d * 0.5 - 0.225), 0.38, h, 0.44, white);
      b.box(x, h * 0.5, s * (d * 0.5 - ledge), 0.265, h, 0.41, lab ? 0x728389 : stone);
    }
  for (const s of sides) {
    const z = d * 0.5;
    b.box(0, 1.46, s * (z - 0.067), span - 0.37, 2.89, 0.33, 0x2d4349, F.Glazing);
    b.box(0, 3.19, s * (z + 0.49), span + 1.78, 0.27, 2.11, white);
    for (const a of sides) b.box(a * span * 0.41, 1.52, s * z, 0.33, 3.04, 0.48, trim);
  }
  if (!p.rise) {
    b.box(0, h + 0.31, 0, w + 1.86, 0.35, d + 2.64, white);
    if (lab)
      for (const s of sides) {
        b.box(0, h + 1.52, s * (d / 2 + 0.26), w + 2.4, 0.24, 1.54, white, F.Steel);
        for (let k = 0; k <= bays; k++)
          b.box(k * span - w * 0.5, h + 0.91, s * d * 0.5, 0.23, 1.54, 0.22, trim, F.Steel);
      }
  } else {
    b.box(0, h + 0.35, 0, w + 2.19, 0.39, d + 2.85, white);
    b.put(
      "hip",
      0,
      h + 0.47 + p.rise / 2,
      0,
      w + 1.28,
      p.rise,
      d + 1.31,
      lab ? red : 0xc06a54,
      F.Tile,
    );
  }
  if (econ && p.rise) glassGable(b, p);
  if (p.id === "economics-south-1") commonRoom(b, p);
  const tower = stairTower(p);
  if (tower) glassStair(b, tower, lab, arts);
  return true;
}
