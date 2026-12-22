import { beforeAll, expect, test } from "bun:test";
import { Raycaster, Vector3 } from "three";
import { bank, findPlace, profile, type Point } from "../src/geography";
import { survey } from "../src/map-drawing";
import * as park from "../src/park";
import { clear, floor, roundDoor } from "../src/park-plan";
import { land } from "../src/terrain";
import { aim, grade, move, registerGarden, walkable } from "../src/walking";

beforeAll(() => registerGarden({ clear, floor }));

const trail = (id: number) => park.paths.find(([key]) => key === id)![2];

function roundTrip(line: Point[], name: string) {
  const [x, z] = line[0]!;
  const p = { x, z, yaw: 0, pitch: 0 };
  expect(walkable(x, z)).toBe(true);
  for (const target of [...line.slice(1), ...line.slice(0, -1).reverse()]) {
    // move subdivides each leg into collision-checked steps. Never reset
    // the pose, even at the turnaround, so a slide cannot skip a post.
    p.yaw = aim(p, target);
    move(p, 1, 0, Math.hypot(target[0] - p.x, target[1] - p.z));
    if (Math.hypot(target[0] - p.x, target[1] - p.z) > 0.00001)
      throw Error(name + " blocked toward " + target + " at " + [p.x, p.z]);
  }
}

test("the mapped garden paths stay walkable in both directions through the built openings", () => {
  const atlas = survey();
  // The three isolated spans south of the perimeter have no path to either bank.
  const detached = new Set([1498440538, 1498440540, 1498440541]);
  for (const [id, , line] of park.paths) {
    if (detached.has(id)) {
      for (const p of line) expect(walkable(...p)).toBe(false);
      continue;
    }
    const d = "M" + line.map(([x, z]) => x.toFixed(2) + " " + z.toFixed(2)).join("L");
    expect(atlas.includes(d)).toBe(true);
    roundTrip(line, String(id));
  }
  expect(trail(508113023).at(-1)).toEqual([roundDoor.x, roundDoor.z]);
  expect(trail(508113026)).toContainEqual(trail(508113024)[0]!);
});

test("Xiaofeihong is accessible from the western bend without clipping through the rail", () => {
  const west = trail(508112980),
    deck = trail(485084818),
    east = trail(508113007);
  expect(west.at(-1)).toEqual(deck[0]);
  expect(east[0]).toEqual(deck.at(-1));
  roundTrip([...west, ...deck.slice(1), ...east.slice(1)], "Xiaofeihong");
  // The original straight approach crossed the timber parapet here.
  expect(walkable(-549.422, -1228.522)).toBe(false);
});

test("the stone paths drop to their rendered paving immediately beyond the bridge ends", () => {
  const { landMesh } = land(park);
  for (const line of [trail(508113026), trail(839253762).slice().reverse()]) {
    const [x, z] = line[0]!,
      [u, v] = line[1]!;
    const t = 0.46 / Math.hypot(u - x, v - z);
    const a = x + t * (u - x),
      b = z + t * (v - z);
    const ray = new Raycaster(new Vector3(a, 0.5, b), new Vector3(0, -1, 0));
    const hit = ray.intersectObject(landMesh)[0]!;
    expect(grade(a, b)).toBeCloseTo(hit.point.y, 3);
    expect(grade(a, b)).toBeLessThan(grade(x, z));
  }
});

test("the Pingjiang arrival connects to the teahouse aisle and back on foot", () => {
  const start = findPlace("canal")!,
    door = findPlace("tea")!;
  const aisle: Point = [door.x + Math.sin(door.yaw) * 7.4, door.z - Math.cos(door.yaw) * 7.4];
  const street = profile
    .filter(([z]) => z > start.z && z < door.z)
    .map(([z, , , x]): Point => [x, z]);
  roundTrip(
    [
      [start.x, start.z],
      [bank(start.z).road, start.z],
      ...street,
      [bank(door.z).road, door.z],
      [door.x, door.z],
      aisle,
    ],
    "Pingjiang teahouse",
  );
  expect(grade(...aisle)).toBeCloseTo(0.139);
});
