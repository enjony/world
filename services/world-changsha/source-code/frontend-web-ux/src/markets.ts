import { Flags, Glass, Lime, Rock, Tile, Wood } from "./finishes";
import { local, sample, survey, transform, type Point, type Vec } from "./geography";
import { footing, gatePosts, gates, lamps, shopFronts, type Front } from "./market-plan";
import { frame, tone } from "./mesh";
import { Work } from "./workshop";

const sides = [-1, 1] as const;
const stone = 0xc1b9ab,
  edge = 0xd2c9b9,
  recess = 0x968e84,
  dove = 0xada599;
const charcoal = 0x404144,
  iron = 0x383536,
  brass = 0xbd8a44;
type Frame = ReturnType<typeof frame>;

// A backed, pitched slab with a visible soffit and projecting roll tiles.
// Both roof slopes are built in front-facing frames so all exposed faces
// retain the same winding, including from inside the gateway.
function awning(
  b: Work,
  { at, box }: Frame,
  w: number,
  y: number,
  back: number,
  run: number,
  rise: number,
  color: number,
  ribs: boolean,
  stonework = false,
) {
  const l = -w / 2,
    r = w / 2,
    front = back + run,
    top = y + rise;
  const h = stonework ? 0.146 : 0.088;
  b.surface = Tile;
  const a = at(l, y, front),
    c = at(r, y, front),
    d = at(r, top, back),
    e = at(l, top, back);
  const A = at(l, y - h, front),
    C = at(r, y - h, front),
    D = at(r, top - h, back),
    E = at(l, top - h, back);
  b.quad(a, c, d, e, color);
  b.quad(C, A, E, D, tone(color, 0.5));
  b.quad(A, C, c, a, tone(color, 0.76));
  b.quad(C, D, d, c, color);
  b.quad(E, A, a, e, color);
  b.quad(D, E, e, d, color);
  if (!ribs) return;
  const n = Math.ceil(w / (stonework ? 0.238 : 0.286));
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) * w) / n + l;
    const shade = tone(color, 0.98 + 0.25 * sample(623 + i));
    const lip = stonework ? 0.072 : 0.046;
    const L = at(u - lip, y - 0.006, front + 0.028),
      M = at(u, y + lip, front + 0.028),
      R = at(u + lip, y - 0.006, front + 0.028);
    const ridge = at(u, top + lip, back);
    b.quad(L, M, ridge, at(u - lip, top - 0.006, back), shade);
    b.quad(M, R, at(u + lip, top - 0.006, back), ridge, shade);
    b.tri(L, R, M, shade);
    if (stonework) {
      // The carved round drip ends continue past the horizontal cornice.
      const centre = at(u, y - 0.013, front + 0.066);
      for (let k = 0; k < 8; k++) {
        const wheel = (j: number) =>
          at(
            u + 0.081 * Math.cos((j * Math.PI) / 4),
            y - 0.013 + 0.081 * Math.sin((j * Math.PI) / 4),
            front + 0.021,
          );
        b.tri(centre, wheel(k), wheel(k + 1), k % 2 ? edge : dove);
      }
      box(u, y - 0.19, front - 0.168, 0.092, 0.074, 0.286, recess);
    }
  }
}

// A low-relief flower with alternating petals and a raised inner ring.
function carving(
  b: Work,
  at: Frame["at"],
  u: number,
  y: number,
  v: number,
  r: number,
  petals: number,
) {
  const n = petals * 4;
  function rim(i: number, scale: number, out: number) {
    const a = (i * 2 * Math.PI) / n;
    const d = r * scale * (0.935 + 0.065 * Math.cos(petals * a));
    return at(u + d * Math.cos(a), y + d * Math.sin(a), v + out * r);
  }
  for (let i = 0; i < n; i++) {
    b.quad(rim(i, 1, 0), rim(i + 1, 1, 0), rim(i + 1, 0.82, 0.1), rim(i, 0.82, 0.1), recess);
    b.quad(
      rim(i, 0.82, 0.1),
      rim(i + 1, 0.82, 0.1),
      rim(i + 1, 0.65, 0.04),
      rim(i, 0.65, 0.04),
      edge,
    );
    b.tri(
      rim(i, 0.65, 0.04),
      rim(i + 1, 0.65, 0.04),
      at(u, y, v + 0.18 * r),
      i % 4 < 2 ? stone : dove,
    );
  }
}

type Gate = (typeof gates)[number];
function pier(b: Work, gate: Gate, u: number, rich: boolean) {
  const { at, box } = frame(b, gate.x, gate.z, gate.angle);
  const h = Math.abs(u) < 4 ? 8.21 : 6.91;
  b.surface = Lime;
  box(u, 0.11, 0, footing.width, 0.22, footing.depth, recess);
  box(u, 0.33, 0, 0.89, 0.27, 1.84, stone);
  box(u, 0.482, 0, 0.984, 0.116, 1.93, edge);
  box(u, 0.557, 0, 0.94, 0.063, 1.89, dove);
  // Chamfers run all the way to the lotus collar rather than painted stripes.
  const section: Point[] = [
    [-0.306, 0.354],
    [0.306, 0.354],
    [0.348, 0.312],
    [0.348, -0.312],
    [0.306, -0.354],
    [-0.306, -0.354],
    [-0.348, -0.312],
    [-0.348, 0.312],
  ];
  for (let i = 0; i < section.length; i++) {
    const [x, z] = section[i]!,
      [a, c] = section[(i + 1) % section.length]!;
    b.quad(
      at(u + x, 0.58, z),
      at(u + a, 0.58, c),
      at(u + a, h, c),
      at(u + x, h, z),
      i % 2 ? edge : stone,
      dove,
    );
  }
  for (const dir of sides) {
    // Stone buttress swept from the column to a circular scroll on each face.
    const line: Point[] = [
      [0.333, 2.67],
      [0.498, 2.67],
      [0.5, 2.45],
      [0.506, 2.04],
      [0.548, 1.75],
      [0.65, 1.53],
      [0.783, 1.48],
      [0.917, 1.32],
      [0.932, 0.881],
      [0.879, 0.588],
    ];
    const point = (i: number, s: number) => at(u + s * 0.177, line[i]![1], line[i]![0] * dir);
    for (let i = 0; i < line.length - 1; i++) {
      b.quad(
        point(i, dir),
        point(i, -dir),
        point(i + 1, -dir),
        point(i + 1, dir),
        i === 0 ? edge : stone,
      );
      for (const s of sides) {
        const foot = at(u + s * 0.177, 0.583, 0.318 * dir);
        if (dir === s) b.tri(foot, point(i, s), point(i + 1, s), dove);
        else b.tri(foot, point(i + 1, s), point(i, s), dove);
      }
    }
    box(u, 2.58, dir * 0.44, 0.405, 0.142, 0.199, edge);
    box(u, 0.679, dir * 0.638, 0.421, 0.185, 0.562, stone);
    if (!rich) continue;
    for (const s of sides) {
      const [x, , z] = at(u + s * 0.177, 1.079, 0.653 * dir);
      const face = frame(b, x, z, gate.angle - (s * Math.PI) / 2);
      carving(b, face.at, 0, 1.079, 0.004, 0.287, 8);
    }
  }
  const [x, , z] = at(u, 0, 0);
  b.pole(x, h - 0.034, z, 0.386, 0.136, dove, 16, 0.487);
  b.pole(x, h + 0.102, z, 0.487, 0.192, stone, 16, 0.474);
  b.pole(x, h + 0.294, z, 0.485, 0.055, edge, 16);
  b.pole(x, h + 0.349, z, 0.27, 1.024, dove, 16);
  b.pole(x, h + 1.373, z, 0.27, 0.056, stone, 16, 0.233);
  if (rich) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const p = (j: number, v: number, r: number) =>
        at(u + r * Math.cos(a + j), h + v, r * Math.sin(a + j));
      const centre = p(0, 0.19, 0.518);
      const petal = [
        p(-0.175, 0.26, 0.47),
        p(0.175, 0.26, 0.47),
        p(0.149, 0.113, 0.483),
        p(0, 0.044, 0.451),
        p(-0.149, 0.113, 0.483),
      ];
      for (let j = 0; j < 5; j++) b.tri(centre, petal[j]!, petal[(j + 1) % 5]!, edge);
    }
    for (let i = 0; i < 7; i++)
      b.pole(x, h + 0.387 + i * 0.145, z, 0.28, 0.024, i % 2 ? stone : recess, 16, 0.266);
  }
}

// Four posts carry three independent stone caps. Daylight passes between the
// alternating transverse and longitudinal arms, above the carved frieze.
function span(b: Work, gate: Gate, left: number, right: number, rich: boolean) {
  const mid = (left + right) / 2,
    main = Math.abs(mid) < 0.1;
  const [x, , z] = frame(b, gate.x, gate.z, gate.angle).at(mid, 0, 0);
  const { at, box } = frame(b, x, z, gate.angle);
  const opening = main ? 4.25 : 3.91,
    rail = main ? 0.58 : 0.41,
    panel = main ? 1.13 : 0.52;
  const y = opening + rail + panel * 0.5,
    seat = opening + rail * 2 + panel;
  const w = right - left - 0.66,
    eave = seat + 1.072;
  b.surface = Lime;
  box(0, opening + rail * 0.5, 0, w, rail, 0.568, stone);
  box(0, y, 0, w, panel, 0.433, dove);
  box(0, seat - rail * 0.5, 0, w, rail, 0.568, stone);
  for (const side of sides) {
    box(0, y + side * (panel / 2 - 0.032), 0, w, 0.064, 0.491, edge);
    const end = (w / 2) * side;
    // Curved corbels below the lintel step back to the tall, open passage.
    const profile: Point[] = [
      [0.018, 0.8],
      [0.202, 0.8],
      [0.229, 0.541],
      [0.267, 0.41],
      [0.363, 0.332],
      [0.483, 0.289],
      [0.57, 0.246],
      [0.644, 0.248],
      [0.701, 0.285],
      [0.856, 0],
    ];
    for (let i = 0; i < profile.length - 1; i++) {
      const p = (j: number, d: number) =>
        at(end - side * profile[j]![0], opening - profile[j]![1], 0.208 * d);
      b.quad(p(i, side), p(i + 1, side), p(i + 1, -side), p(i, -side), dove);
      for (const dir of sides) {
        const peak = at(end, opening, dir * 0.208);
        if (dir === side) b.tri(peak, p(i + 1, dir), p(i, dir), stone);
        else b.tri(peak, p(i, dir), p(i + 1, dir), stone);
      }
    }
    const angle = gate.angle + (side < 0 ? Math.PI : 0);
    const face = frame(b, x, z, angle);
    if (main) {
      b.plaque("太平老街", face.at(0, y, 0.319), angle, 2.94, 1.005, false);
      for (const dir of sides) {
        face.box(dir * 1.555, y, 0.225, 0.083, panel, 0.109, edge);
        if (rich) carving(b, face.at, dir * 2.109, y, 0.219, 0.463, 4);
      }
    } else if (rich) {
      for (let i = -2; i <= 2; i++)
        carving(b, face.at, i * 0.403, y, 0.219, i % 2 ? 0.14 : 0.204, 6);
    }
    awning(b, face, w + 0.316, eave + 0.199, 0.03, 1.016, 0.282, dove, rich, true);
    face.box(0, eave - 0.036, 0.721, w + 0.105, 0.222, 0.276, recess);
    face.box(0, eave + 0.017, 0.79, w + 0.18, 0.087, 0.307, stone);
  }
  const n = main ? 5 : 2;
  for (let i = 0; i < n; i++) {
    const u = w * ((i + 0.5) / n - 0.5);
    box(u, seat + 0.076, 0, 0.302, 0.152, 0.439, recess);
    box(u, seat + 0.383, 0, 0.185, 0.557, 0.306, dove);
    for (let j = 0; j < 3; j++) {
      const extent = 0.694 + j * 0.413;
      const dy = seat + 0.187 + j * 0.245;
      box(u, dy, 0, 0.153, 0.146, extent, stone);
      for (const dir of sides) {
        const v = dir * (extent * 0.5 - 0.063);
        // Each arm has a continuous bearing even without optional carved trim.
        box(u, dy + 0.144, v, 0.335 + j * 0.134, 0.163, 0.172, dove);
        if (rich) b.part("gong", at(u, dy + 0.146, v), gate.angle, stone, 0.557 + j * 0.166);
      }
    }
    box(u, seat + 0.914, 0, 0.145, 0.247, 1.789, dove);
  }
  box(0, eave - 0.031, 0, w, 0.219, 0.386, recess);
  box(0, eave + 0.093, 0, w + 0.164, 0.167, 1.799, dove);
  box(0, eave + 0.506, 0, w + 0.294, 0.259, 0.25, stone);
  box(0, eave + 0.655, 0, w + 0.397, 0.061, 0.325, edge);
}

const timbers = [0x442921, 0x634232, 0x352522, 0x885137, 0x4d3226];
const plaster = [0xe3dbcb, 0xeae3d4, 0xccc4b7, 0xd6cfc1, 0xbfafa0];
const fascia = [0x7b241e, 0x9b4425, 0x243d34, 0x592e28, 0x855022, 0x422520];
// Products rather than invented addresses for individual businesses.
const goods = [
  "酱板鸭",
  "茶器",
  "长沙米粉",
  "糖油粑粑",
  "臭豆腐",
  "安化黑茶",
  "手工糕点",
  "湘绣",
  "湘菜",
  "小龙虾",
  "书画",
  "手工银饰",
  "腊味",
  "茶馆",
  "湘味小吃",
  "酸梅汤",
];
const choose = <T>(items: T[], id: number) => items[Math.floor(sample(id) * items.length)]!;

function lantern(b: Work, p: Vec) {
  const [x, y, z] = p;
  b.surface = 0;
  b.pole(x, y - 0.51, z, 0.028, 0.211, brass, 5);
  b.pole(x, y - 0.355, z, 0.072, 0.71, iron, 6);
  b.pole(x, y - 0.284, z, 0.095, 0.127, 0xae271c, 8, 0.194);
  b.pole(x, y - 0.157, z, 0.194, 0.247, 0xdb3b24, 8, 0.194);
  b.pole(x, y + 0.09, z, 0.194, 0.131, 0x9c2c21, 8, 0.094);
}

function shop(b: Work, f: Front, p: Position) {
  const { x, z, angle, height } = f;
  const low = height <= 11;
  // Pozi's commercial podium and the towers above it have overlapping
  // surveyed footprints. Their glazing projects up to 229 mm past the podium.
  // Recess the displays in a solid 250 mm lining, inside the same shop depth.
  const lining = low ? 0 : Math.min(0.25, f.projection - 0.16),
    v = f.projection - lining;
  const [originX, originZ] = transform(x, z, angle, 0, lining);
  const [across, forward] = local(p.x, p.z, f, angle);
  const distance = Math.hypot(Math.max(0, Math.abs(across) - f.width / 2), forward);
  const facade = frame(b, originX, originZ, angle),
    { at, box } = facade;
  const seed = Math.round(1397 * x + 2961 * z);
  const wood = choose(timbers, seed),
    wall = choose(plaster, seed + 1);
  const close = distance < 69,
    visible = distance < 104;
  const w = f.width - 0.112,
    h = low ? height : 3.8;
  const n = Math.max(1, Math.round(w / (low ? 4.43 : 5.58))),
    bay = w / n;
  const plastered = sample(seed + 9) < 0.64;
  const awningHeight = 3.345 + 0.17 * sample(seed + 35);
  const chimney = sample(seed + 45) < 0.56;
  // Recessed panels share a backing at the surveyed building edge. Only the
  // jambs, thresholds and awnings need solid geometry on all four sides.
  const panel = (
    u: number,
    y: number,
    d: number,
    width: number,
    h: number,
    c: number,
    base = c,
  ) => {
    b.quad(
      at(u - width / 2, y, d),
      at(u + width / 2, y, d),
      at(u + width / 2, y + h, d),
      at(u - width / 2, y + h, d),
      c,
      base,
    );
  };
  // Shop windows sit behind the frames. Shelves, tea canisters and stacks of
  // packets read as distinct silhouettes from the lane as well as head-on.
  function display(u: number, width: number, id: number, open: boolean) {
    b.surface = Wood;
    const porcelain = [0xe3d1a9, 0xcb8c37, 0xb53c22, 0xb59457, 0xad7250, 0x4b664e];
    const base = open ? 0.953 : 0.413;
    const qty = width > 1.08 ? 6 : 4;
    const depth = Math.min(v * 0.876, 0.234);
    panel(u, base, 0.066, width, 1.89 - base, 0x301e16, 0x965a32);
    for (let j = 0; j < 3; j++) {
      const y = base + (j * (1.86 - base)) / 3;
      if (open && j === 0) continue;
      box(u, y, depth * 0.5, width, 0.042, depth, wood);
      panel(u, y - 0.024, depth + 0.004, width, 0.019, brass);
      b.surface = 0;
      for (let col = 0; col < qty; col++) {
        const k = id + 51 * j + 3 * col;
        const c = choose(porcelain, k),
          a = u + width * ((col + 0.5) / qty - 0.5);
        const h = 0.116 + 0.134 * sample(k + 1),
          w = (width / qty) * 0.732;
        panel(a, y + 0.021, 0.091, w, h, c, tone(c, 0.79));
        panel(a, y + h * 0.453, 0.099, w * 0.634, 0.061, 0xeaca89);
      }
    }
    b.surface = Wood;
    panel(u, 1.874, 0.107, width, 0.037, 0xf3bc70);
  }
  b.surface = low ? Lime : Rock;
  if (!low) box(0, h / 2, -lining / 2, w, h, lining, 0x99887a);
  panel(0, 0.018, 0.012, w, h, low ? wall : 0x99887a);
  b.surface = Wood;
  box(0, 2.454, v * 0.49, w, 0.17, v, wood);
  if (low) {
    const head = h - 0.278;
    const tiers = height > 8 ? 2 : 1;
    const level = (head - 3.56) / tiers;
    if (!plastered) panel(0, 3.5, 0.05, w - 0.088, h - 3.5, wood, tone(wood, 0.62));
    for (let j = 0; j < tiers; j++) {
      const bottom = 3.56 + j * level + 0.307;
      const opening = level - 0.719;
      const stile = plastered ? wood : tone(wood, 1.43);
      const full = w - 0.48;
      b.surface = Glass;
      panel(0, bottom, 0.073, full, opening, 0x3e4341, 0x24272b);
      b.surface = Wood;
      if (visible) box(0, bottom + 0.014, 0.114, full + 0.138, 0.092, 0.184, stile);
      const count = n * (close ? 5 : 3);
      for (let k = 0; k <= count; k++)
        panel(full * (k / count - 0.5), bottom, 0.102, k % 3 === 0 ? 0.093 : 0.051, opening, stile);
      panel(0, bottom + 0.72 * opening, 0.118, full, 0.076, stile);
      if (close) {
        panel(0, bottom + 0.85 * opening, 0.121, full, 0.042, stile);
        box(0, bottom + opening, 0.14, full + 0.11, 0.107, 0.232, stile);
        for (let k = 0; k <= n; k++)
          box(full * (k / n - 0.5), bottom + opening / 2, 0.133, 0.113, opening, 0.118, stile);
        if (!plastered) {
          box(0, bottom + 0.38, 0.249, full, 0.071, 0.089, wood);
          for (let k = 0; k <= count; k++)
            box(full * (k / count - 0.5), bottom + 0.203, 0.24, 0.044, 0.378, 0.062, wood);
        } else if (sample(seed + 2) < 0.41) {
          // Timber shutters frame narrow paired lights on the lighter gables.
          for (let k = 0; k < n; k++)
            for (const side of sides) {
              const u = full * ((k + 0.5 + 0.396 * side) / n - 0.5);
              box(
                u,
                bottom + opening * 0.5,
                0.145,
                (full / n) * 0.17,
                opening - 0.094,
                0.058,
                wood,
              );
              for (let slat = 1; slat < 8; slat++)
                panel(
                  u,
                  bottom + (slat * opening) / 8,
                  0.177,
                  (full / n) * 0.168,
                  0.04,
                  tone(wood, 1.39),
                );
            }
        }
      }
    }
    b.surface = Lime;
    for (const s of sides) {
      const u = s * (w / 2 - 0.094),
        cap = h + (chimney ? 0.43 : 0.16);
      box(u, cap / 2, 0.045, 0.19, cap, 0.202, wall);
      if (chimney && visible) {
        // Stepped party wall and dark tile coping at the end of the slope.
        box(u, h - 0.027, 0.442, 0.182, 0.593, 0.625, wall);
        box(u, h + 0.283, 0.446, 0.224, 0.081, 0.67, charcoal);
        box(u, h + 0.244, -0.313, 0.199, 0.974, 0.791, wall);
        box(u, h + 0.764, -0.306, 0.243, 0.075, 0.862, charcoal);
      }
    }
    awning(b, facade, w - 0.339, head, 0.036, 0.772, 0.392, charcoal, close);
    box(0, head - 0.139, 0.653, w - 0.379, 0.145, 0.211, wood);
  }
  const eave = low ? charcoal : 0x544d49;
  awning(b, facade, w - 0.115, awningHeight, 0.014, v + 0.658, 0.366, eave, close, false);
  b.surface = Wood;
  box(0, awningHeight - 0.122, v + 0.474, w - 0.125, 0.116, 0.139, wood);
  for (let i = 0; i <= n; i++) {
    const u = (w - 0.274) * (i / n - 0.5);
    box(u, 1.697, v * 0.5, 0.164, 3.394, v, wood);
    if (close) {
      b.surface = Rock;
      box(u, 0.232, v * 0.5, 0.212, 0.464, v + 0.016, 0x776b5d);
      b.surface = Wood;
      b.beam(at(u, 2.852, v - 0.063), at(u, awningHeight - 0.137, v + 0.461), 0.094, 0.123, wood);
    }
  }
  for (let i = 0; i < n; i++) {
    const u = bay * (i + 0.5) - w / 2,
      k = seed + 11 * i;
    const shopColor = choose(fascia, k + 2),
      sign = choose(goods, k + 5);
    const clear = bay - 0.354,
      counter = sample(k + 3) < 0.5;
    const range = Math.hypot(across - u, forward);
    b.surface = counter ? Wood : Glass;
    panel(
      u,
      0.088,
      0.036,
      clear,
      2.313,
      counter ? 0x321e13 : 0x353235,
      counter ? 0x734329 : 0x201919,
    );
    b.surface = Wood;
    const lintel = awningHeight - 0.328;
    box(u, lintel, v * 0.64, bay - 0.254, 0.687, v * 0.76, shopColor);
    if (!visible) continue;
    for (const side of sides) panel(u + side * clear * 0.196, 0.115, 0.061, 0.078, 2.209, wood);
    panel(u, 1.957, 0.069, clear, 0.096, wood);
    panel(u, 0.074, 0.073, clear, 0.182, wood);
    if (counter) {
      box(u - clear * 0.171, 0.476, v * 0.488, clear * 0.612, 0.868, v * 0.966, shopColor);
      box(u - clear * 0.171, 0.912, v * 0.494, clear * 0.64, 0.088, v, 0xb79367);
    }
    if (range > 63) continue;
    b.surface = 0;
    const dark = sample(k + 7) < 0.72;
    const signW = Math.min(clear * 0.862, 0.762 * sign.length);
    b.plaque(sign, at(u, lintel, v * 1.02 + 0.086), angle, signW, 0.549, dark);
    b.surface = Wood;
    box(u, 2.32, 0.138, clear, 0.076, 0.206, wood);
    panel(u, 2.163, 0.072, clear * 0.94, 0.076, 0xd9a55b);
    if (counter) {
      display(u - clear * 0.168, clear * 0.599, k, true);
      panel(
        u + clear * 0.33,
        0.224,
        0.079,
        clear * 0.215,
        1.623,
        shopColor,
        tone(shopColor, 0.512),
      );
      for (let j = 0; j < 5; j++)
        panel(
          u + clear * 0.33,
          0.375 + 0.29 * j,
          0.086,
          clear * 0.161,
          0.173,
          j % 2 ? 0x7a431d : 0xe5c89a,
        );
      for (let k = 0; k < 4; k++) {
        const du = u - clear * (0.388 - 0.146 * k);
        const [x, , z] = at(du, 0.957, v * 0.583);
        const r = Math.min(0.116, v * 0.325);
        if (k % 2 === 0) {
          b.pole(x, 0.954, z, r, 0.177, 0x983e26, 8);
          b.pole(x, 1.131, z, r * 1.036, 0.032, brass, 8, 0.92 * r);
        } else {
          b.pole(x, 0.953, z, 0.539 * r, 0.097, 0xead4b7, 8, r);
          b.pole(x, 1.05, z, r, 0.024, 0xba7435, 8, 0.781 * r);
        }
      }
    } else {
      for (const side of sides) {
        const center = u + side * clear * 0.343;
        if (sample(k + 26) < 0.523) display(center, clear * 0.27, k + side, false);
        else {
          panel(
            center,
            0.345,
            0.067,
            clear * 0.266,
            1.47,
            side > 0 ? 0x946638 : 0x704129,
            0x4d3020,
          );
          for (let j = 1; j < 5; j++)
            panel(center + clear * 0.044 * (j - 2.5), 0.342, 0.078, 0.029, 1.47, wood);
          for (let j = 1; j < 4; j++)
            panel(center, 0.378 + 0.38 * j, 0.083, clear * 0.267, 0.044, wood);
        }
      }
      for (const side of sides) box(u + side * 0.078, 1.235, 0.097, 0.026, 0.346, 0.058, brass);
    }
    if (counter && sample(k + 42) < 0.67) {
      // Scalloped fabric valance hangs from the transom and stays above headroom.
      b.surface = 0;
      const out = v + 0.152;
      box(u, 2.312, out, clear, 0.043, 0.052, brass);
      for (const side of sides)
        box(u + side * (clear / 2 - 0.069), 2.312, out / 2, 0.042, 0.057, out, iron);
      const color = choose([0x962518, 0x345957, 0xd49137], k + 28);
      for (let j = 0; j < 7; j++) {
        const du = u + clear * ((j + 0.5) / 7 - 0.5),
          span = clear * 0.136;
        panel(du, 2.124, out + 0.017, span, 0.182, color);
        b.tri(
          at(du - span / 2, 2.124, out + 0.017),
          at(du, 2.073, out + 0.022),
          at(du + span / 2, 2.124, out + 0.017),
          color,
        );
        panel(du, 2.15, out + 0.021, span, 0.019, 0xd5b87f);
      }
    }
    if (sample(k + 8) < 0.355 && v > 0.23) {
      // A double-sided hanging blade reads from either direction of approach.
      const pos = u - bay * 0.314,
        out = v + 0.797;
      b.surface = 0;
      for (const s of sides) {
        box(pos, 4.998 + s * 0.756, out * 0.57, 0.062, 0.073, out * 1.14, iron);
        b.plaque(
          sign,
          at(pos + s * 0.102, 4.998, out),
          angle - (s * Math.PI) / 2,
          0.547,
          1.848,
          !dark,
        );
      }
    } else if (sample(k + 4) < 0.564) {
      b.surface = Wood;
      const pos = u + bay * 0.313;
      box(pos, 3.206, v + 0.361, 0.062, 0.086, 0.812, wood);
      lantern(b, at(pos, 2.883, v + 0.635));
    }
  }
}

type Position = { x: number; z: number };

// Pairs of dark drainage channels and a contrasting kerb border the central
// line of flags. Adjacent sections share their vertices through each bend.
function paving(b: Work, line: Point[], half: number, p: Position) {
  const section = (i: number, offset: number, y: number): Vec => {
    const [x, z] = line[i]!,
      [a, c] = line[Math.max(0, i - 1)]!,
      [u, v] = line[Math.min(i + 1, line.length - 1)]!;
    const scale = offset / Math.hypot(u - a, v - c);
    return [x + (c - v) * scale, y, z + (u - a) * scale];
  };
  for (let i = 1; i < line.length; i++) {
    const [a, c] = line[i - 1]!,
      [u, v] = line[i]!;
    const length = Math.hypot(u - a, v - c);
    const distance = Math.hypot((u + a) / 2 - p.x, (v + c) / 2 - p.z);
    if (distance > 144 + length / 2) continue;
    const row = (offset: number, width: number, y: number, color: number) => {
      const l = offset - width / 2,
        r = offset + width / 2;
      b.quad(section(i - 1, l, y), section(i - 1, r, y), section(i, r, y), section(i, l, y), color);
    };
    b.surface = Flags;
    row(0, half * 2, 0.047, 0xaaa396);
    for (const side of sides) {
      row(side * (half - 0.641), 0.206, 0.051, 0xbab0a1);
      row(side * (half + 0.195), 0.295, 0.057, 0xb8afa1);
      b.surface = 0;
      row(side * half, 0.082, 0.052, 0x49433c);
      b.surface = Flags;
    }
    if (distance > 76 + length / 2) continue;
    b.surface = 0;
    const { at } = frame(b, a, c, Math.atan2(v - c, u - a));
    const inset = (x: number, z: number, w: number, d: number, y: number, color: number) => {
      b.quad(
        at(x - w / 2, y, z + d / 2),
        at(x + w / 2, y, z + d / 2),
        at(x + w / 2, y, z - d / 2),
        at(x - w / 2, y, z - d / 2),
        color,
      );
    };
    if (length > 10) {
      const x = (a + u) / 2,
        z = (c + v) / 2;
      b.pole(x, 0.043, z, 0.298, 0.011, 0x5c5852, 12);
      b.pole(x, 0.054, z, 0.263, 0.004, 0x8a8174, 12);
      for (let j = -2; j <= 2; j++)
        inset(length / 2, j * 0.081, 0.445 - 0.042 * Math.abs(j), 0.021, 0.061, 0x6d675e);
    }
    // Cut the drain grilles into the kerb bands, keeping the gaps narrow
    // enough for an uninterrupted walking surface.
    for (let station = 3.3; station < length - 1; station += 8.83)
      for (const side of sides) {
        const z = side * (half + 0.175);
        inset(station, z, 0.49, 0.256, 0.059, 0x696157);
        for (let j = -3; j <= 3; j++) inset(station + 0.063 * j, z, 0.032, 0.204, 0.061, 0x423e39);
      }
  }
}

function lamp(b: Work, { x, z, angle }: (typeof lamps)[number], close: boolean) {
  const { box } = frame(b, x, z, angle);
  b.surface = 0;
  box(0, 0.422, 0, 0.326, 0.844, 0.326, iron);
  box(0, 2.272, 0, 0.119, 3.024, 0.119, iron);
  box(0, 3.656, 0.382, 0.103, 0.116, 0.827, iron);
  box(0, 3.294, 0.665, 0.369, 0.463, 0.364, 0xebd7ad);
  for (const side of sides) box(0, 3.303 + side * 0.259, 0.665, 0.417, 0.074, 0.411, iron);
  if (!close) return;
  box(0, 0.809, 0, 0.378, 0.075, 0.378, 0x5b5349);
  box(0, 0.942, 0, 0.186, 0.106, 0.186, brass);
  box(0, 3.576, 0.665, 0.097, 0.163, 0.097, iron);
  for (const side of sides) {
    for (const end of sides)
      box(0.176 * side, 3.293, 0.665 + end * 0.175, 0.044, 0.467, 0.044, iron);
    box(0, 3.297, 0.665 + side * 0.191, 0.352, 0.037, 0.033, iron);
    box(0.191 * side, 3.297, 0.665, 0.035, 0.037, 0.353, iron);
  }
}

export function markets(position: Position): Work {
  const b = new Work();
  const distance = (p: Position) => Math.hypot(position.x - p.x, position.z - p.z);
  for (const gate of gates) {
    const d = distance(gate);
    if (d >= 145) continue;
    const rich = d < 76;
    gatePosts.forEach((u, i) => {
      pier(b, gate, u, rich);
      if (i > 0) span(b, gate, gatePosts[i - 1]!, u, rich);
    });
  }
  for (const f of shopFronts()) {
    const range = distance(f);
    if (range < 144 + f.width / 2) shop(b, f, position);
  }
  for (const l of lamps) {
    const range = distance(l);
    if (range < 144) lamp(b, l, range < 65);
  }
  paving(b, survey.taiping, 1.781, position);
  paving(b, survey.pozi, 2.674, position);
  return b;
}
