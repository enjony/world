import { expect, test } from "bun:test";
import canal from "../../../data/survey/canal.json" with { type: "json" };
import { bridges, inside, tea, type Point } from "../../frontend-web-ux/src/geography";
import { halls, outline } from "../../frontend-web-ux/src/park";

// Independent WGS84 inverse geodesics for the original OSM nodes. See not-code/geography.md.
// The last pair is (east, south) in metres from the fixed origin, before rounding.
const controls = [
  ["838938432", 0, 120.6293128, 31.3171726, -65.4123, -240.88704],
  ["838938432", 1, 120.6291925, 31.3171561, -76.863274, -239.057681],
  ["485084818", 0, 120.6242356, 31.3260737, -548.642602, -1227.81072],
  ["485084818", 1, 120.6243066, 31.3261269, -541.884678, -1233.708924],
] as const;

function project(lon: number, lat: number): Point {
  return [(lon - canal.origin[0]!) * canal.axes[0]!, (canal.origin[1]! - lat) * canal.axes[1]!];
}

test("Zhong'an and Flying Rainbow endpoints retain their WGS84 scale and handedness", () => {
  expect(canal.origin).toEqual([120.63, 31.315]);
  for (const [way, index, lon, lat, east, south] of controls) {
    const [x, z] = canal.controls[way][index] as Point;
    const [px, pz] = project(lon, lat);
    expect(x).toBeCloseTo(px, 1);
    expect(z).toBeCloseTo(pz, 1);
    expect(Math.hypot(x - east, z - south)).toBeLessThan(0.1);
  }
});

test("a separate Qingshi to Lotus Pavilion baseline preserves distance and bearing", () => {
  // OSM nodes 7828511572 and 4778541304, neither used for the bridge checks above.
  const [x, z] = canal.controls["838900337"][0] as Point;
  const [u, v] = canal.controls["485084751"][0] as Point;
  const metres = Math.hypot(u - x, v - z);
  const bearing = ((Math.atan2(u - x, z - v) * 180) / Math.PI + 360) % 360;
  expect(Math.abs(metres - 1307.17134)).toBeLessThan(0.15);
  expect(Math.abs(bearing - 336.854093)).toBeLessThan(0.01);
});

// An axis is undirected, so reversal of an OSM way leaves its orientation unchanged.
function axisBearing(angle: number) {
  return (90 + (angle * 180) / Math.PI + 180) % 180;
}

test("constructed bridge and building axes follow the original mapped edges", () => {
  const stone = bridges.find((b) => b.id === 838938432)!;
  const covered = bridges.find((b) => b.id === 485084818)!;
  const hall = halls.find((h) => h.id === 485084803)!;
  for (const [angle, expected] of [
    [stone.axis, 80.923012],
    [covered.axis, 48.883093],
    [hall.angle, 75.56489],
    [tea.angle, 169.089195],
  ] as const) {
    expect(Math.abs(axisBearing(angle) - expected)).toBeLessThan(0.5);
  }
  // The stone crossing is centred on the channel, 0.47 m east of the rounded way midpoint.
  expect(Math.hypot(stone.x + 71.15, stone.z + 240)).toBeLessThan(0.55);
  expect(Math.hypot(covered.x + 545.3, covered.z + 1230.75)).toBeLessThan(0.1);
  expect(Math.hypot(hall.x + 519.409, hall.z + 1249.695)).toBeLessThan(0.1);
  expect(Math.hypot(tea.x + 33.566, tea.z + 76.149)).toBeLessThan(0.1);
});

test("the garden contains its published point and approximates its reported 5.195 hectares", () => {
  const [x, z] = project(120.6256389, 31.3267222);
  expect(inside(x, z, outline)).toBe(true);
  let twiceArea = 0;
  for (const [i, [x, z]] of outline.entries()) {
    const [u, v] = outline[(i + 1) % outline.length]!;
    twiceArea += x * v - u * z;
  }
  expect(Math.abs(Math.abs(twiceArea) / 2 / 51950 - 1)).toBeLessThan(0.01);
});
