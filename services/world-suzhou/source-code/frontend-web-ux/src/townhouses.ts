import { type Lot, tea, sample, transform } from "./geography";
import { Lime, Rock, Wood, Glass, Flags } from "./finishes";
import { frame, tone } from "./mesh";
import { gable, canopy } from "./roofs";
import { Work } from "./workshop";

const boards = [
  "绣坊",
  "松鹤茶社",
  "糕团铺",
  "苏扇",
  "梅记",
  "书场",
  "面馆",
  "竹器",
  "旧书",
  "藕香",
  "清和",
  "酒坊",
];
export function frontage(lot: Lot) {
  const { width: w, height: h, id } = lot;
  const shop = id < 2000;
  const levels = h >= 5.3 ? 2 : 1,
    bays = w > 10 ? 4 : 3;
  const span = (w - 0.48) / bays;
  const painted = sample(id + 19) > (shop ? 0.09 : 0.57);
  const porch = levels === 2 && (painted || sample(id + 7) > 0.62);
  const finish = [0x59392b, 0x3b2c27, 0x633627, 0x764232, 0x422920][id % 5]!;
  const lime = tone(0xf2efdf, 0.78 + sample(id + 36) * 0.26);
  const door = Math.floor((bays - 1) * sample(id + 144)) + (bays === 4 ? 1 : 0);
  return { shop, levels, bays, span, painted, porch, finish, lime, door };
}

// Each opening has its own wall returns. Neither plaster nor a full-block
// building sits behind the recessed panes. Timber screens remain closed.
function elevation(b: Work, h: Lot, back: boolean, high: boolean) {
  const plan = frontage(h),
    { levels, bays, span, finish, lime } = plan;
  const { angle, width, depth, id } = h;
  const shop = plan.shop && !back,
    painted = !back && plan.painted;
  const [x, z] = transform(h.x, h.z, angle, 0, ((back ? -1 : 1) * depth) / 2);
  const a = angle + (back ? Math.PI : 0);
  const { at, box } = frame(b, x, z, a);
  const front = width / 2 - 0.24;
  const stone = 0x78746b;
  const wall = (u: number, lo: number, hi: number, w: number, tint = lime) => {
    if (hi <= lo || w <= 0) return;
    b.surface = tint === stone ? Rock : tint === lime ? Lime : Wood;
    box(u, (hi + lo) * 0.5, -0.134, w, hi - lo, 0.268, tint);
  };
  for (let floor = 0; floor < levels; floor++) {
    const base = (floor * h.height) / levels,
      tall = h.height / levels;
    const header = base + tall - (floor ? 0.48 : 0.59);
    for (let i = 0; i < bays; i++) {
      const u = -front + (i + 0.5) * span;
      const door = floor === 0 && i === (back ? bays - 1 - plan.door : plan.door);
      const w = span * (door ? 0.78 : painted ? 0.84 : back ? 0.46 : 0.56);
      const bottom = base + (door ? 0.16 : floor ? 0.77 : shop ? 0.64 : 0.97),
        opening = header - bottom;
      const side = (span - w) * 0.5;
      const edge = painted && !floor ? finish : lime;
      const plinth = base + (floor ? 0 : 0.36);
      for (const k of [-1, 1]) {
        const t = u + (k * (w + side)) / 2;
        if (!floor) wall(t, base, plinth, side, stone);
        wall(t, plinth, base + tall, side, edge);
      }
      if (!floor) wall(u, base, Math.min(bottom, plinth), w, stone);
      if (!door) wall(u, plinth, bottom, w, edge);
      wall(u, header, base + tall, w, edge);
      b.surface = Glass;
      const glass = [0x273736, 0x453c29, 0x273132, 0x2d352e, 0x403023][(id + floor * 7 + i) % 5]!;
      box(u, bottom + opening / 2, -0.123, w, opening, 0.076, glass);
      b.surface = Wood;
      for (const v of [-1, 1])
        box(u + v * w * 0.5, bottom + opening * 0.5, 0.008, 0.096, opening + 0.13, 0.159, finish);
      box(u, header, 0.028, w + 0.245, 0.134, 0.208, finish);
      b.surface = door ? Rock : Wood;
      box(u, bottom, 0.025, w + 0.19, 0.117, 0.269, door ? stone : finish);
      b.surface = Wood;
      if (door) {
        box(u, bottom + 0.312, -0.038, w, 0.624, 0.078, finish);
        if (high) {
          for (const k of [-1, 1]) {
            box(
              u + k * w * 0.245,
              bottom + 0.321,
              0.006,
              w * 0.375,
              0.44,
              0.047,
              tone(finish, 0.73),
            );
            box(u + k * w * 0.048, bottom + 0.854, 0.068, 0.045, 0.244, 0.072, 0xbb935a);
          }
        }
      }
      if (high || !back) {
        const lo = bottom + (door ? 0.637 : 0),
          hi = header,
          mid = (hi + lo) * 0.5;
        const columns = (door ? 2 : 3) * (high && !back ? 3 : 1);
        for (let j = 1; j < columns; j++)
          box(
            u + (j / columns - 0.5) * w,
            mid,
            -0.018,
            j % 3 === 0 || columns === 2 ? 0.066 : 0.029,
            hi - lo,
            0.118,
            finish,
          );
        const bars = high && !back ? [0.13, 0.23, 0.72, 0.86] : [0.24, 0.77];
        for (const t of bars)
          box(u, lo + (hi - lo) * t, -0.003, w, high ? 0.042 : 0.067, 0.094, finish);
        if (high && !back && painted) {
          for (let j = 0; j < (door ? 2 : 3); j++) {
            const x = u + ((j + 0.5) / (door ? 2 : 3) - 0.5) * w,
              half = Math.min(0.17, w * 0.155);
            for (const k of [-1, 1])
              for (const dir of [-1, 1]) {
                b.beam(
                  at(x + k * half, mid, 0.036),
                  at(x, mid + dir * (hi - lo) * 0.23, 0.036),
                  0.033,
                  0.039,
                  tone(finish, 1.56),
                );
              }
          }
        }
      }
    }
  }
  if (!back) {
    b.surface = Wood;
    if (levels === 2) {
      box(0, h.height / 2, 0.024, width, 0.153, 0.157, finish);
      box(0, h.height / 2 + 0.141, 0.045, width, 0.082, 0.21, finish);
    }
    if (high) {
      const top = plan.porch ? h.height * 0.5 - 0.14 : h.height / levels - 0.22;
      for (let i = 0; i <= bays; i++) {
        const u = -front + i * span;
        if (painted || plan.porch) {
          box(u, top * 0.5, 0.08, 0.154, top, 0.174, finish);
          b.part("bracket", at(u, top - 0.1, 0.29), a + Math.PI / 2, finish, 0.74);
          b.part("foot", at(u, 0.021, 0.08), a, 0xa69c87, 0.61);
        }
      }
      if (shop || id % 3 === 0) {
        const v = plan.porch ? 0.81 : 0.43;
        const suspension = plan.porch ? top - 0.078 : top + 0.03;
        for (const k of [-1, 1]) {
          const u = k * (front - 0.35);
          if (!plan.porch) box(u, suspension, 0.22, 0.064, 0.074, 0.59, finish);
          b.lantern(at(u, suspension, v), 0.72 + 0.16 * sample(id));
        }
        const sign = boards[id % boards.length]!;
        const center = -front + (plan.door + 0.5) * span;
        if (shop)
          b.plaque(
            sign,
            at(center, top - 0.26, 0.237),
            a,
            Math.min(span - 0.18, sign.length * 0.53 + 0.33),
            0.523,
          );
      }
    }
  }
}

export function house(b: Work, lot: Lot, detail: boolean) {
  const { width: w, depth: d, height: h } = lot;
  const { box, at } = frame(b, lot.x, lot.z, lot.angle);
  const { lime, porch, finish, levels } = frontage(lot);
  for (const end of [-1, 1]) {
    const u = end * (w * 0.5 - 0.12);
    b.surface = Rock;
    box(u, 0.18, 0, 0.24, 0.36, d, 0x706f69);
    b.surface = Lime;
    box(u, (h + 0.36) / 2, 0, 0.24, h - 0.36, d, lime);
    if (detail) {
      b.surface = Wood;
      for (let j = 0; j < levels; j++) {
        const y = (h / levels) * (j + 0.55);
        box(u + end * 0.141, y, 0, 0.062, 0.93, 1.13, 0x1e2a2a);
        for (const v of [-0.51, -0.255, 0, 0.255, 0.51])
          box(u + end * 0.172, y, v, 0.08, 1.06, 0.059, finish);
        for (const k of [-1, 1]) box(u + end * 0.164, y + k * 0.46, 0, 0.133, 0.105, 1.28, finish);
      }
      b.beam(at(u, h - 0.185, -d / 2 - 0.3), at(u, h - 0.185, d / 2 + 0.3), 0.218, 0.192, finish);
    }
  }
  elevation(b, lot, false, detail);
  elevation(b, lot, true, detail);
  if (porch) canopy(b, lot, h * 0.5 - 0.14, 0.97, detail);
  gable(b, lot, detail);
}

export function teahouse(b: Work) {
  const { x, z, width: w, depth: d, height: h, angle } = tea;
  const { at, box } = frame(b, x, z, angle);
  b.surface = Flags;
  box(0, 0.06, 0, w, 0.158, d, 0xafa38d);
  b.surface = Lime;
  box(0, h / 2, -d / 2 + 0.111, w, h, 0.222, 0xe6dec6);
  for (const i of [-1, 1]) box(i * (w / 2 - 0.128), h / 2, 0.11, 0.256, h, d - 0.22, 0xece5d4);
  b.surface = Wood;
  box(0, 2.99, 0.026, w - 0.286, 0.18, d - 0.23, 0x543124);
  box(0, 3.21, d / 2 - 0.07, w - 0.276, 0.369, 0.199, 0x43281e);
  for (let k = -2; k <= 2; k++) {
    const u = k * 2.48;
    box(u, 4.22, d / 2 - 0.131, 0.18, 2.95, 0.21, 0x562d1d);
    if (k !== 0) {
      const e = (k - Math.sign(k) * 0.5) * 2.48;
      b.surface = Glass;
      box(e, 4.45, d / 2 - 0.176, 2.36, 2.18, 0.098, 0x182426);
      b.surface = Wood;
      for (let j = -4; j <= 4; j++)
        box(e + j * 0.239, 4.5, d / 2 - 0.079, 0.05, 2.25, 0.111, 0x4b3328);
      for (const y of [3.6, 4.14, 5.21]) box(e, y, d / 2 - 0.049, 2.34, 0.061, 0.117, 0x67432d);
    }
  }
  for (const u of [-4.94, -1.625, 1.625, 4.94]) {
    const [px, , pz] = at(u, 0, d / 2 - 0.209);
    b.pole(px, 0.166, pz, 0.102, 2.826, 0x673726, 12);
    b.part("foot", [px, 0.134, pz], angle, 0x9f957e);
    b.part("bracket", at(u, 2.768, d / 2 + 0.168), angle + Math.PI / 2, 0x49291d, 1.09);
    b.lantern(at(Math.abs(u) < 2 ? Math.sign(u) * 2.37 : u, 2.913, d / 2 + 0.785), 0.86);
  }
  b.plaque("伏羲琴茶馆", at(0, 2.496, d / 2 + 0.082), angle, 2.756, 0.575);
  b.plaque("茶", at(-4.72, 1.7, d / 2 + 0.105), angle, 0.538, 0.67, false);
  for (const u of [-3.13, 0, 3.13]) {
    box(u, 1.166, -d / 2 + 0.234, 2.951, 1.7, 0.06, 0x9d724a);
    box(u, 2.091, -d / 2 + 0.256, 3.11, 0.093, 0.095, 0x3d2319);
  }
  canopy(b, tea, 2.999, 1.11, true);
  gable(b, tea, true);
}
