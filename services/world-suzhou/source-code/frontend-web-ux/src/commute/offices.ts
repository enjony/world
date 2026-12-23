import { axes } from "../region/office-axis";
import { local, transform, type Point, type Pose } from "../geography";

export type OfficeId = keyof typeof axes;
export type Office = {
  id: OfficeId;
  name: string;
  x: number;
  z: number;
  angle: number;
  // Lobby coordinates are rotated with the street. Positive v faces outside.
  door: number;
  front: number;
  park: number;
  accent: number;
};
export const offices: Record<OfficeId, Office> = {
  "ms-25": {
    id: "ms-25",
    name: "微软 25 栋",
    ...axes["ms-25"],
    door: -11.5,
    front: 23.2,
    park: 40.7,
    accent: 0x008a95,
  },
  "ms-26": {
    id: "ms-26",
    name: "微软 26 栋",
    ...axes["ms-26"],
    door: -22,
    front: 20.6,
    park: 38.8,
    accent: 0xc05830,
  },
  zhongmeng: {
    id: "zhongmeng",
    name: "微软中盟",
    ...axes["zhongmeng"],
    door: 1,
    front: 43.5,
    park: 61,
    accent: 0x1363a6,
  },
};
export const ids = Object.keys(offices) as OfficeId[];
export const point = (o: Office, u: number, v: number) => transform(o.x, o.z, o.angle, u, v);
export const lobby = (o: Office, u = 0, v = 0) => point(o, o.door + u, o.front + v);
export const parking = (o: Office) => point(o, o.door, o.park);
export const desk = -11.84;
export const seat = -10.72;
export const approach = -9.55;
export function relative(p: Pick<Pose, "x" | "z">, o: Office): Point {
  const [x, z] = local(p.x, p.z, o, o.angle);
  return [x - o.door, z - o.front];
}
export function insideOffice(p: Pick<Pose, "x" | "z">) {
  for (const o of Object.values(offices)) {
    if (Math.abs(p.x - o.x) > 75 || Math.abs(p.z - o.z) > 75) continue;
    const [u, v] = relative(p, o);
    if (Math.abs(u) < 7.6 && v < 0.7 && v > -16.3) return o;
  }
}
export function rect(o: Office, x: number, z: number, w: number, d: number): Point[] {
  return [
    point(o, x - w / 2, z - d / 2),
    point(o, x + w / 2, z - d / 2),
    point(o, x + w / 2, z + d / 2),
    point(o, x - w / 2, z + d / 2),
  ];
}
export type Block = [u: number, v: number, w: number, d: number];
export function obstruction(o: Office): Point[][] {
  const blocks: Block[] = [
    [-4.65, -3.72, 3.5, 1.1],
    [4.93, -3.9, 3.35, 1.38],
    [-6.45, -1.22, 0.85, 0.85],
    [6.45, -1.22, 0.85, 0.85],
    [0, desk, 2, 0.94],
    [0, seat, 0.72, 0.73],
    ...[-1, 1].flatMap((s): Block[] => [
      [s * 4.98, -11.55, 3.72, 2.76],
      [s * 5.72, -8.12, 1.58, 1.02],
      [s * 2.6, 4.3, 0.35, 0.35],
    ]),
  ];
  return blocks.map(([x, z, w, d]) => rect(o, o.door + x, o.front + z, w, d));
}
