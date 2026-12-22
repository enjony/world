import { expect, test } from "bun:test";
import * as T from "three";
import { isSaveData } from "../../backend-service/save";
import { BaichengWalk } from "../src/pages/home/baicheng-walk";
import { baichengApproaches, rampSections } from "../src/pages/home/baicheng-ramps";
import { BridgeDecks } from "../src/pages/home/bridge-decks";
import { elevatedRoad } from "../src/pages/home/scenery";
import { CoastalAsphalt } from "../src/pages/home/road-surfaces";
import { Campus, cube } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { map, waterHeight, type Pair } from "../src/pages/home/geography";
import { road, terrainHeight } from "../src/pages/home/relief";
import { viaductHeight, yanwuApproaches, yanwuProfile } from "../src/pages/home/yanwu-ramps";

const scene = new T.Scene(),
  decks = new BridgeDecks(),
  footbridge = new BaichengWalk();
function world() {
  const g = new Game();
  g.footbridge = footbridge;
  g.bridges = decks;
  return g;
}
const campus = new Campus(scene, world());
const asphalt = new CoastalAsphalt();
for (const [id, w, raised, path] of map.roads) {
  if (raised && id !== footbridge.id) elevatedRoad(campus, id, w, path, asphalt);
}
baichengApproaches(scene, decks);
yanwuApproaches(scene, decks);

const pt = ([x, z]: Pair) => ({ x, z });
function extra(p: Point, q: Point) {
  const d = 1.5 / distance(p, q);
  return { x: p.x + (p.x - q.x) * d, z: p.z + (p.z - q.z) * d };
}
function restore(g: Game) {
  const s = g.snapshot();
  expect(isSaveData(s)).toBe(true);
  const y = g.height;
  g.restore(s);
  expect(g.snapshot()).toEqual(s);
  expect(g.height).toBeCloseTo(y, 5);
}
function walk(points: Point[], through: boolean) {
  const route = [extra(points[0]!, points[1]!), ...points];
  if (through) route.push(extra(points.at(-1)!, points.at(-2)!));
  const g = world();
  Object.assign(g.player, route[0]);
  let step = 0;
  for (const targets of [route, route.slice().reverse()]) {
    for (let j = 1; j < targets.length; j++) {
      const p = targets[j]!;
      let budget = 60 + Math.ceil(distance(p, g.player) * 20);
      while (distance(g.player, p) > 0.1 && budget-- > 0) {
        const y = g.height;
        g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
        g.tick(1 / 60, 0, 1, true, false);
        step = Math.max(step, Math.abs(y - g.height));
        if (g.flying || g.boating) throw Error("Lost deck at " + JSON.stringify(g.player));
      }
      expect(distance(g.player, p)).toBeLessThan(0.1);
      if (j > 1 && j < targets.length - 2) expect(g.onBridge).toBe(true);
      if (j === Math.floor(targets.length / 2)) restore(g);
    }
  }
  expect(g.onBridge).toBe(false);
  expect(step).toBeLessThan(0.18);
}

test("all six interchange ramps lead from pavement to the through lanes and back", () => {
  for (const south of [false, true]) {
    const r = rampSections(south).reverse();
    const next = south ? road(1551188288).at(-2)! : road(177861871)[1]!;
    walk([...r, pt(next)], false);
  }
  for (const key of ["fromYanwu", "toYanwu", "eastbound", "westbound"] as const) {
    const r = yanwuProfile(key);
    if (r[0]!.y > 10) r.reverse();
    const next = {
      fromYanwu: road(1551188286)[7],
      toYanwu: road(177861871).at(-2),
      eastbound: road(1551188280)[0],
      westbound: road(127162259)[1],
    }[key];
    walk([...r, pt(next!)], false);
  }
});
test("walk through the lookout fork, the pedestrian crossing, garden bridges and mountain path from both ends", () => {
  const start = [...road(1178645233), ...road(488970153).slice(1, 15)];
  walk([...start, ...road(488970153).slice(15)].map(pt), true);
  walk([...start, ...road(488970155).slice(1)].map(pt), true);
  for (const id of [300926349, 1520559225, 1520559227, 1520559230, 1520559233, 1240889848])
    walk(road(id).map(pt), true);
});

function approach(p: Point, y = 40) {
  const g = world();
  g.restore({ ...g.snapshot(), player: { ...p, yaw: 0 }, view: 0, flightY: y, biking: true });
  expect(g.overBridge).toBe(true);
  expect(g.toggleFlight()).toContain("桥面");
  expect(g.approachingBridge).toBe(true);
  return g;
}
function frames(g: Game, n: number, lateral = 0) {
  for (let i = 0; i < n; i++) g.tick(1 / 60, lateral, 0, false, false);
}
const sea = { x: -870.5, z: 276.75 };
test("land at the highest exposed crossing and restore the lower level independently", () => {
  for (const [p, upper, lower] of [
    [{ x: -1352.84, z: 195.698 }, 1551188281, 1178645233],
    [footbridge.curve.getPointAt(0.07), 152446096, undefined],
  ] as const) {
    const g = approach({ x: p.x, z: p.z });
    frames(g, 65);
    restore(g);
    frames(g, 500);
    expect(g.snapshot().bridgeId).toBe(upper);
    expect(g.height).toBeCloseTo(viaductHeight, 3);
    expect(g.onBridge && !g.onFootbridge).toBe(true);
    restore(g);
    expect(g.toggleBike()).toContain("步行");
    expect(g.canEnter || g.boating || g.biking).toBe(false);
    const saved = g.snapshot();
    for (const extra of [
      { driving: true },
      { boating: true },
      { biking: true },
      { rooftop: true },
      { onOverpass: false },
      { bridgeId: -1 },
      { bridgeId: 0.25 },
      { flightY: 30 },
    ])
      expect(isSaveData({ ...saved, ...extra })).toBe(false);
    g.restore({ ...saved, bridgeId: lower });
    expect(g.onBridge).toBe(true);
    expect(g.height).toBeLessThan(10);
    expect(g.toggleFlight()).toContain("桥下");
    restore(g);
  }
});

test("steering stays between the rails and a go-around, map arrival or missing deck clears support", () => {
  const g = approach(sea);
  frames(g, 60);
  g.toggleFlight();
  expect(g.biking && !g.falling && g.flying).toBe(true);
  expect(g.snapshot().bridgeId).toBeUndefined();
  g.toggleFlight();
  g.view = Math.atan2(160, -15.9);
  frames(g, 150, 1);
  expect(g.approachingBridge).toBe(true);
  restore(g);
  frames(g, 500, 1);
  expect(g.onBridge).toBe(true);
  expect(distance(g.player, sea)).toBeGreaterThan(4);
  expect(distance(g.player, sea)).toBeLessThan(4.5);
  const s = g.snapshot();
  expect(waterHeight(g.player.x, g.player.z)).toBe(-0.15);
  expect(g.teleport({ x: -276, z: 256 })).toBe(true);
  expect(g.onBridge || g.boating || g.flying).toBe(false);
  g.bridges = undefined;
  g.restore(s);
  expect(g.boating && !g.onBridge).toBe(true);
  frames(g, 30, 1);
  expect(g.boating).toBe(true);
  g.bridges = decks;
  g.restore({ ...s, bridgeId: undefined, onOverpass: undefined, boating: true });
  expect(g.toggleFlight()).toContain("桥下");
  expect(g.boating && !g.onBridge).toBe(true);
});
test("a moving bus can clear the approach before the final flare", () => {
  const g = approach(sea);
  frames(g, 65);
  g.busAt = (_x, _z, _r, level) => level > 10;
  frames(g, 420);
  expect(g.approachingBridge && g.waitingForBus).toBe(true);
  expect(g.touchdownClearance).toBeCloseTo(4.5, 3);
  restore(g);
  g.busAt = () => false;
  expect(g.trafficHeight).toBeCloseTo(viaductHeight, 3);
  frames(g, 300);
  expect(g.onBridge && !g.flying).toBe(true);
  expect(g.height).toBeCloseTo(viaductHeight, 3);
});

test("rendered slabs and ramp triangles agree with pedestrian height", () => {
  const ray = new T.Raycaster(undefined, new T.Vector3(0, -1, 0), 0, 0.95);
  const slabs = campus.bins
    .get(cube)!
    .filter(({ matrix }) => new T.Vector3().setFromMatrixScale(matrix).z > 2);
  const mesh = new T.InstancedMesh(cube, new T.MeshBasicMaterial(), slabs.length);
  slabs.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
  function check(p: Point, y: number, targets: T.Object3D[]) {
    const deck = decks.sample(p.x, p.z, y)!;
    ray.ray.origin.set(p.x, deck.y + 0.45, p.z);
    const hit = ray.intersectObjects(targets, false)[0];
    expect(hit).toBeDefined();
    expect(Math.abs(hit!.point.y - deck.y)).toBeLessThan(0.04);
  }
  for (const { matrix } of slabs.filter((_, i) => i % 9 === 0)) {
    const top = new T.Vector3(0, 0.5, 0).applyMatrix4(matrix);
    check(top, top.y, [mesh]);
  }
  // Check the inside of each rendered strip, away from Float32 end caps.
  // At forks the main deck is the surface under the ramp centreline.
  const targets = [mesh, ...scene.children];
  const paths = [
    ...[false, true].map((south) => rampSections(south).map((p) => ({ ...p, y: p.h }))),
    ...(["fromYanwu", "toYanwu", "eastbound", "westbound"] as const).map(yanwuProfile),
  ];
  for (const path of paths) {
    for (let i = 1; i < path.length; i += 4) {
      const a = path[i - 1]!,
        b = path[i]!;
      check({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, (a.y + b.y) / 2, targets);
    }
  }
  expect(terrainHeight(sea.x, sea.z)).toBe(0);
});

test("a pilot steering from open sea can cross the clearance margin and flare inside the rail", () => {
  const g = world();
  const p = { x: sea.x, z: sea.z + 8, yaw: 0 };
  g.restore({ ...g.snapshot(), player: p, flightY: 43, view: 0 });
  expect(g.toggleFlight()).toContain("水面");
  let reached = false;
  for (let i = 0; i < 600 && g.falling; i++) {
    const old = { ...g.player };
    g.tick(1 / 60, 0, 1, false, false);
    expect(distance(g.player, old)).toBeLessThan(0.2);
    if (!reached && g.approachingBridge) {
      reached = true;
      restore(g);
    }
  }
  expect(reached && g.onBridge && !g.boating).toBe(true);
  expect(g.height).toBeCloseTo(viaductHeight, 3);
  expect(distance(g.player, sea)).toBeLessThan(4.55);
  // Releasing over the same edge at low altitude must keep the boat below.
  g.reset();
  g.restore({ ...g.snapshot(), player: p, flightY: 9, view: 0 });
  g.toggleFlight();
  for (let i = 0; i < 500 && g.falling; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.boating && !g.onBridge).toBe(true);
});

test("walking reaches both clipped ends of the northwest spans from the paths beyond the survey", () => {
  for (const id of [127162482, 127162514, 179613785, 179613788]) {
    const p = road(id).map(pt);
    function end(a: Point, b: Point) {
      const k = 16 / distance(a, b);
      return { x: a.x + (a.x - b.x) * k, z: a.z + (a.z - b.z) * k };
    }
    walk([end(p[0]!, p[1]!), ...p, end(p.at(-1)!, p.at(-2)!)], true);
  }
});

test("both coastal carriageways connect Baicheng to Yanwu Road on foot and return without boarding a boat", () => {
  const south = rampSections(true).reverse();
  const east = road(1551188286).slice(6, -1).reverse().map(pt);
  walk(
    [
      ...south,
      ...road(1551188288).slice(0, -1).reverse().map(pt),
      ...east,
      ...yanwuProfile("fromYanwu").reverse().slice(1),
    ],
    true,
  );
  walk(
    [
      ...rampSections(false).reverse(),
      ...road(177861871).slice(1).map(pt),
      ...yanwuProfile("toYanwu").slice(1),
    ],
    true,
  );
});

test("an exposed north stair accepts a landing just beyond the edge of the viaduct", () => {
  const { x, z } = footbridge.curve.getPointAt(0.21);
  expect(decks.blocked(x, z, -Infinity)).toBe(false);
  const g = approach({ x, z });
  frames(g, 600);
  expect(g.onFootbridge).toBe(true);
  expect(g.height).toBeCloseTo(footbridge.deck(x, z)!.y, 3);
  expect(g.toggleFlight()).toContain("喷气");
  expect(g.flying).toBe(true);
});

test("a neighbouring roof's broad clearance cell does not cover an exposed deck", () => {
  const g = world();
  const player = { x: -1841.08, z: -221.17, yaw: 0 };
  g.roofHeight = () => 23.02;
  g.roofSurface = () => undefined;
  g.restore({ ...g.snapshot(), player, flightY: 40 });
  expect(g.overBridge).toBe(true);
  g.roofSurface = () => 23.02;
  expect(g.overBridge).toBe(false);
  expect(g.toggleFlight()).toContain("屋顶");
});

// A player who stays to one side should be able to round each bend without
// stepping into a crack, backing up or having to find the exact centre.
function alongside(id: number, offset: number) {
  const path = road(id).map(pt);
  const headings = path.slice(1).map((p, i) => {
    const a = path[i]!;
    return Math.atan2(p.z - a.z, p.x - a.x);
  });
  return path.map((p, i) => {
    const a = headings[Math.max(0, i - 1)]!;
    const b = headings[Math.min(i, headings.length - 1)]!;
    const along = offset * Math.tan((a - b) / 2);
    return {
      x: p.x + along * Math.cos(a) - offset * Math.sin(a),
      z: p.z + along * Math.sin(a) + offset * Math.cos(a),
    };
  });
}

test("pedestrians can follow either rail through the garden switchbacks and hillside bends", () => {
  for (const id of [1520559230, 1520559233, 1240889848]) {
    for (const offset of [-0.45, 0.45]) walk(alongside(id, offset), true);
  }
});

test("both sides of a bend have a solid visible floor at the exact landing level", () => {
  const ray = new T.Raycaster(undefined, new T.Vector3(0, -1, 0), 0, 0.65);
  for (const id of [1520559230, 1520559233, 1240889848, 488970153]) {
    for (const offset of [-0.56, 0.56]) {
      const route = alongside(id, offset);
      for (let i = 1; i + 1 < route.length; i++) {
        const corner = route[i]!;
        for (const to of [route[i - 1]!, route[i + 1]!]) {
          // Cast just inside each face to avoid rounding at a Float32 edge.
          const t = 0.035 / distance(corner, to);
          const x = corner.x + (to.x - corner.x) * t;
          const z = corner.z + (to.z - corner.z) * t;
          const floor = decks.sample(x, z, undefined, id)!;
          expect(floor).toBeDefined();
          ray.ray.origin.set(x, floor.y + 0.3, z);
          const hit = ray.intersectObjects(scene.children, false)[0];
          expect(hit?.point.y).toBeCloseTo(floor.y, 3);
        }
      }
    }
  }
});
