import { expect, test } from "bun:test";
import { dongbei, entryWay, places, worldBounds } from "../src/geography";
import { MapView, currentStop, destinations, distanceLabel, districtOf } from "../src/map-view";
import { museumBuildings } from "../src/museum-plan";

test("the three map tabs cover each destination once and keep its anchor in view", () => {
  const view = new MapView();
  const groups = [destinations("street"), destinations("park"), destinations("museum")];
  expect(groups.map((group) => group.length)).toEqual([4, 3, 1]);
  expect(groups.flat()).toEqual(places);
  for (const [width, height] of [
    [320, 260],
    [390, 530],
    [510, 310],
    [710, 630],
  ] as const) {
    view.resize(width, height);
    for (const place of places) {
      view.focus(districtOf(place.x, place.z));
      expect(Number.isFinite(view.scale)).toBe(true);
      const [x, y] = view.pixel(place.x, place.z);
      expect(Math.min(x, y, width - x, height - y)).toBeGreaterThan(35);
      expect(distanceLabel(place, place)).toBe("当前位置");
      expect(currentStop(place)).toBe(place);
    }
  }
});

test("the museum frame shows the entire complex and keeps the entrance clear of the ruler", () => {
  const view = new MapView();
  const stop = destinations("museum")[0]!;
  expect(stop.id).toBe("museum");
  expect(places.map((place) => distanceLabel(stop, place))).toEqual([
    "1.03 km",
    "990 m",
    "1.16 km",
    "1.24 km",
    "160 m",
    "188 m",
    "196 m",
    "当前位置",
  ]);
  for (const [width, height] of [
    [320, 260],
    [390, 530],
    [710, 630],
  ] as const) {
    view.resize(width, height);
    view.focus("museum");
    for (const [, ring] of museumBuildings) {
      for (const point of ring) {
        const [x, y] = view.pixel(...point);
        expect(Math.min(x, y, width - x, height - y)).toBeGreaterThan(15);
      }
    }
    expect(height - view.pixel(stop.x, stop.z)[1]).toBeGreaterThan(92);
  }
});

test("a walk between the two districts centres on the walker and keeps both junctions visible", () => {
  const view = new MapView();
  for (const [width, height] of [
    [320, 240],
    [390, 530],
    [592, 320],
    [710, 630],
  ] as const) {
    view.resize(width, height);
    for (const p of [
      { x: -286.9, z: -1171.2 },
      { x: -210.05, z: -1108 },
      { x: -357, z: -1153 },
    ]) {
      expect(currentStop(p)).toBeUndefined();
      view.locate(p);
      expect(view.pixel(p.x, p.z)).toEqual([width / 2, height / 2]);
      for (const junction of [dongbei.at(-1)!, entryWay[0]!]) {
        const [x, y] = view.pixel(...junction);
        expect(Math.min(x, y, width - x, height - y)).toBeGreaterThan(35);
      }
    }
  }
  const { minX, minZ } = worldBounds;
  view.locate({ x: minX, z: minZ });
  view.zoom(2);
  expect(view.pixel(minX, minZ)).toEqual([view.width / 2, view.height / 2]);
});

test("the north-up chart, ruler and cursor-centred zoom use the same metric projection", () => {
  const view = new MapView();
  view.resize(650, 480);
  view.focus("street");
  const { metres, length } = view.ruler();
  const p = places[0]!;
  const [x, y] = view.pixel(p.x, p.z);
  const [east, north] = view.pixel(p.x + metres, p.z - metres);
  expect(east - x).toBeCloseTo(length);
  expect(y - north).toBeCloseTo(length);
  view.zoom(2.75, x, y);
  view.move(12, -19);
  const [dx, dy] = view.pixel(p.x, p.z);
  expect(dx).toBeCloseTo(x + 12);
  expect(dy).toBeCloseTo(y - 19);
  view.zoom(100);
  expect(view.scale).toBe(view.maxScale);
  view.zoom(0);
  expect(view.scale).toBe(view.minScale);
});
