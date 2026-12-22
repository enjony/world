import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";
import { grade, sampleRoad, surveySlopes, uphill } from "../src/pages/home/slope-survey";
import { surfaceRoads } from "../src/pages/home/paving";
import { stairSurface } from "../src/pages/home/hillside-steps";
import { terrainHeight } from "../src/pages/home/relief";

const sections = surveySlopes();
const hills = sections.filter((s) => s.small && s.area !== "周边");

test("the map samples every surface part once along its length, including duplicate way IDs", () => {
  const seen = new Set(sections.map((s) => s.part));
  for (const [part, [id, , bridge, path]] of surfaceRoads.entries()) {
    if (bridge || id === 151338217) {
      expect(seen.has(part)).toBe(false);
      continue;
    }
    const runs = sections.filter((s) => s.part === part);
    expect(runs.length).toBeGreaterThan(0);
    const computed = path.slice(1).reduce((sum, [x, z], i) => {
      const [a, b] = path[i]!;
      return sum + Math.hypot(x - a, z - b);
    }, 0);
    expect(runs.reduce((n, s) => n + s.length, 0)).toBeCloseTo(computed, 5);
    for (const [i, s] of runs.entries()) {
      expect(s.id).toBe(id);
      if (i) expect(s.points[0]).toBe(runs[i - 1]!.points.at(-1)!);
      expect(s.grades.every(Number.isFinite)).toBe(true);
      if (s.steps) expect(s.walkOnly && !s.small).toBe(true);
    }
  }
  expect(
    sampleRoad([
      [3, 4],
      [3, 4],
    ]),
  ).toHaveLength(0);
  expect(
    sampleRoad([
      [1, 1],
      [1, 1],
      [1, 5],
      [1, 5],
    ]).at(-1)!.s,
  ).toBe(4);
  expect(hills).toHaveLength(116);
  expect(hills.filter((s) => !s.walkOnly)).toHaveLength(97);
  expect(new Set(hills.map((s) => s.area)).size).toBe(5);
  expect(sections.filter((s) => s.id === 152570609).at(-1)!.steps).toBe(true);
});

test("uphill starts face the rise, and the hollow before the Lingyun climb survives fitting", () => {
  for (const s of hills) {
    const { foot, top, points, yaw } = uphill(s);
    expect(top.y - foot.y).toBeGreaterThanOrEqual(0.5);
    expect(top.y - foot.y).toBeLessThan(5);
    expect(
      points.slice(1).every((p, i) => p.y > points[i]!.y && Math.abs(grade(points[i]!, p)) >= 3),
    ).toBe(true);
    const b = points[1]!;
    expect(Math.atan2(b.x - foot.x, foot.z - b.z)).toBeCloseTo(yaw);
  }
  const west = sections.filter((s) => s.id === 127162425);
  const p = west.flatMap((s) => s.points);
  const at = (station: number) =>
    p.reduce((a, b) => (Math.abs(a.s - station) < Math.abs(b.s - station) ? a : b)).y;
  expect(at(0) - at(60)).toBeGreaterThan(2.3);
  expect(at(125) - at(60)).toBeGreaterThan(2.9);
});

test("the same uphill and downhill tangent affects throttle, walking, riding and braking", () => {
  const path = hills.find((s) => s.length > 30 && s.peak > 7 && !s.walkOnly)!;
  const { points } = uphill(path);
  const a = points[1]!,
    b = points[2]!;
  const foot = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const yaw = Math.atan2(b.x - a.x, a.z - b.z);
  for (const mode of ["walk", "bike", "car"]) {
    const trial = (direction: number) => {
      const g = new Game();
      if (mode === "car") g.interact();
      expect(g.teleport(foot, yaw)).toBe(true);
      if (mode === "bike") g.toggleBike();
      for (let i = 0; i < 39; i++) g.tick(1 / 60, 0, direction, false, false);
      const speed = Math.abs(g.speed);
      for (let i = 0; i < 120; i++) g.tick(1 / 60, 0, 0, false, true);
      expect(g.speed).toBe(0);
      return speed;
    };
    expect(trial(1)).toBeLessThan(trial(-1));
  }
  const g = new Game();
  g.interact();
  const before = g.snapshot();
  expect(g.walkTo({ x: NaN, z: 0 }, yaw)).toBe(false);
  expect(g.snapshot()).toEqual(before);
  expect(g.walkTo(foot, yaw)).toBe(true);
  expect(g.driving).toBe(false);
  expect(g.car).toEqual(before.car);
});

test("side stairs stop at the edge of the crossing path, including mid-segment joins", () => {
  for (const [x, z] of [
    [-612.716, -60.301],
    [-593.156, 64.835],
  ] as const) {
    const land = terrainHeight(x, z);
    expect(stairSurface(x, z, land)).toBe(land);
  }
});

test("the exported GIS register stays synchronized with the survey used for play", async () => {
  const csv = await Bun.file(
    new URL("../../../data/survey/terrain/slopes.csv", import.meta.url),
  ).text();
  const rows = csv.trimEnd().split("\n").slice(1);
  expect(rows).toHaveLength(sections.length);
  const listed = rows.map((r) => r.split(",")).filter((r) => r[4] === "small" && r[2] !== "周边");
  expect(hills).toHaveLength(listed.length);
  expect(hills.filter((s) => !s.walkOnly)).toHaveLength(
    listed.filter((r) => r[5] === "drive").length,
  );
  for (const [i, s] of sections.entries()) {
    const cols = rows[i]!.split(",");
    expect(cols.slice(0, 3)).toEqual([String(s.part), String(s.id), s.area]);
    expect(cols[4]).toBe(s.steps ? "stairs" : s.small ? "small" : s.peak >= 3 ? "grade" : "gentle");
    expect(cols[5]).toBe(s.walkOnly ? "walk" : "drive");
    expect(Number(cols.at(-3))).toBeCloseTo(s.rise, 2);
    expect(Number(cols.at(-1))).toBeCloseTo(s.peak, 2);
  }
});
