import { addSolids, type Kit } from "./sculta-parts";
import { type Vec, transform } from "../geography";
import { Lime, Tile, Rock, Wood } from "../finishes";
import type { Landmark } from "./landmark";

// The silhouette and storey counts distinguish Beisi's nine projecting
// timber galleries from the seven-storey brick-and-timber Ruiguang pagoda.
function pagoda(
  id: string,
  name: string,
  x: number,
  z: number,
  floors: number,
  height: number,
  radius: number,
  spawn: Landmark["spawn"],
): Landmark {
  const ruiguang = id === "panmen";
  const phase = ruiguang ? (-Math.PI * 8) / 180 : 0;
  const ring = (r: number) =>
    Array.from({ length: 8 }, (_, i) => transform(x, z, (Math.PI * (i + 0.5)) / 4, r, 0));
  return {
    id,
    name,
    x,
    z,
    spawn,
    radius: radius * 2,
    exclude: [ring(radius * 1.25)],
    solid: [
      Array.from({ length: 16 }, (_, i) => transform(x, z, (i * Math.PI) / 8, radius * 0.866, 0)),
    ],
    draw(batch, detail, parts?: Kit) {
      const initial = batch.surface;
      const red = ruiguang ? 0x6a3a29 : 0x923e2d,
        white = 0xe8dfc9,
        ink = 0x414747,
        gold = 0xb78646;
      const stone = 0xbab09a;
      const centre = (i: number, r: number, y: number): Vec => {
        const [u, v] = transform(x, z, phase + (Math.PI * (i + 0.5)) / 4, r, 0);
        return [u, y, v];
      };
      const base = 1.05;
      batch.surface = Rock;
      batch.pole(x, 0, z, radius * 0.84, base, stone, 16);
      if (detail) {
        batch.pole(x, 0.025, z, radius * 0.866, 0.241, 0x928779, 16);
        batch.pole(x, 0.795, z, radius * 0.847, 0.242, stone, 16, radius * 0.86);
      }
      const top = height * (ruiguang ? 0.8 : 0.84);
      const group = (which: boolean) =>
        Object.fromEntries(
          Object.entries(parts ?? {}).filter(([n]) => !n.startsWith(which ? "Shutter" : "Portal")),
        );
      const door = group(true),
        closed = group(false);
      for (let k = 0; k < floors; k++) {
        const h = (top - base) / floors,
          floor = k * h + base;
        const shaft = radius * (1 - (0.43 * k) / floors);
        const r = k === 0 ? radius * (ruiguang ? 1.174 : 1.074) : shaft * (ruiguang ? 0.953 : 1),
          wall = shaft * (ruiguang ? 0.55 : 0.52);
        const eave = floor + h * 0.69,
          cap = floor + h;
        for (let j = 0; j < 8; j++) {
          const p = (a: number, b: number, c: number) => centre(j + a, b, c);
          const facing = phase + (Math.PI * (j + 1)) / 4;
          const point = (a: number, y: number): Vec => {
            const left = p(0, wall, y),
              right = p(1, wall, y);
            return [left[0] + (right[0] - left[0]) * a, y, left[2] + (right[2] - left[2]) * a];
          };
          batch.surface = ruiguang ? (k < 5 ? Rock : Wood) : Lime;
          batch.quad(
            p(0, wall, floor),
            p(1, wall, floor),
            p(1, wall, cap),
            p(0, wall, cap),
            ruiguang ? (k < 5 ? 0xb1997d : 0x895538) : white,
            ruiguang ? (k < 5 ? 0x9b856d : 0x6e4836) : 0xcbb89e,
          );
          batch.surface = Wood;
          const a = p(0, r * 0.76, floor),
            b = p(1, r * 0.76, floor);
          batch.tri([x, floor, z], b, a, 0x81644f);
          batch.beam(a, b, 0.37, 0.39, red);
          batch.beam(a, p(0, r * 0.76, eave + 0.56), 0.29, 0.29, red);
          if (detail) {
            const lift = (p: Vec, dy: number): Vec => [p[0], p[1] + dy, p[2]];
            const forward = (q: Vec): Vec => [x + (q[0] - x) * 1.014, q[1], z + (q[2] - z) * 1.014];
            const open =
              !ruiguang || k === 1 || k === 2 || (k === 0 ? j % 2 === 1 : (j + k) % 2 === 0);
            if (parts) {
              const w = wall * Math.sin(Math.PI / 8);
              const d = wall * Math.cos(Math.PI / 8);
              addSolids(
                batch,
                (u, y, v) => [
                  x + Math.cos(facing) * (d + v) + Math.sin(facing) * w * u,
                  floor + h * y,
                  z + Math.sin(facing) * (d + v) - Math.cos(facing) * w * u,
                ],
                open ? door : closed,
              );
            } else
              for (const edge of [0.15, 0.5, 0.85]) {
                const u = forward(point(edge - 0.087, floor)),
                  v = forward(point(edge + 0.087, floor));
                batch.quad(u, v, lift(v, h * 0.52), lift(u, h * 0.52), 0x392923);
                batch.beam(lift(u, h * 0.54), lift(v, h * 0.54), 0.18, 0.18, red);
              }
            batch.beam(lift(a, 0.96), lift(b, 0.96), 0.12, 0.09, red);
            for (let i = 1; i < 9; i++) {
              const q: Vec = [
                a[0] + ((b[0] - a[0]) * i) / 9,
                floor,
                a[2] + ((b[2] - a[2]) * i) / 9,
              ];
              batch.beam(q, lift(q, 0.94), 0.074, 0.074, red);
            }
            batch.beam(
              p(0, r * 0.9, eave + 0.36),
              p(0, r * 0.63, eave - 0.6),
              0.32,
              0.32,
              0x965331,
            );
          }
          batch.surface = Tile;
          const sections = detail ? 8 : 4;
          function tip(t: number): Vec {
            const u = p(0, r, eave),
              v = p(1, r, eave),
              curl = Math.pow(Math.abs(t * 2 - 1), 3);
            return [u[0] + (v[0] - u[0]) * t, eave + curl * h * 0.19, u[2] + (v[2] - u[2]) * t];
          }
          const apex = k === floors - 1 ? 0 : wall;
          const crest = (t: number): Vec => {
            const a = p(0, apex, cap + 0.23),
              b = p(1, apex, cap + 0.23);
            return [a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t];
          };
          for (let i = 0; i < sections; i++) {
            const a = i / sections,
              b = (i + 1) / sections;
            // The last storey converges at one point. A quad here would
            // leave a zero-area triangle in both GLB and the browser.
            const roof = (v: number, t: number): Vec => {
              const l = tip(v),
                r = crest(v);
              const pitch = t * (0.44 + 0.56 * t);
              return [
                l[0] + (r[0] - l[0]) * t,
                l[1] + (r[1] - l[1]) * pitch,
                l[2] + (r[2] - l[2]) * t,
              ];
            };
            const n = detail ? 3 : 1;
            for (let j = 0; j < n; j++) {
              const l = j / n,
                t = (j + 1) / n;
              if (apex === 0 && j === n - 1) batch.tri(roof(a, l), crest(a), roof(b, l), ink);
              else batch.quad(roof(a, l), roof(a, t), roof(b, t), roof(b, l), ink);
              if (detail && i === 0) batch.beam(roof(a, l), roof(a, t), 0.23, 0.23, 0x746e5d);
            }
            if (detail) batch.beam(tip(a), tip(b), 0.18, 0.17, 0x626865);
          }
          if (!detail) batch.beam(crest(0), tip(0), 0.25, 0.24, 0x746e5d);
        }
      }
      batch.surface = 0;
      batch.pole(x, top, z, 0.54, height - top, gold, 12, 0.09);
      for (let i = 0; i < 9; i++)
        batch.pole(
          x,
          top + (height - top) * (0.08 + i * 0.085),
          z,
          1.5 - 0.11 * i,
          0.4,
          gold,
          12,
          0.4,
        );
      batch.surface = initial;
    },
  };
}
export const heritage = [
  pagoda("beisi", "北寺塔", -1389.6, -1058.1, 9, 76, 17.4, [-1385, -1002, -0.085, 0.49]),
  pagoda("panmen", "瑞光塔", -1481.8, 2624.2, 7, 53, 11.6, [-1481, 2684, -0.018, 0.37]),
];
