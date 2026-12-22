import { expect, test } from "bun:test";
import { places, survey, worldBounds } from "../src/geography";
import { baseDrawing, islandDrawing, streetLines } from "../src/map-drawing";
import * as park from "../src/park-paths";
import { eastWalk, greenway, westApproach } from "../src/waterfront";
import {
  MapView,
  areas,
  currentStop,
  districtOf,
  districts,
  distanceLabel,
  overlaps,
  pinLayout,
  type Area,
} from "../src/map-view";

test("the map uses the island, both shores, deck, approaches and landmark outlines in the service survey", () => {
  const svg = baseDrawing();
  for (const points of [
    survey.island,
    survey.shore,
    survey.west,
    survey.eastRamp,
    survey.islandRamp,
    survey.northLanes,
    survey.southLanes,
    survey.avenue,
    survey.taiping,
    survey.pozi,
    survey.wuyi,
    // At Xiangjiang Avenue the last short links are pedestrian approaches.
    survey.xihu.slice(0, 2),
    survey.xihu.slice(1),
    survey.jiefang.slice(0, 2),
    survey.jiefang.slice(1),
    survey.gate,
    survey.pavilion,
    survey.northGallery,
    survey.southGallery,
    survey.round,
    eastWalk,
    greenway,
    westApproach,
  ]) {
    const path = points.map(([x, z]) => x + " " + z).join("L");
    expect(svg).toContain(path);
  }
  expect(svg).not.toMatch(/https?:|NaN|undefined|<image/);
  expect(
    streetLines([
      [
        1,
        6,
        [
          [0, -5],
          [2, 4],
        ],
      ],
      [
        2,
        6,
        [
          [1, 2],
          [3, 4],
        ],
      ],
    ]),
  ).toContain('d="M0 -5L2 4M1 2L3 4"');
});

test("all seven landings remain selectable at phone, landscape and desktop sizes", () => {
  const chart = new MapView();
  const all: Area[] = [...areas, "all"];
  expect(places.map((place) => place.id)).toEqual(areas.flatMap((key) => [...districts[key].ids]));
  expect(places).toHaveLength(7);
  for (const [width, height] of [
    [320, 226],
    [320, 274],
    [375, 365],
    [390, 542],
    [484, 262],
    [598, 321],
    [683, 560],
    [763, 609],
  ] as const) {
    chart.resize(width, height);
    for (const area of all) {
      chart.focus(area);
      const required = places.filter((place) => area === "all" || districtOf(place) === area);
      for (const p of [...places, { x: 80, z: -650 }]) {
        const { labels, taken } = pinLayout(chart, p);
        const missing = required.filter((q) => !labels.has(q)).map((q) => q.name);
        expect(missing, area + " on " + width + " × " + height).toEqual([]);
        const boxes = [...labels.values()];
        const fits = boxes.every(
          (b) =>
            b.left >= 0 &&
            b.top >= 0 &&
            b.left + b.width <= width &&
            b.top + b.height <= height &&
            taken.every((other) => b === other || !overlaps(b, other)),
        );
        expect(fits).toBe(true);
      }
    }
  }
});

test("walkers, distances, scale and cursor-centred zoom share north-up metric coordinates", () => {
  const view = new MapView();
  view.resize(700, 500);
  const p = { x: -720, z: -949.1 };
  view.locate(p);
  expect(currentStop(p)).toBeUndefined();
  expect(view.pixel(p.x, p.z)).toEqual([350, 250]);
  for (const stop of places) {
    expect(currentStop(stop)).toBe(stop);
    expect(distanceLabel(stop, stop)).toBe("当前位置");
    expect(distanceLabel(p, stop)).not.toBe("当前位置");
  }
  const { metres, length } = view.ruler();
  const [x, y] = view.pixel(p.x + metres, p.z - metres);
  expect(x - 350).toBeCloseTo(length);
  expect(250 - y).toBeCloseTo(length);
  view.zoom(2.3, x, y);
  const [afterX, afterY] = view.pixel(p.x + metres, p.z - metres);
  expect(afterX).toBeCloseTo(x);
  expect(afterY).toBeCloseTo(y);
  view.move(100000, 100000);
  expect(view.x).toBe(worldBounds.minX);
  expect(view.z).toBe(worldBounds.minZ);
  view.zoom(1000);
  expect(view.scale).toBe(view.maxScale);
  view.zoom(0.0001);
  expect(view.scale).toBe(view.minScale);
});

test("the park overlay follows the playable paths, cropped approach, pier and pond", () => {
  const svg = islandDrawing(park);
  for (const points of [
    park.pond,
    park.pier,
    park.gallery,
    ...park.routes.map(([, , l]) => l),
    ...park.footprints.map(([, , l]) => l),
  ]) {
    expect(svg).toContain(points.map(([x, z]) => x + " " + z).join("L"));
    for (const [x, z] of points) {
      expect(x >= -780 && x <= -535 && z >= -1095 && z <= -670).toBe(true);
    }
  }
  expect(svg).not.toMatch(/https?:|NaN|undefined|<image/);
});
