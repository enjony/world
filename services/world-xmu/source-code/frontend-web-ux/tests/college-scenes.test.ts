import { expect, test } from "bun:test";
import { InstancedMesh, Scene, PlaneGeometry, Vector3 } from "three";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Campus } from "../src/pages/home/campus";
import { buildCollegeDetails } from "../src/pages/home/college-details";
import { collegeFrames, collegeScenes } from "../src/pages/home/college-scenes";
import { elevation } from "../src/pages/home/geography";
import { Game } from "../src/pages/home/game";
import { placeCollege, pave, plinth } from "../src/pages/home/college-kit";
import { terrainHeight } from "../src/pages/home/relief";

const faculties = [
  "history",
  "chinese",
  "phi",
  "guoguan",
  "spa",
  "comm",
  "cflc",
  "marx",
  "soe",
  "chem",
  "sbd",
  "cm",
  "sm",
  "cfee",
  "archt",
  "law",
  "art",
  "ssa",
  "math",
  "film",
  "cpst",
  "ai",
  "nec",
];
test("Siming departments have distinct cameras and first-party location evidence", () => {
  const ids = new Set<string>();
  const cameras = new Set<string>();
  for (const scene of collegeScenes) {
    expect(ids.has(scene.id)).toBe(false);
    ids.add(scene.id);
    const source = new URL(scene.source);
    expect(source.protocol).toBe("https:");
    expect(source.hostname.endsWith(".xmu.edu.cn")).toBe(true);
    expect(scene.building && scene.area && scene.note).toBeTruthy();
    expect(scene.views.length).toBeGreaterThanOrEqual(2);
    for (const view of scene.views) {
      const [x, y, z, tx, ty, tz, fov, light] = view;
      expect(view.every(Number.isFinite)).toBe(true);
      expect(y - terrainHeight(x, z) - elevation(x, z, terrainHeight(x, z))).toBeGreaterThan(1.44);
      expect(Math.hypot(tx - x, ty - y, tz - z)).toBeGreaterThan(2);
      expect(fov > 10 && fov < 100).toBe(true);
      expect([0, 1, 2, 3]).toContain(light);
      const eye = JSON.stringify([x, y, z]);
      expect(cameras.has(eye)).toBe(false);
      cameras.add(eye);
    }
  }
  expect(faculties.filter((id) => !ids.has(id))).toEqual([]);
  expect(ids.has("tyjxb")).toBe(true);
  for (const id of ["film2", "sports2", "dewang"]) {
    const block = collegeScenes.find((e) => e.id === id)!;
    expect(block.area).toBe("海韵园二期");
    expect(block.views).toHaveLength(3);
  }
  expect(collegeScenes.find((e) => e.id === "film")!.building).toBe("海韵园行政楼 C 栋");
  expect(collegeScenes.find((e) => e.id === "sm")!.building).toContain("保欣丽英楼");
  expect(collegeScenes.find((e) => e.id === "cfee")!.building).toContain("教学活动点");
  expect(collegeScenes.find((e) => e.id === "nec")!.building).toBe("海韵园教学区");
});

function build(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.place(18, 30, 2);
  c.base = 23;
  c.lot = "previous";
  c.finishKey = "arts";
  c.sign = () => {};
  buildCollegeDetails(c);
  return c;
}

test("wings on a hillside share a level floor and can switch to a new foundation", () => {
  const c = new Campus(new Scene(), new Game(), false);
  const hill = [-101, -330, 0] as const;
  const plain = collegeFrames.economics;
  const from = terrainHeight(hill[0], hill[1]);
  const to = terrainHeight(plain[0], plain[1]);
  expect(Math.abs(from - to)).toBeGreaterThan(1);
  for (const [frame, foundation] of [
    [hill, hill],
    [plain, hill],
    [plain, plain],
  ] as const) {
    placeCollege(c, frame, foundation);
    c.box(0, 1, 0, 1, 2, 1, "#ffffff");
  }
  const blocks = Array.from(c.bins.values()).flat();
  expect(blocks.map(({ matrix }) => matrix.elements[13])).toEqual([from + 1, from + 1, to + 1]);
});

test("paving drapes over the hill while level thresholds reach the downhill edge", () => {
  for (const frame of [collegeFrames.news, collegeFrames.education, collegeFrames.haiyunB]) {
    const c = new Campus(new Scene(), new Game(), false);
    placeCollege(c, frame);
    plinth(c, 0, 6, 14, 12, 0.46, "#ffffff");
    const [base] = Array.from(c.bins.values()).flat();
    const below = base!.matrix.elements[13]! - base!.matrix.elements[5]! / 2;
    for (const x of [-7, 7])
      for (const z of [0, 12]) {
        const p = c.project(x, z);
        expect(below).toBeLessThan(terrainHeight(p.x, p.z));
      }
    for (const level of [c.base, undefined]) {
      c.base = level;
      c.bins.clear();
      pave(c, 0, 12, 15, 20, "#cccccc");
      const [mesh, surfaces] = Array.from(c.bins.entries())[0]!;
      expect(mesh).toBeInstanceOf(PlaneGeometry);
      const position = mesh.getAttribute("position");
      let deviation = 0;
      for (let j = 0; j < position.count; j++) {
        const p = new Vector3().fromBufferAttribute(position, j).applyMatrix4(surfaces[0]!.matrix);
        deviation = Math.max(deviation, Math.abs(p.y - terrainHeight(p.x, p.z) - 0.057));
      }
      expect(deviation).toBeLessThan(0.0001);
    }
  }
});

test("both quality levels preserve world state, all footprints and the atrium passage", () => {
  const low = build(false),
    high = build(true);
  expect(high.game.obstacles).toEqual(low.game.obstacles);
  const count = (c: Campus) =>
    Array.from(c.bins.values()).reduce((total, items) => total + items.length, 0);
  expect(count(high)).toBeGreaterThan(count(low));
  for (const c of [low, high]) {
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.finishKey, c.seed, c.rooftop]).toEqual([
      18,
      30,
      2,
      23,
      "previous",
      "arts",
      41,
      false,
    ]);
    for (const items of c.bins.values())
      expect(
        items.every(
          ({ matrix }) => matrix.elements.every(Number.isFinite) && matrix.determinant() > 0,
        ),
      ).toBe(true);
    c.place(...collegeFrames.architecture);
    const blocked = (x: number, z: number) => {
      const at = c.project(x, z);
      return c.game.solid(at.x, at.z, 0.34);
    };
    for (let z = -49; z <= 0; z += 0.25) expect(blocked(19.5, z)).toBe(false);
    expect(blocked(16, -16)).toBe(true);
    expect(blocked(23, -16)).toBe(true);
    expect(blocked(1, 7)).toBe(true);
    expect(blocked(0, -3)).toBe(true);
    expect(blocked(-10.5, -7)).toBe(false);
  }
});

test("new buildings, overhangs and canopies accept parachute landings while the courts stay open", () => {
  const c = build(false),
    g = c.game,
    roofs = roofMap();
  // Index the marked structural parts directly, without creating browser
  // textures for the other geometry in Campus.flush.
  for (const [geometry, parts] of c.bins) {
    const caps = parts.filter((item) => item.rooftop);
    if (!caps.length) continue;
    const mesh = new InstancedMesh(geometry, undefined, caps.length);
    caps.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  g.roofHeight = roofs.height;
  g.roofSurface = roofs.surfaces.height;
  c.place(...collegeFrames.architecture);
  const open = c.project(-10.5, -7);
  expect(g.roofSurface(open.x, open.z)).toBeUndefined();
  for (const frame of [collegeFrames.filmWest, collegeFrames.dewangA, collegeFrames.dewangB]) {
    expect(g.roofSurface(frame[0], frame[1])).toBeUndefined();
  }
  for (const [frame, x, z, min] of [
    [collegeFrames.architecture, -23.5, -34, 20],
    [collegeFrames.architecture, 0, 7.5, 20],
    [collegeFrames.architecture, 14, -7, 23],
    [collegeFrames.jiageng1, 0, -27.6, 29],
    [collegeFrames.filmEast, 19.46, 18.9, 18.8],
    [collegeFrames.filmWest, 0, -22.3, 17.4],
    [collegeFrames.dewangA, 38.82, 0, 7.4],
    [collegeFrames.dewangB, 0, -17.24, 3.7],
    [collegeFrames.sportsSouth, 0, 5.42, 14.23],
  ] as const) {
    c.place(...frame);
    const point = c.project(x, z);
    const y = g.roofSurface(point.x, point.z)!;
    expect(y - terrainHeight(frame[0], frame[1])).toBeGreaterThan(min);
    g.reset();
    g.restore({ ...g.snapshot(), player: { ...point, yaw: 0 }, view: 0, flightY: y + 17 });
    g.toggleFlight();
    expect(g.approachingRoof).toBe(true);
    for (let j = 0; j < 480; j++) g.tick(1 / 60, 0, 0, false, false);
    expect(g.onRoof).toBe(true);
    expect(g.height).toBeCloseTo(y, 2);
    expect(g.biking || g.boating || g.driving || g.flying).toBe(false);
    g.restore(g.snapshot());
    expect(g.onRoof).toBe(true);
  }
});
