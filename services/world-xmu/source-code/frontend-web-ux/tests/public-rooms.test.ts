import { expect, test } from "bun:test";
import { Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { campusPlaces, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { arcadeBays, furongHouses, gardenGates } from "../src/pages/home/furong-plan";
import { Game, distance } from "../src/pages/home/game";
import { inside } from "../src/pages/home/geography";
import { furongResidences } from "../src/pages/home/postcard-furong";
import { zengcuoanTeaching } from "../src/pages/home/zengcuoan-teaching";
import { haiyunRooms } from "../src/pages/home/teaching-halls";
import { terrainHeight } from "../src/pages/home/relief";
import {
  along,
  rows,
  allSchools,
  schools,
  apartments,
  type Front,
} from "../src/pages/home/public-places";
import { WalkingGuide } from "../src/pages/home/walking-route";

function district(high: boolean) {
  const g = new Game();
  const c = new Campus(new Scene(), g, high);
  c.sign = () => {};
  buildings(c);
  c.place();
  c.lot = "";
  c.base = undefined;
  furongResidences(c);
  zengcuoanTeaching(c);
  haiyunRooms(c, terrainHeight(908, 429));
  return g;
}
function visit(g: Game, frame: Front, key?: string) {
  const pos = (u: number, v: number) => {
    const [x, z] = along(frame, u, v);
    return { x, z };
  };
  const start = (u: number, v: number) => {
    const p = pos(u, v);
    const site = key
      ? walkStart(campusPlaces.find((s) => s.key === key)!)
      : { ...p, yaw: -frame.yaw };
    expect(distance(p, site)).toBeLessThan(0.001);
    if (frame === apartments) expect(Math.cos(site.yaw + frame.yaw)).toBeGreaterThan(0.99);
    else expect(Math.cos(site.yaw + frame.yaw)).toBeCloseTo(1, 5);
    g.reset();
    expect(g.walkTo(site, site.yaw)).toBe(true);
    expect(distance(p, g.player)).toBeLessThan(0.001);
    return p;
  };
  const go = (u: number, v: number, blocked = false) => {
    const p = pos(u, v);
    let steps = 0;
    for (let i = 0; i < 950 && distance(p, g.player) > 0.062; i++) {
      g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
      const before = g.height;
      g.tick(1 / 60, 0, Math.min(1, distance(p, g.player) * 2.4), false, false);
      const rise = Math.abs(before - g.height);
      expect(rise).toBeLessThan(0.246);
      if (rise > 0.075) steps++;
      if (blocked && i >= 100) break;
    }
    if (blocked) expect(distance(p, g.player)).toBeGreaterThan(0.22);
    else
      expect(
        distance(p, g.player),
        [frame.x, frame.z, u, v, g.height, g.player.x, g.player.z].join(", "),
      ).toBeLessThan(0.066);
    return steps;
  };
  const resume = (level: 1 | 2) => {
    const h = g.height;
    expect(g.footSupport?.floor).toBe(level);
    expect(g.canEnter).toBe(false);
    expect(g.toggleFlight()).toContain("室外");
    expect(g.toggleBike()).toContain("室外");
    g.changeView();
    expect(g.roomView).toBe(true);
    expect(g.firstPerson).toBe(false);
    const save = JSON.parse(JSON.stringify(g.snapshot()));
    expect(isSaveData(save)).toBe(true);
    expect(save.roomView).toBeUndefined();
    expect(save.walkLevel).toBe(level === 2 ? 2 : undefined);
    g.restore(save);
    expect(g.footSupport?.floor).toBe(level);
    expect(g.roomView).toBe(false);
    expect(g.height).toBeCloseTo(h, 5);
    expect(distance(save.player, g.player)).toBeLessThan(0.001);
  };
  return { start, go, resume, pos };
}

test("the official Siming service points retain their identities and searchable local names", () => {
  for (const [q, id] of [
    ["工行", "p389959"],
    ["南光支行", "p389958"],
    ["中行", "p389957"],
    ["中国银行 三家村支行", "p389957"],
    ["中国建设银行 厦门南光支行", "p389958"],
    ["中国工商银行 三家村支行", "p389959"],
    ["芙蓉5号楼 · 芙蓉生活超市", "p391225"],
    ["芙蓉6号楼 · 芙蓉生活超市", "p391226"],
    ["芙蓉五号楼超市", "p391225"],
    ["芙蓉六号楼超市", "p391226"],
    ["庄汉水楼教室", "b382462"],
    ["嘉庚五教室", "b382417"],
  ] as const)
    expect(searchPlaces(q, "")[0]?.key, q).toBe(id);
  for (const row of rows)
    for (const { title, sign, key } of row.shops) {
      expect(
        searchPlaces(title, "").map((p) => p.key),
        title,
      ).toEqual([key]);
      expect(
        searchPlaces(sign, "").map((p) => p.key),
        sign,
      ).toContain(key);
    }
  for (const query of ["银行", "校内的银行", "校内银行"])
    expect(new Set(searchPlaces(query, "").map((s) => s.key))).toEqual(
      new Set(["p389959", "p389958", "p389957"]),
    );
  expect(
    new Set(
      searchPlaces("教室", "")
        .filter((p) => p.access?.label === "两层教室")
        .map((p) => p.key),
    ),
  ).toEqual(new Set(allSchools.map((s) => s.key)));
  for (const query of ["生活超市", "芙蓉生活超市", "芙蓉楼群底部的生活超市"])
    expect(new Set(searchPlaces(query, "").map((s) => s.key))).toEqual(
      new Set(["p391225", "p391226"]),
    );
});

for (const high of [false, true]) {
  const g = district(high);
  const tier = high ? "high" : "mobile";
  test(tier + " · restore a pre-renovation save blocked by a new window, railing or desk", () => {
    for (const frame of [rows[0]!, ...allSchools]) {
      const { pos } = visit(g, frame);
      const point = "shops" in frame ? pos(frame.shops[0]!.u + 3, -3.45) : pos(3.79, -3.34);
      const y = g.walks!.sample(point.x, point.z)!.y;
      expect(g.solid(point.x, point.z, 0.34)).toBe(false);
      expect(g.walks!.blocked(point.x, point.z, y + 0.04, y + 1.78, 0.34)).toBe(true);
      for (const driving of [true, false]) {
        g.reset();
        const old = {
          ...g.snapshot(),
          driving,
          outfit: 1,
          daylight: 2,
          visited: [1, 3, 5],
          [driving ? "car" : "player"]: { ...point, yaw: 0.36 },
        };
        const original = JSON.stringify(old);
        expect(isSaveData(old)).toBe(true);
        g.restore(old);
        expect(JSON.stringify(old)).toBe(original);
        expect(g.driving).toBe(driving);
        expect(g.snapshot().visited).toEqual(old.visited);
        expect(g.snapshot().outfit).toBe(1);
        expect(g.daylight).toBe(2);
        const p = { ...g.subject };
        expect(distance(point, p)).toBeGreaterThan(0.34);
        expect(distance(point, p)).toBeLessThan(driving ? 23 : 3);
        const h = g.height;
        expect(g.walks!.blocked(p.x, p.z, h + 0.04, h + 1.78, 0.34)).toBe(false);
        g.restore(g.snapshot());
        expect(distance(p, g.subject)).toBeLessThan(0.001);
      }
    }
  });
  for (const row of rows) {
    for (const unit of row.shops)
      test(
        tier + " · " + unit.title + " · enter, save, window and furniture collision, leave",
        () => {
          const { start, go, resume } = visit(g, row, unit.key),
            { u, approach } = unit;
          start(u, approach);
          go(u, -5.42);
          expect(g.height).toBeCloseTo(row.floor, 5);
          resume(1);
          const market = unit.brand === "market" || unit.brand === "grocer";
          if (market) go(u + 3, -5.42, true);
          else go(u, -8.2, true);
          go(u, -5.42);
          go(u, -1.62);
          go(u + 3.4, -1.62);
          go(u + 3.4, -4.74, true);
          go(u + 3.4, -1.62);
          go(u, -1.62);
          go(u, approach);
          expect(g.footSupport).toBeUndefined();
        },
      );
  }
  test(tier + " · no gap between cases and slower final steps in the grocery", () => {
    for (const row of rows.slice(0, 2)) {
      const shop = row.shops.find((s) => s.key === "p391225" || s.key === "p391226")!;
      const { start, go, pos } = visit(g, row);
      start(shop.u, shop.approach);
      go(shop.u, -4.81);
      g.view = -row.yaw;
      for (let i = 0; i < 20; i++) g.tick(1 / 60, 0, 1, false, false);
      expect(g.speed).toBeCloseTo(2.15, 3);
      for (let i = 0; i < 18; i++) g.tick(1 / 60, 0, 1, true, false);
      expect(g.speed).toBeCloseTo(4.35, 3);
      for (let i = 0; i < 90; i++) g.tick(1 / 60, 0, 1, false, false);
      expect(distance(g.player, pos(shop.u, -8.74))).toBeLessThan(0.1);
      const p = pos(shop.u, -9.86);
      expect(g.walks!.blocked(p.x, p.z, row.floor + 0.04, row.floor + 1.78, 0.34)).toBe(true);
    }
  });
  test(tier + " · clerk positions are collision-aware and never enter saves", () => {
    const staff = g.walks!.attendants;
    expect(staff).toHaveLength(8);
    expect(staff.filter((a) => a.cashier)).toHaveLength(2);
    for (const p of staff) {
      expect(g.walks!.sample(p.x, p.z)?.y).toBeCloseTo(p.y, 3);
      expect(g.walks!.blocked(p.x, p.z, p.y + 0.04, p.y + 1.78, 0.34)).toBe(true);
    }
    expect(g.snapshot()).not.toHaveProperty("attendants");
  });
  test(
    tier + " · backing out of class keeps the local name but never expands the save footprint",
    () => {
      for (const s of schools) {
        const forecourt = g.areas.find((a) => a.name === s.title + "前")!;
        expect(forecourt.rebuilt).toBeUndefined();
        expect(inside(forecourt.outline, ...along(s, 0, 15))).toBe(true);
        expect(inside(forecourt.outline, ...along(s, 0, s.approach))).toBe(false);
        expect(inside(forecourt.outline, ...along(s, 0, 23))).toBe(false);
      }
    },
  );
  for (const s of allSchools) {
    const n = s.width >= 43 ? 2 : 1;
    const aisle = 2 + (s.width / 2 - 2.22) / (2 * n);
    const offset = s === apartments ? 1.85 : 0;
    test(tier + " · " + s.title + " · both floors, each room and the landing", () => {
      const { start, go, resume } = visit(g, s, s.key);
      start(offset, s.approach);
      go(0, -1.72);
      expect(aisle).toBeGreaterThan(6.5);
      for (const level of [1, 2] as const) {
        if (level === 2) {
          expect(go(0, -11.13)).toBeGreaterThanOrEqual(20);
          expect(g.height).toBeCloseTo(s.floor + s.rise, 4);
          resume(2);
          go(aisle, -11.13);
          go(aisle, -1.72);
        }
        for (const sign of [-1, 1])
          for (let i = 0; i < n; i++) {
            const mid = sign * (2 + ((i + 0.5) * (s.width / 2 - 2.22)) / n);
            go(mid, -1.72);
            go(mid, -6.3);
            resume(level);
            const info = g.walks!.roomAt(g.player.x, g.player.z, g.height);
            expect(info?.hint).toContain(s.course);
            expect(info?.code).toBe(String(level * 100 + (sign < 0 ? n - i : n + i + 1)));
            expect(g.walks!.roomAt(g.player.x, g.player.z, g.height + 0.28)).toBeUndefined();
            go(mid + 2.35, -6.3, true);
            go(mid, -6.3);
            go(mid, -1.72);
            go(mid + 3.2, -1.72);
            go(mid + 3.2, -4.38, true);
            go(mid + 3.2, -1.72);
          }
        if (level === 2) {
          go(aisle, -1.72);
          go(aisle, -11.13);
          go(0, -11.13);
          expect(go(0, -1.72)).toBeGreaterThanOrEqual(20);
        }
        go(0, -1.72);
      }
      go(0, s.approach);
      expect(g.footSupport).toBeUndefined();
    });
    test(tier + " · " + s.title + " · guide exits the upstairs classroom by the stairs", () => {
      const { start, go, resume } = visit(g, s, s.key);
      const home = start(offset, s.approach);
      go(0, -11.13);
      go(aisle, -11.13);
      go(aisle, -5.57);
      resume(2);
      const guide = new WalkingGuide(g, home);
      for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      const floors = new Set<number>();
      for (let i = 0; i < 600 && distance(g.player, home) > 1.66; i++) {
        guide.update();
        for (let k = 0; k < 6; k++) {
          const h = g.height;
          floors.add(g.footSupport?.floor ?? -1);
          const motion = guide.steer(0, 1, 1 / 60, false);
          g.tick(1 / 60, motion?.x ?? 0, motion?.y ?? 1, false, false);
          expect(Math.abs(g.height - h)).toBeLessThan(0.246);
        }
      }
      guide.dispose();
      expect(distance(g.player, home)).toBeLessThan(1.7);
      expect([...floors]).toEqual([2, 1, 0, -1]);
    });
  }
  for (const [i, [x, z, yaw, w, d]] of furongHouses.entries()) {
    test(
      tier + " · 芙蓉" + (i + 1) + " · both arcades connect two garden stairs and block the piers",
      () => {
        const { start, go, resume } = visit(g, { x, z, yaw });
        const [a, b] = gardenGates(w),
          { bay } = arcadeBays(w);
        for (const sign of [-1, 1]) {
          const depth = d / 2;
          start(sign * a, depth + 4.45);
          go(sign * a, depth - 1.35);
          resume(1);
          expect(g.walks!.roomAt(g.player.x, g.player.z, g.height)?.openAir).toBe(true);
          go(sign * (a + bay / 2), depth - 1.35);
          go(sign * (a + bay / 2), depth, true);
          go(sign * (a + bay / 2), depth - 1.35);
          go(sign * b, depth - 1.35);
          go(sign * b, depth + 4.3);
          expect(g.footSupport?.floor).toBeFalsy();
        }
      },
    );
  }
}
