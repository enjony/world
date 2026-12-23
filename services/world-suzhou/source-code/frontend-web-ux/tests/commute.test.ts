import { expect, test, beforeAll } from "bun:test";
import { fileURLToPath } from "node:url";
import { surveyFiles } from "../../development-automation/region-assets";
import { closest, local, transform, type Point, type Pose } from "../src/geography";
import { Batch } from "../src/mesh";
import { phaseOne, phaseTwo } from "../src/commute/campus";
import { zhongmeng } from "../src/commute/zhongmeng";
import { Surface } from "../src/region/surface";
import { sites } from "../src/region/sites";
import { range, unpack, type Cell } from "../src/region/survey";
import { advance } from "../src/region/navigation";
import {
  height,
  lane,
  laneWidth,
  median,
  project,
  west,
  east,
  station,
  total,
  width,
  passage,
} from "../src/commute/crossing";
import {
  approach,
  desk,
  ids,
  insideOffice,
  lobby,
  offices,
  parking,
  relative,
  seat,
} from "../src/commute/offices";
import {
  delta,
  itinerary,
  locate,
  plan,
  lake,
  lakeReturn,
  type Destination,
} from "../src/commute/routes";
import { estate } from "../src/commute/residences";
import { lookup } from "../src/region/stops";

let world: Surface;
beforeAll(async () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const { index, files } = surveyFiles(root, "blocks");
  const nearby = new Set(range(7200, 6950, 3600));
  const cells: Cell[] = [];
  for (const [ids, [url]] of index) {
    if (!ids.some((id) => nearby.has(id))) continue;
    const data = Uint8Array.from(files.get(url)!).buffer;
    for (const id of ids) if (nearby.has(id)) cells.push(unpack(data, id));
  }
  world = new Surface(cells, await sites(7200, 6900, 3900, 3000, 4900));
}, 15000);

test("residential styles include both tower and low-rise rows around the lake, with measured and estimated footprints", () => {
  let mapped = 0,
    estimated = 0,
    low = 0,
    high = 0;
  const sides = new Set<string>();
  for (const c of world.cells.values())
    for (const h of c.buildings) {
      const style = estate(h);
      if (!style) continue;
      if (h.estimated) estimated++;
      else mapped++;
      if (style.terraces) low++;
      else if (style.levels > 20) high++;
      sides.add(h.x < 4480 ? "west" : h.x > 6235 ? "east" : h.z < 7530 ? "north" : "south");
    }
  expect(mapped).toBeGreaterThan(300);
  expect(estimated).toBeGreaterThan(0);
  expect(low).toBeGreaterThan(15);
  expect(high).toBeGreaterThan(60);
  expect(sides.size).toBe(4);
});

test("both tunnel cuts lead into separate lanes with a solid median and an independent lake surface", () => {
  expect(total).toBeGreaterThan(2790);
  expect(total).toBeLessThan(2810);
  for (const s of [9, west - 3, west + 3, 1340, east - 3, east + 3, total - 3]) {
    const a = station(s);
    expect(passage(a.x, a.z)?.clear).toBe(false);
    for (const side of [1, -1]) {
      const [x, z] = lane(s, side);
      const offset = project(x, z)!.side * side;
      expect(offset).toBeCloseTo(median + laneWidth(s) * 1.5, 3);
      const q = world.sample(x, z, true);
      expect(q.name).toBe("独墅湖南隧道");
      expect(q.clear).toBe(true);
      expect(q.height).toBeCloseTo(height(s), 3);
      if (s < west || s > east) expect(world.grade(x, z)).toBeCloseTo(q.height, 3);
      const rim = width(s) * side;
      expect(passage(a.x + Math.cos(a.yaw) * rim, a.z + Math.sin(a.yaw) * rim)?.clear).toBe(false);
    }
  }
  const [x, z] = lane(1340);
  expect(world.grade(x, z, true)).toBeLessThan(-19);
  expect(world.grade(x, z)).toBeGreaterThan(-1);
  expect(world.sample(x, z).wet).toBe(true);
});

test("lake departure and return use opposite sides of the road", () => {
  const pin = lookup("yinshanhu")!;
  expect([pin.x, pin.z]).toEqual(lake);
  const outbound = itinerary(plan("ms-25"));
  const inbound = itinerary(plan("yinshanhu", "ms-25"));
  for (const z of [7350, 7450, 7518]) {
    const at = (path: typeof outbound) => {
      const { a, b } = path.legs.find(
        ({ a, b }) => Math.min(a[1], b[1]) <= z && z <= Math.max(a[1], b[1]),
      )!;
      return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
    };
    const separation = at(outbound) - at(inbound);
    expect(separation).toBeGreaterThan(4);
    expect(separation).toBeLessThan(5);
  }
});

test("drive each branch on the game floor without jumping between poses or cutting through a portal", () => {
  const stops: Destination[] = ["yinshanhu", ...ids];
  const at = (id: Destination) => (id === "yinshanhu" ? lake : parking(offices[id]));
  const covered = new Set<string>();
  for (const from of stops)
    for (const to of stops) {
      if (from === to) continue;
      const route = itinerary(plan(to, from));
      expect(route.legs[0]!.a).toEqual(at(from));
      expect(route.goal).toEqual(to === "yinshanhu" ? lakeReturn : at(to));
      const [x, z] = at(from);
      const p: Pose = { x, z, yaw: 0, pitch: 0 };
      let depth = 0,
        prior = route.legs[0]!.yaw,
        maxTurn = 0;
      for (const { a, b, yaw, length } of route.legs) {
        maxTurn = Math.max(maxTurn, Math.abs(delta(yaw - prior)));
        prior = yaw;
        p.yaw = yaw;
        // Every edge in both directions. advance() samples the same grade
        // transitions and collision margins used behind the vehicle axles.
        const key = [...a, ...b].join("/");
        covered.add(key);
        advance(world, p, 1, 0, length);
        if (Math.hypot(p.x - b[0], p.z - b[1]) > 0.018) throw Error("Obstructed " + key);
        if (p.under) depth = Math.min(depth, world.grade(p.x, p.z, true));
      }
      // Avoid a U-turn when two office branches share the Xinping junction.
      expect(maxTurn).toBeLessThan((2 * Math.PI) / 3);
      expect(!!p.under).toBe(false);
      expect(locate(route, p).remaining).toBeLessThan(0.02);
      if (from === "yinshanhu" || to === "yinshanhu") expect(depth).toBeLessThan(-19);
    }
  expect(covered.size).toBeGreaterThan(170);
}, 30000);

test("Zhongmeng’s name is visible from the parking bay and approach, with a solid plinth", () => {
  const sign = zhongmeng.signs!.find((s) => s.title === "中盟科技大厦")!;
  const [x, , z] = sign.at;
  const [sx, sz] = zhongmeng.spawn;
  const origins: Point[] = [parking(offices.zhongmeng), [sx, sz]];
  for (const start of origins) {
    let clearance = Infinity;
    for (let i = 0; i <= 10; i++) {
      const target = transform(x, z, sign.angle, sign.w * (i / 10 - 0.5), 0);
      for (const [u, v] of zhongmeng.trees!)
        clearance = Math.min(clearance, closest(u, v, start, target));
    }
    expect(clearance).toBeGreaterThan(1.45);
  }
  expect(world.sample(...transform(x, z, sign.angle, 0, -0.5)).clear).toBe(false);
  expect(world.sample(...transform(x, z, sign.angle, 0, 1.2)).clear).toBe(true);
});

test("rendered drop-off bays are centred on the stopped car and the zebra crossing clears it", () => {
  for (const site of [phaseOne, phaseTwo, zhongmeng]) {
    const o = offices[site.id as keyof typeof offices];
    const [x, z] = parking(o);
    const plan = new Batch();
    site.paving!(plan, false, false);
    const road = new Batch();
    site.paving!(road, false, true);
    const mesh = road.finish(site.name);
    const pos = mesh.geometry.getAttribute("position");
    const paint = [];
    // The detailed overlay is made of flat quads in world coordinates.
    for (let i = plan.count * 2; i < pos.count; i += 4) {
      const vertices = [0, 1, 2, 3].map((j) =>
        local(pos.getX(i + j), pos.getZ(i + j), { x, z }, o.angle),
      );
      const u = vertices.map((p) => p[0]),
        v = vertices.map((p) => p[1]);
      paint.push({
        left: Math.min(...u),
        right: Math.max(...u),
        near: Math.min(...v),
        far: Math.max(...v),
      });
    }
    mesh.geometry.dispose();
    const bay = paint.find((q) => q.left < -3 && q.right > 3 && q.near < -1.4 && q.far > 1.4)!;
    expect(bay).toBeDefined();
    expect(bay.left + bay.right).toBeCloseTo(0, 2);
    expect(bay.near + bay.far).toBeCloseTo(0, 2);
    const stripes = paint.filter((q) => q.far - q.near > 7);
    expect(stripes.length).toBe(site === zhongmeng ? 5 : 0);
    for (const stripe of stripes) {
      expect(stripe.left - bay.right).toBeGreaterThan(1.4);
      expect(stripe.right).toBeLessThan(9);
    }
  }
});

for (const id of ids)
  test(
    id +
      " has a continuous entrance from the pin to a solid chair and a clear return to the parking bay",
    () => {
      const office = offices[id];
      const start = lookup(id)!;
      const p: Pose = { x: start.x, z: start.z, yaw: office.angle, pitch: 0 };
      const [, v] = relative(p, office);
      expect(insideOffice(p)).toBeUndefined();
      advance(world, p, 1, 0, v - approach);
      expect(insideOffice(p)?.id).toBe(id);
      const [u, walked] = relative(p, office);
      expect(Math.abs(u)).toBeLessThan(0.025);
      expect(walked).toBeCloseTo(approach, 2);
      for (const obstacle of [
        lobby(office, 0, seat),
        lobby(office, 0, desk),
        lobby(office, -3, 0),
        lobby(office, 4.6, -3.9),
      ])
        expect(world.walkable(...obstacle)).toBe(false);
      advance(world, p, -1, 0, office.park - office.front - approach);
      const [x, z] = parking(office);
      expect(Math.hypot(x - p.x, z - p.z)).toBeLessThan(0.025);
      expect(world.walkable(p.x, p.z)).toBe(true);
    },
  );
