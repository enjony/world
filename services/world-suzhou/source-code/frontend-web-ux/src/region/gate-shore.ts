import type { Point } from "../geography";
import { localPlan, quay } from "./gate-plan";

const path = (...nodes: Point[]) => nodes.map(([q, p]) => quay(q, p));
const footprint = (way: number): Point[] =>
  localPlan.volumes
    .find((p) => p.kind === "shore" && p.way === way)!
    .outline!.map(([u, v]) => [u!, v!]);

// The stepped strip and the separate lawn remain divided by an open
// passage. Behind them, the narrow stone hall stands across the canal.
const strip = footprint(474338054),
  green = footprint(474338055),
  hall = footprint(541639030);
export const bend = [
  [14, 272, 2],
  [22.4, 279, 9],
  [31.3, 290, 18],
  [39, 306, 25],
  [44.9, 329, 30.8],
  [45.4, 341, 32],
  [44.9, 350, 32],
] as const;
const crescent = [
  ...bend.map(([q, p]) => quay(q, p)),
  ...bend.map(([, p, r]) => quay(r, p)).reverse(),
];
export const promenade = [
  { key: "Quay", ring: strip, lo: 0, top: 5.5, color: 0x55646a },
  { key: "Arc", ring: crescent, lo: 5.5, top: 11.8, color: 0xbfb39b },
  {
    key: "Lake",
    ring: path([-32.7, 223], [-15, 223], [-15, 341], [-35.8, 341], [-35.8, 235], [-32.7, 235]),
    lo: 5.5,
    top: 14.1,
    color: 0x3a525e,
  },
  {
    key: "Turn",
    ring: path([-9, 221], [13.5, 221], [12, 243], [13, 268], [-9, 268]),
    lo: 5.5,
    top: 12.5,
    color: 0x657885,
  },
  {
    key: "Link",
    ring: path([-29, 351], [8, 353], [16.2, 359], [17.3, 366], [10, 374], [-29, 374]),
    lo: 5.5,
    top: 12.8,
    color: 0x43656b,
  },
  { key: "Lawn", ring: green, lo: 0, top: 15.4, color: 0x45565c },
  { key: "Hall", ring: hall, lo: 0, top: 10.8, color: 0xe2d8be },
];
export const skylight = (r: number) =>
  Array.from({ length: 24 }, (_, j) => {
    const t = (2 * Math.PI * j) / 24;
    return quay(-22 + r * Math.cos(t), 441 + r * Math.sin(t), true);
  });
// A low, glazed barrel follows the curved rear shops. The profile rises
// across the strip, rather than bending the whole ground footprint.
export const arcade = bend.map(([q, p, r]) =>
  Array.from({ length: 7 }, (_, i): [number, number, number] => {
    const [u, v] = quay(r + (q - r) * (0.03 + (0.94 * i) / 6), p);
    return [u, 11.91 + 1.61 * Math.sin((Math.PI * i) / 6), v];
  }),
);
