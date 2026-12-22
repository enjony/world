import { expect, test } from "bun:test";
import * as T from "three";
import { Lens, decide, moment, type Point } from "../src/pages/home/album-lens";
import { readPrints } from "../src/pages/home/album-prints";

function lens(width: number, height: number, frameHeight: number) {
  const view = new T.PerspectiveCamera(55, width / height, 0.1, 1500);
  const lens = new Lens(view);
  lens.set(0, 0, 0, 0, 0, -10, 40);
  lens.fit(height, frameHeight);
  return { view, lens };
}

test("the same composition fills the same film on desktop, portrait, landscape and retina displays", () => {
  const position = new T.Vector3(2, 1, -8);
  for (const [w, h, area] of [
    [1440, 900, 600],
    [390, 844, 236],
    [844, 390, 305],
    [780, 1688, 472],
  ] as const) {
    const { lens: l } = lens(w, h, area);
    const shot = l.project(position);
    expect(shot.x).toBeCloseTo(2 / 8 / Math.tan(Math.PI / 9) / 1.5, 4);
    expect(shot.y).toBeCloseTo(1 / 8 / Math.tan(Math.PI / 9), 4);
    expect(shot.inside).toBe(true);
    expect(l.project(new T.Vector3(0, 0, 8)).inside).toBe(false);
    expect(l.project(new T.Vector3(0, -3, -8)).inside).toBe(false);
    l.zoom = 1.7;
    l.fit(h, area);
    expect(l.project(position).x).toBeCloseTo(shot.x * 1.7, 4);
    l.pan(-64, 32, area);
    l.fit(h, area);
    expect(l.project(position).x).toBeLessThan(shot.x * 1.7);
    l.reset();
    l.fit(h, area);
    expect(l.project(position).x).toBeCloseTo(shot.x, 4);
  }
});

const inside: Point = { x: 0, y: 0.1, inside: true },
  opposite: Point = { x: -0.42, y: -0.2, inside: true };
const outside: Point = { x: 1.22, y: 0.1, inside: false };
test("cropping out the primary subject never burns film and off-screen events never score", () => {
  for (const place of ["lake", "beach", "gate"] as const) {
    expect(decide(place, [inside, outside], [opposite], 1)).toBeUndefined();
    expect(decide(place, [inside, inside], [inside], 1)).toBeUndefined();
  }
  expect(decide("lake", [inside, opposite], [opposite, outside], 0)).toBeUndefined();
  expect(decide("lake", [inside, opposite], [opposite, outside], 0.98)).toBe("dip");
  expect(decide("lake", [inside, opposite], [opposite, inside], 0)).toBe("pair");
  expect(decide("gate", [inside, opposite], [outside], 1)).toBeUndefined();
  expect(decide("gate", [inside, opposite], [inside, outside], 1)).toBeUndefined();
  expect(decide("gate", [inside, opposite], [opposite], 1)).toBe("wave");
  expect(decide("gate", [inside, opposite], [outside], 0)).toBe("portrait");
  expect(decide("beach", [inside, opposite], [], 0)).toBe("tide");
  expect(decide("beach", [inside, opposite], [], 1)).toBe("sky");
});

test("a damaged or newer album cannot be mistaken for an empty roll", () => {
  const picture = "data:image/jpeg;base64," + btoa("\xff\xd8\xff\xe0test\xff\xd9");
  const a = { place: "gate", kind: "portrait", picture, amber: false } as const;
  const b = { place: "beach", kind: "sky", picture, amber: true } as const;
  expect(readPrints(null)).toEqual([]);
  expect(readPrints(JSON.stringify([b, a]))).toEqual([b, a]);
  for (const bad of [
    "",
    "{",
    "null",
    "{}",
    JSON.stringify([a, a]),
    JSON.stringify([{ ...a, kind: "sky" }]),
    JSON.stringify([{ ...a, place: "gate", kind: "__proto__" }]),
    JSON.stringify([{ ...b, picture: picture.slice(0, -4) }]),
    JSON.stringify([{ ...b, picture: "https://example.invalid" }]),
    JSON.stringify([{ ...b, picture: "data:image/svg+xml;base64,AA==" }]),
    JSON.stringify([b, { ...a, amber: 1 }]),
  ])
    expect(readPrints(bad)).toBeUndefined();
});
test("every distinct photographed event has its own response and closing line", () => {
  const shots = Object.values(moment);
  expect(shots).toHaveLength(6);
  for (const k of ["title", "reply", "ending"] as const)
    expect(new Set(shots.map((x) => x[k])).size).toBe(6);
});
