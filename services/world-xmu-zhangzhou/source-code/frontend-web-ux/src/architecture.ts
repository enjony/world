import { details, dais } from "./beds";
import { college } from "./colleges";
import { readingRoom, stairHall, libraryRear } from "./reading-room";
import { apartments } from "./residences";
import { special } from "./landmarks";
import { threshold } from "./threshold";
import { Pieces, Finish as F, glass, white, tiles, stone, red, trim, dark, reveal } from "./kit";
import { arcadeBays, colonnades, type Wing, local, wings } from "./survey";
import { forecourt, gate, library } from "./library";

const sides = [-1, 1] as const;
const shade = 0x404241;
const panes = [0x455457, 0x526366, 0x333f46, 0x59635e, 0x3e494e];
const masonry = 0xe4e0d4;

function facade(b: Pieces, p: Wing, side: number, short = false) {
  const { h, levels, kind } = p;
  const length = short ? p.d : p.w;
  const z = (short ? p.w : p.d) / 2;
  const offset = local(p, short ? z * side : 0, short ? 0 : z * side);
  b.frame({ ...offset, yaw: p.yaw + (short ? Math.PI / 2 : 0) + (side === 1 ? 0 : Math.PI) });
  const student = kind === "dorm" || kind === "faculty" || kind === "tower";
  const academic = kind === "academic" || kind === "research";
  const court = kind === "court";
  const front = kind === "entry";
  if (short && front) return;
  if (front && side === 1) {
    entry(b, p);
    return;
  }
  const bays = Math.max(2, Math.round(length / (student ? 3.8 : academic ? 4.25 : 3.55)));
  const w = length / bays,
    fh = h / levels;
  const tint = student ? 0xc38772 : court ? 0xcdc5b9 : masonry;
  const windowWidth = w * (academic ? 0.84 : student ? 0.71 : 0.651);
  const doorBay = Math.floor(bays / 2);
  const detailed = kind === "teaching" || kind === "rear" || kind === "court";
  // A dark, recessed window plane with discrete floor and bay framing.
  b.box(0, h / 2, -0.42, length - 0.12, h - 0.11, 0.075, shade, F.Glazing);
  b.box(0, 0.4, -0.12, length, 0.8, 0.34, 0x938579, F.Stone);
  for (let f = 0; f < levels; f++) {
    const y = (f + 0.5) * fh;
    const beam = student ? 0.52 : academic ? 0.57 : 0.48;
    b.box(0, (f + 1) * fh - beam * 0.5, -0.16, length, beam, 0.315, student ? 0xe1d3bd : white);
    if (!detailed)
      b.box(0, f * fh + 0.42, -0.16, length, 0.84, 0.31, student ? tint : f === 0 ? trim : white);
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5) * w - length / 2;
      const door = f === 0 && i === doorBay && (!short || !student);
      const pane = panes[(i * 31 + f * 7 + p.id.length) % panes.length]!;
      if (door) {
        b.box(x, fh * 0.423, -0.16, w * 0.84, fh * 0.846, 0.18, glass, F.Glazing);
        b.box(x, fh * 0.437, -0.032, 0.09, fh * 0.874, 0.25, 0x625c52, F.Steel);
        b.box(x, fh * 0.83, 0.7, w + 0.88, 0.21, 1.97, trim);
        for (const k of sides) b.box(x + k * (w * 0.5 - 0.12), y, 0, 0.24, fh, 0.44, white);
        continue;
      }
      if (detailed) {
        b.put("bay", x, y, -0.155, w, fh, 0.335, tint);
      } else {
        b.box(
          x + (w - windowWidth) / 2 + windowWidth * 0.5 - 0.5 * (w - windowWidth),
          y,
          -0.155,
          w - windowWidth,
          fh - 0.12,
          0.345,
          student && i % 4 === 1 ? white : tint,
        );
      }
      b.tier(detailed ? 1 : 2);
      b.box(x, y + 0.12, -0.276, windowWidth + 0.06, fh * 0.61, 0.13, pane, F.Glazing);
      b.box(x, y - 0.255 * fh, 0.012, windowWidth + 0.18, 0.105, 0.29, trim);
      b.box(x, y + 0.56, -0.15, windowWidth, 0.056, 0.12, 0xb0a897, F.Steel);
      b.box(x, y + 0.12, -0.14, 0.055, fh * 0.58, 0.12, 0xddd4bc, F.Steel);
      b.tier(0);
    }
    if (student && !short) {
      b.box(0, f * fh + 0.82, 0.085, length, 0.125, 0.33, trim);
      b.box(0, f * fh + 0.3, 0.13, length, 0.55, 0.3, 0xad6148);
    }
    if (court || academic) {
      b.tier(1);
      for (let i = 0; i < (court ? 4 : 2); i++)
        b.box(0, f * fh + 1.5 + i * 0.31, 0.14, length, 0.119, 0.34, court ? trim : stone, F.Steel);
      b.tier(0);
    }
  }
  for (let i = 0; i <= bays; i++) {
    const x = i * w - length * 0.5;
    if (i === 0 || i === bays || i % (student ? 4 : 5) === 0) {
      b.box(x, h * 0.5, 0.09, 0.47, h, 0.56, white);
      b.box(x, 1, 0.24, 0.61, 2, 0.61, trim, F.Stone);
    }
  }
  b.box(0, h - 0.27, 0.05, length + 0.46, 0.23, 0.66, white);
  b.box(0, h + 0.017, 0.19, length + 0.39, 0.19, 0.56, 0x806d59, F.Timber);
}

function entry(b: Pieces, p: Wing) {
  const { h, w } = p;
  // Arched classroom entrance towers, red returns and the setback exterior stairs.
  const a = w * 0.69;
  b.box(0, h * 0.44, -0.23, w, h * 0.88, 0.59, 0x985139);
  b.box(0, h * 0.47, 0.07, a - 0.83, h * 0.92, 0.49, glass, F.Glazing);
  b.put("arcade", 0, h * 0.51 + 0.13, 0.42, a, h + 0.26, 1.18, white);
  b.box(0, h * 0.92, 0.24, a, h * 0.21, 1.28, stone);
  b.put("gable", 0, h + 1.23, 0.26, a, 2.66, 1.3, white);
  b.put("archivolt", 0, h * 0.673, 1.12, a * 0.698, h * 0.253, 0.28, trim);
  for (const s of sides) {
    b.box(s * (a * 0.46), h * 0.5, 1.26, 0.41, h + 0.15, 0.7, white);
    b.box(s * (a * 0.366), h * 0.5, 0.94, 0.16, h * 0.92, 0.52, trim);
    b.box(s * (a * 0.34), 1.38, 1.16, 0.72, 2.76, 0.88, trim, F.Stone);
  }
  for (let i = 1; i < p.levels; i++) {
    b.box(0, (i * h) / p.levels, 0.66, a * 0.69, 0.25, 0.48, trim);
    b.box(0, (i * h) / p.levels + 0.61, 0.62, a * 0.69, 0.84, 0.18, 0x696360, F.Steel);
  }
  b.box(0, h * 0.696, 0.54, a * 0.71, 0.33, 0.47, white);
  b.box(0, 3.47, 1.15, a * 0.96, 0.22, 2.31, stone);
}

function roof(b: Pieces, p: Wing) {
  const { kind, w, d, h, rise: r } = p;
  b.frame(p);
  if (kind === "tower") {
    for (const s of sides) {
      b.box(s * (w / 2 - 0.3), h + r * 0.5, 0, 0.46, r, d, white);
      for (let i = -4; i <= 4; i++)
        b.box(
          s * w * 0.24,
          h + r * 0.64,
          (i * d) / 9,
          0.18,
          1.3 * r,
          0.22,
          white,
          F.Steel,
          0,
          0,
          s * 0.76,
        );
    }
    b.box(0, h + r, 0, w + 0.64, 0.31, d + 1.1, white);
    return;
  }
  if (!r) {
    b.box(0, h, 0, w + 0.56, 0.38, d + 0.56, 0xbcbbb1);
    for (const s of sides) b.box(0, h + 0.31, s * d * 0.5, w, 0.56, 0.19, white);
    return;
  }
  b.box(0, h + 0.15, 0, w + 0.92, 0.26, d + 1.25, dark);
  const t = kind === "dorm" ? (p.x < 0 ? 0xbf6958 : 0xac503e) : kind === "court" ? 0xb4543b : tiles;
  const dw = w + 1.35,
    dd = d + 1.8;
  if (kind === "entry") {
    b.put("roof", 0, h + 0.29 + r * 0.5, 0, w + 1.28, r, dd, t, F.Tile);
    b.box(0, h + r + 0.34, 0, 0.43, 0.31, d + 2.48, white);
  } else {
    if (kind === "teaching") {
      b.put("roof", 0, h + 0.27 + r / 2, 0, dd, r, dw, t, F.Tile, Math.PI / 2);
      for (const s of sides)
        b.put(
          "gable",
          (s * w) / 2,
          h + 0.14 + r * 0.5,
          0,
          dd - 0.3,
          r,
          0.37,
          white,
          F.Masonry,
          Math.PI / 2,
        );
    } else b.put("hip", 0, h + 0.27 + r / 2, 0, dw, r, dd, t, F.Tile);
    b.box(0, h + r + 0.28, 0, dw * 0.67, 0.26, 0.39, kind === "dorm" ? 0xc99474 : white);
    for (const s of sides) {
      b.box(0, h + 0.32, (s * dd) / 2, dw + 0.2, 0.24, 0.32, stone);
      if (kind !== "teaching" && kind !== "dorm") continue;
      // Cross-gables and tile vents are spaced from the ridge ends.
      const n =
        kind === "teaching"
          ? p.id.startsWith("public")
            ? 9
            : 11
          : Math.max(1, Math.round(w / 21));
      for (let i = 0; i < n; i++) {
        const x =
          kind === "teaching"
            ? ((i + 0.5) / n - 0.5) * w * 0.59 - 2.1
            : ((i + 0.5) / n - 0.5) * w * 0.8;
        if (kind === "dorm") {
          b.box(x, h * 0.51, s * d * 0.542, 5.8, h * 0.98, 2.38, 0x8e4539);
          for (let f = 0; f < p.levels; f++) {
            b.box(
              x,
              ((f + 0.51) * h) / p.levels,
              s * (d * 0.542 + 1.23),
              3.58,
              1.77,
              0.21,
              glass,
              F.Glazing,
            );
            b.box(x, ((f + 0.17) * h) / p.levels, s * (d * 0.542 + 1.44), 3.96, 0.156, 0.51, white);
          }
          b.put("gable", x, h + 1.15, s * d * 0.538, 6.12, 2.46, d * 0.34, 0xbf725e);
          b.put("roof", x, h + 1.46, s * d * 0.42, 6.49, 2.21, d * 0.61, t, F.Tile);
        } else {
          if ((s > 0 || p.id.endsWith("-b")) && !p.id.startsWith("public")) continue;
          if (p.id.startsWith("public") && i === 4) continue;
          const z = s * dd * 0.202;
          const slope = s * Math.atan2(r * 0.87, d / 2);
          b.box(x, h + r * 0.568, z, 2.36, 0.17, 4.62, 0x748991, F.Glazing, 0, slope);
          for (const k of sides)
            b.box(x + k * 1.16, h + r * 0.61, z, 0.13, 0.2, 4.73, trim, F.Steel, 0, slope);
        }
      }
      if (kind === "teaching" && s < 0 && p.id.startsWith("main")) {
        b.box(-w * 0.45, h + 0.14, 0, 10.12, 1.46, d + 0.08, white);
      }
    }
  }
}
export function buildWing(b: Pieces, p: Wing) {
  if (special(b, p) || college(b, p)) return;
  if (p.kind === "rear") {
    readingRoom(b, p);
    return;
  }
  if (p.kind === "teaching" && p.id.startsWith("main-")) stairHall(b, p);
  if (p.kind === "faculty") {
    apartments(b, p);
    return;
  }
  b.frame(p);
  const { w, h, d } = p;
  b.box(0, h / 2, 0, w - 0.9, h, d - 0.9, stone);
  b.box(0, 0.22, 0, w + 0.64, 0.46, d + 0.64, reveal, F.Stone);
  for (const side of sides) {
    facade(b, p, side);
    facade(b, p, side, true);
  }
  roof(b, p);
  if (p.kind === "court") {
    for (let x = -w * 0.42; x <= w * 0.43; x += w / 6) {
      b.box(x, h + 0.26, -d * 0.38, 2.78, 3.6, 5.96, red);
      b.box(x, h + 2.12, -d * 0.38, 3.18, 0.28, 6.31, white);
    }
  }
  if (p.kind === "utility") {
    b.box(0, h * 0.5, 0.1, w * 0.68, h + 1, d + 1, glass, F.Glazing);
    b.put("shell", 0, h + 0.83, 0, w + 1.15, 1.41, d + 0.86, trim, F.Steel);
  }
}

export function courtyard(b: Pieces) {
  b.frame();
  for (const [a, end, z] of colonnades) {
    const w = end - a;
    const c = (a + end) * 0.5;
    b.put("roof", c, 4.37, z, 5, 1.42, w + 0.24, 0x366451, F.Tile, Math.PI / 2);
    b.box(c, 3.67, z, w, 0.24, 4.78, 0xf4dfbf);
    b.put("barrel", c, 3.355, z, 3.64, 0.73, w, 0xfff1db, F.Paint, Math.PI / 2);
    b.box(c, 5.07, z, w, 0.24, 0.3, 0x568772);
    for (const side of sides) {
      b.box(c, 3.54, z + side * 2.32, w + 0.1, 0.18, 0.23, trim);
      b.box(c, 3.305, z + side * 1.96, w, 0.58, 0.47, white);
      b.box(c, 2.988, z + side * 1.899, w, 0.12, 0.51, 0xffebcd, F.Paint);
      b.box(c, 0.043, z + side * 1.88, w, 0.09, 0.48, 0x534642, F.Stone);
    }
    b.tier(1);
    for (const [i, { x, center, pitch, closed }] of arcadeBays(a, end).entries()) {
      for (const s of sides) {
        const edge = z + s * 1.86;
        b.box(x, 1.84, edge, 0.45, 3.49, 0.46, 0xfff0d0, F.Paint);
        b.box(x, 0.632, edge, 0.49, 1.264, 0.48, 0xce663b, F.Brick);
        b.box(x, 0.18, edge, 0.525, 0.36, 0.51, 0x804436, F.Brick);
        b.box(x, 1.297, edge, 0.53, 0.076, 0.52, 0x824f38, F.Stone);
        b.box(x, 3.17, edge, 0.67, 0.14, 0.65, 0xf8ebd5);
        if (closed) {
          b.box(center, 0.446, edge, pitch - 0.21, 0.892, 0.29, 0xc35d36, F.Brick);
          b.box(center, 0.842, edge, pitch - 0.29, 0.12, 0.43, 0x7d7265, F.Stone);
        }
      }
      b.put("lunette", x, 3.324, z, 4.33, 0.773, 0.41, 0xffead2, F.Paint, Math.PI / 2);
      b.put("barrel", x, 3.164, z, 3.615, 0.73, 0.405, 0xd55029, F.Brick, Math.PI / 2);
      for (const s of sides) b.box(x, 2.786, z + s * 1.69, 0.437, 0.091, 0.191, 0xa43824, F.Timber);
      if (i % 2 === 0) {
        b.post(center, 3.25, z, 0.028, 0.65, dark);
        b.put("drum", center, 2.92, z, 0.39, 0.095, 0.39, 0x46392c, F.Steel);
        b.put("cone", center, 2.76, z, 0.31, 0.28, 0.31, 0xffe8b1, F.Lamp);
        b.post(center, 2.595, z, 0.126, 0.067, 0x483429);
      }
    }
    b.tier(0);
  }
}
export function architecture() {
  const b = new Pieces();
  for (const [index, part] of wings.entries()) {
    b.owner = index + 1;
    if (part.kind !== "library") buildWing(b, part);
  }
  b.owner = 1;
  library(b);
  libraryRear(b);
  b.owner = wings.length + 1;
  gate(b);
  threshold(b);
  dais(b);
  forecourt(b);
  courtyard(b);
  details(b);
  return b;
}
