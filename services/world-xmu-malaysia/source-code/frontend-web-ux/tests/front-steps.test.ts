import { expect, test } from "bun:test";
import * as T from "three";
import { entrance } from "../src/entry";
import { Finish, Model, readComponents } from "../src/kit";
import { support } from "../src/landform";
import { navigation } from "../src/navigation";
import { Explorer, idle } from "../src/player";
import { Journal, saveKey } from "../src/progress";
import { elevation } from "../src/plots";
import { relief } from "../src/relief";
import {
  centerStairs,
  frontSteps,
  lower,
  rise,
  upper,
  stairReturn,
  stairDividers,
  stairZ,
  stairStation,
  stairEdge,
  lawnSteps,
} from "../src/survey";

async function frontModel() {
  const model = new Model();
  entrance(model);
  const bytes = await Bun.file(
    new URL("../src/assets/architecture.glb", import.meta.url),
  ).arrayBuffer();
  const { root } = model.build(
    await readComponents(bytes),
    new T.MeshBasicMaterial({ side: T.FrontSide }),
  );
  return root;
}

async function frontStone() {
  const root = await frontModel();
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  return (x: number, z: number) => {
    ray.ray.origin.set(x, 3, z);
    const hit = ray.intersectObject(root, true)[0];
    if (!hit) throw Error("Missing stone at " + x + ", " + z);
    return hit.point.y;
  };
}

test("upward-facing entrance stone follows actual foot support on both wings", async () => {
  const stone = await frontStone();
  let gap = 0;
  for (const x of [
    -126.5, -86, -50, -19.7, -12.7, -8.4, -7.33, -1.2, 0, 4, 7.33, 8.4, 12.7, 19.7, 50, 86, 126.5,
  ]) {
    const widths =
      Math.abs(x) < 10
        ? (Array(20).fill(0.46) as number[])
        : [0.46, 0.82, 0.82, 0.82, 0.82, 0.82, 0.82, 1.72, 0.82, 0.82, 0.46];
    let q = upper;
    for (const [i, width] of widths.entries()) {
      const height =
        Math.abs(x) < 10 ? 0.022 - (rise * i) / 20 : 0.026 - (rise * Math.max(0, 2 * i - 1)) / 20;
      for (const t of [0.015, width - 0.015]) {
        const z = stairZ(x, q + t);
        const y = stone(x, z);
        gap = Math.max(gap, Math.abs(y - height), Math.abs(y - support(x, z)));
      }
      // The lower step owns the shared edge, even after the round trip
      // through a sloping chord.
      const at = stairZ(x, q + width);
      expect(support(x, at)).toBeCloseTo(support(x, at + 0.001), 6);
      q += width;
    }
    expect(q).toBeCloseTo(lower, 6);
    for (const t of [upper - 0.71, lower + 0.71]) {
      const z = stairZ(x, t);
      expect(stone(x, z)).toBeCloseTo(support(x, z), 5);
    }
  }
  expect(gap).toBeLessThan(0.0001);
});

test("the ribbed entrance course meets the eight narrow inlays on every central tread", async () => {
  const root = await frontModel();
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  const finish = (x: number, z: number) => {
    ray.ray.origin.set(x, 3, z);
    const hit = ray.intersectObject(root, true)[0];
    if (!hit?.face || !(hit.object instanceof T.Mesh)) throw Error("Missing entrance tread");
    return hit.object.geometry.getAttribute("illustration").getW(hit.instanceId ?? hit.face.a);
  };
  expect(finish(0, upper - 0.35)).toBe(Finish.FlutedStone);
  expect(finish(0, lower + 0.35)).toBe(Finish.Granite);
  for (const { top, end } of centerStairs) {
    const z = (top + end) / 2;
    for (let i = -4; i < 4; i++) {
      const x = (i + 0.5) * 2.4;
      expect(finish(x, z)).toBe(Finish.FlutedStone);
      for (const d of [-0.22, 0.22]) expect(finish(x + d, z)).toBe(Finish.Granite);
    }
  }
});

test("both seating arcs follow the measured radii and meet the apron without a gap", () => {
  expect(lawnSteps).toHaveLength(11);
  for (const sign of [-1, 1]) {
    for (const q of [upper, lower]) {
      expect(stairZ(sign * frontSteps.half, q)).toBeCloseTo(q, 6);
      for (const r of [24.37, 48.4, 85.3, 118.7]) {
        const x = r * sign;
        const z = stairZ(x, q);
        expect(Math.abs(Math.hypot(x + 2.25, z - 377.57) - (336.5 - (q - upper)))).toBeLessThan(
          0.003,
        );
      }
    }
    for (const r of [12.7, 15, 23, 85.3, 121.8, stairEdge]) {
      const x = sign * r;
      for (const t of lawnSteps) expect(stairStation(x, stairZ(x, t.end))).toBeCloseTo(t.end, 7);
    }
  }
});

test("the two sloping dividers bear on the seating up to the wider landing and both end posts", async () => {
  const root = await frontModel(),
    nav = navigation();
  const rays = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0));
  const walls = root.children.filter((o) => o instanceof T.InstancedMesh);
  let worst = -Infinity;
  for (const { x, head, foot } of stairDividers) {
    for (const dx of [-0.5, 0, 0.5]) {
      for (let z = head - 0.49; z < foot + 0.5; z += 0.087) {
        rays.ray.origin.set(x + dx, -6, z);
        const hit = rays.intersectObjects(walls, false)[0];
        if (!hit) throw Error("Missing masonry under divider at " + [x + dx, z]);
        worst = Math.max(worst, hit.point.y - support(x + dx, z));
        expect(nav.walk(x + dx, z)).toBe(false);
      }
    }
    for (const z of [head - 0.99, foot + 0.99]) expect(nav.walk(x, z)).toBe(true);
  }
  expect(worst).toBeLessThan(0);
});

test("old low flights resume on the new tiers without admitting buried saves or moving a clear hover", () => {
  const nav = navigation(),
    player = new Explorer(nav);
  for (const [x, z, feet] of [
    [118.3, 71.96, -3.133],
    [114, 68.7, -2.494],
    [121, 73.1, -3.133],
  ] as const) {
    const pose = { x, z, feet, ride: "fly", pitch: -0.5, yaw: 1.78 } as const;
    const floor = support(x, z);
    expect(nav.air(x, z, feet)).toBe(false);
    expect(player.restore(pose)).toBe(true);
    expect(player.snapshot()).toEqual({ ...pose, feet: floor });
    expect(player.restore({ ...pose, feet: feet - 0.09 })).toBe(false);
    const clear = { ...pose, feet: floor + 2 };
    expect(player.restore(clear)).toBe(true);
    expect(player.snapshot()).toEqual(clear);
  }
});

test("the shifted divider heads leave older visitors on the same upper walk", () => {
  const nav = navigation(),
    player = new Explorer(nav);
  for (const [x, z] of [
    [-65, 47],
    [65, 47.5],
  ] as const)
    for (const ride of ["walk", "bike", "fly"] as const) {
      const pose = { x, z, ride, feet: 0, pitch: -0.21, yaw: 1.05 };
      expect(nav.walk(x, z)).toBe(false);
      expect(player.restore(pose)).toBe(true);
      expect(player.snapshot()).toMatchObject({ x, ride, yaw: pose.yaw, pitch: pose.pitch });
      expect(player.z).toBeLessThan(z);
      expect(z - player.z).toBeLessThan(2.12);
      expect(
        ride === "fly"
          ? nav.air(x, player.z, player.feet)
          : nav.walk(x, player.z, ride === "bike" ? 0.46 : 0.34),
      ).toBe(true);
      const restored = player.snapshot();
      expect(player.restore(restored)).toBe(true);
      expect(player.snapshot()).toEqual(restored);
      expect(player.restore({ ...pose, z: 53 })).toBe(false);
    }
});

test("paired returns curve down to the apron and enclose the gap on both sides", async () => {
  const stone = await frontStone(),
    nav = navigation();
  const { inner, width, wall, head, tip, height } = stairReturn;
  for (const sign of [-1, 1]) {
    const mid = sign * (inner + width / 2);
    for (const side of [-1, 1]) {
      const x = mid + (side * (width - wall)) / 2;
      expect(stone(x, head + 0.1)).toBeCloseTo(height, 4);
      const crest = stone(x, tip - 2.4);
      expect(crest).toBeGreaterThan(stone(mid, tip - 2.4) + 1);
      expect(stone(x, tip - 0.5)).toBeLessThan(crest - 0.7);
      expect(stone(x, tip + 0.02)).toBeCloseTo(support(x, tip + 0.02), 4);
      for (const z of [head + 0.1, tip - 2.4, tip - 0.2]) {
        expect(nav.walk(x, z)).toBe(false);
        expect(nav.walk(mid, z)).toBe(false);
        expect(nav.walk(mid + side * (width / 2 + 0.5), z, 0.46)).toBe(true);
      }
    }
  }
});

test("a save next to either former stair wall resumes on the same side and can still be saved", () => {
  const nav = navigation();
  for (const sign of [-1, 1])
    for (const ride of ["walk", "bike", "fly"] as const) {
      const r = ride === "walk" ? 0.34 : ride === "bike" ? 0.46 : 0.48;
      for (const z of [43.04, 45.7, 48, 52.94]) {
        const position = {
          x: sign * (11.02 + r),
          z,
          feet: support(sign * (11.02 + r), z) + (ride === "fly" ? 1 : 0),
          ride,
          pitch: -0.5,
          yaw: 0.67,
        };
        const original = JSON.stringify({ version: 1, campus: 377510, evening: true, position });
        const files = new Map([[saveKey, original]]);
        const journal = new Journal({
          getItem: (k) => files.get(k) ?? null,
          setItem: (k, v) => files.set(k, v),
        });
        const player = new Explorer(nav, true);
        expect(journal.read(player)).toBe(true);
        expect(journal.warning).toBe("");
        expect(files.get(saveKey)).toBe(original);
        expect(player.snapshot()).toMatchObject({
          z,
          ride,
          pitch: position.pitch,
          yaw: position.yaw,
        });
        expect(sign * player.x).toBeGreaterThan(stairReturn.inner + stairReturn.width + r);
        expect(Math.abs(position.x - player.x)).toBeLessThan(1.2);
        if (ride === "fly") expect(nav.air(player.x, z, player.feet)).toBe(true);
        else expect(nav.walk(player.x, z, r)).toBe(true);
        journal.touch();
        journal.flush(player, false);
        expect(JSON.parse(files.get(saveKey)!).position).toEqual(player.snapshot());
        const q = new Explorer(nav);
        expect(q.restore(player.snapshot())).toBe(true);
        expect(q.snapshot()).toEqual(player.snapshot());
      }
    }
  // Do not move somebody already flying over the wall or loosen rejection
  // of a position inside the old obstruction.
  const player = new Explorer(nav),
    q = { x: 11.8, z: 47, yaw: 0, pitch: 0, feet: 14, ride: "fly" } as const;
  expect(player.restore(q)).toBe(true);
  expect(player.snapshot()).toEqual(q);
  expect(player.restore({ ...q, feet: -5 })).toBe(false);
  expect(player.restore({ ...q, ride: "walk", x: 10.39 })).toBe(false);
});

for (const small of [true, false])
  test("terrain stays under the stair noses on " + (small ? "touch" : "desktop"), () => {
    const { vertices, faces } = relief(small);
    const floor = elevation(new Float32Array(vertices), faces);
    let highest = -Infinity,
      where = "";
    for (let x = -stairEdge; x <= stairEdge; x += 0.37) {
      if (Math.abs(Math.abs(x) - 10.5) < 1) continue;
      for (let q = upper - frontSteps.apron + 0.01; q < lower + frontSteps.apron; q += 0.063) {
        const z = stairZ(x, q);
        const amount = floor(x, z) - support(x, z);
        if (amount > highest) {
          highest = amount;
          where = x + "," + z;
        }
      }
    }
    if (highest > 0) throw Error("Terrain above stairs by " + highest + " m at " + where);
    expect(highest).toBeLessThan(0);
  });

test("both flights keep feet on stone without a whole riser of head movement per frame", () => {
  const nav = navigation();
  for (const x of [-126, -84, -47, -22, -12.7, -9.2, 0, 9.2, 12.7, 22, 47, 84, 126])
    for (const sign of [-1, 1])
      for (const ride of ["walk", "bike"]) {
        const player = new Explorer(nav, true);
        const z = stairZ(x, sign > 0 ? lower + 1.2 : upper - 1.2);
        player.travel({ x, z, pitch: 0, yaw: 0 });
        if (ride === "bike") player.cycle();
        const input = { ...idle(), forward: sign };
        let delta = 0;
        for (let i = 0; i < (ride === "walk" ? 194 : 93); i++) {
          const previous = player.eye.y;
          player.update(input, 1 / 60);
          delta = Math.max(delta, Math.abs(player.eye.y - previous));
          expect(player.feet).toBeCloseTo(support(player.x, player.z), 6);
        }
        expect(player.feet).toBeCloseTo(sign > 0 ? 0 : -rise, 3);
        expect(delta).toBeLessThan(ride === "bike" ? 0.149 : 0.088);
      }
});
