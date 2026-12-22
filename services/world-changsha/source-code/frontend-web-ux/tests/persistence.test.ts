import { expect, test } from "bun:test";
import { findPlace, poseOf, worldBounds } from "../src/geography";
import { resume, saveKey, valid } from "../src/persistence";
import { grade, move, walkable } from "../src/walking";
import { ground } from "../src/site";

const jiangge = poseOf(findPlace("jiangge")!);
const taiping = poseOf(findPlace("taiping")!);
const gallery = poseOf(findPlace("gallery")!);
const riverside = { x: -14, z: -1157, yaw: 0, pitch: 0.1 };
function memory(raw: string | null = null) {
  const data = {
    raw,
    writes: 0,
    getItem(key: string) {
      expect(key).toBe("world-changsha:walk:v1");
      return data.raw;
    },
    setItem(key: string, value: string) {
      expect(key).toBe(saveKey);
      data.writes++;
      data.raw = value;
    },
  };
  return data;
}

test("resume existing v1 positions, keep direct links temporary, and skip unchanged saves", () => {
  const old = JSON.stringify(taiping, null, 2);
  const data = memory(old);
  const session = resume("", () => data);
  expect(session.pose).toEqual(taiping);
  expect(session.warning).toBe(false);
  expect(session.write()).toBe(true);
  const tour = resume("?place=gallery", () => data);
  expect(tour.pose).toEqual(gallery);
  expect(tour.write()).toBe(true);
  expect(data.raw).toBe(old);
  expect(data.writes).toBe(0);
  tour.pose.yaw += 0.2;
  expect(tour.write()).toBe(true);
  expect(tour.write()).toBe(true);
  expect(data.writes).toBe(1);
  expect(resume("", () => data).pose).toEqual(tour.pose);
});

test("entering and leaving the east-bank underpass changes the stored layer only for Changsha", () => {
  const otherKey = "world-suzhou:walk:v1";
  const untouched = JSON.stringify({ x: 0, z: 0, yaw: 1, pitch: 0 }, null, 2);
  const records = new Map([[otherKey, untouched]]);
  const store = () => ({
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => {
      records.set(key, value);
    },
  });
  const fromBank = resume("", store);
  expect(fromBank.pose).toEqual(jiangge);
  Object.assign(fromBank.pose, riverside);
  move(fromBank.pose, 1, 0, 7);
  expect(fromBank.pose.under).toBe(true);
  expect(fromBank.write()).toBe(true);
  const lower = resume("", store);
  expect(lower.pose).toEqual(fromBank.pose);
  const { x, z, under } = lower.pose;
  expect(grade(x, z, under)).toBe(ground);
  expect(grade(x, z)).toBeGreaterThan(8);
  lower.checkLanding();
  expect(lower.warning).toBe(false);
  const raw = records.get(saveKey);
  const tour = resume("?place=bridge", store);
  expect(tour.pose).toEqual(poseOf(findPlace("bridge")!));
  expect(tour.write()).toBe(true);
  expect(records.get(saveKey)).toBe(raw);
  move(lower.pose, -1, 0, 7);
  expect(lower.pose.under).toBeUndefined();
  expect(lower.write()).toBe(true);
  expect(resume("", store).pose).toEqual(lower.pose);
  expect(JSON.parse(records.get(saveKey)!)).not.toHaveProperty("under");
  expect(records.get(otherKey)).toBe(untouched);
  expect(records.size).toBe(2);
});

test("invalid, empty and future records stay byte-identical, including on direct entry", () => {
  for (const raw of [
    "",
    "null",
    "{",
    "[]",
    "{}",
    JSON.stringify({ ...taiping, version: 2 }),
    JSON.stringify({ state: taiping, version: 2 }),
    JSON.stringify({ ...taiping, extra: true }),
    JSON.stringify({ ...taiping, x: "1" }),
    JSON.stringify({ ...taiping, yaw: 99 }),
    JSON.stringify({ ...taiping, z: worldBounds.minZ - 1 }),
    JSON.stringify({ ...taiping, z: worldBounds.maxZ + 1 }),
    JSON.stringify({ ...taiping, pitch: 1.37 }),
    ...[false, null, 1, 0, "true", []].map((under) => JSON.stringify({ ...taiping, under })),
    JSON.stringify({ ...taiping, under: true, version: 2 }),
  ]) {
    const data = memory(raw);
    for (const search of ["", "?place=gallery"]) {
      const session = resume(search, () => data);
      expect(session.warning).toBe(true);
      expect(session.pose).toEqual(search ? gallery : jiangge);
      session.pose.yaw += 0.5;
      expect(session.write()).toBe(false);
      expect(data.raw).toBe(raw);
      expect(data.writes).toBe(0);
    }
  }
});

test("stale tabs never replace another tab's first save, replacement or deletion", () => {
  for (const raw of [null, JSON.stringify(taiping)]) {
    const data = memory(raw);
    const stale = resume("", () => data),
      other = resume("", () => data);
    Object.assign(other.pose, gallery);
    expect(other.write()).toBe(true);
    stale.pose.pitch += 0.12;
    expect(stale.write()).toBe(false);
    expect(data.raw).toBe(JSON.stringify(gallery));
    data.raw = raw;
    expect(stale.write()).toBe(false);
    expect(data.writes).toBe(1);
    data.raw = null;
    other.pose.yaw += 0.4;
    expect(other.write()).toBe(false);
    expect(data.raw).toBeNull();
  }
});

test("storage denial, invalid live poses and quota errors never destroy prior progress", () => {
  const denied = resume("", () => {
    throw Error("denied");
  });
  expect(denied.warning).toBe(true);
  denied.pose.yaw += 0.1;
  expect(denied.write()).toBe(false);
  const original = JSON.stringify(gallery),
    data = memory(original);
  const session = resume("", () => data);
  for (const value of [NaN, Infinity, -Infinity, worldBounds.minX - 1, worldBounds.maxX + 1]) {
    session.pose.x = value;
    expect(valid(session.pose)).toBe(false);
    expect(session.write()).toBe(false);
  }
  Object.assign(session.pose, jiangge);
  const set = data.setItem;
  data.setItem = () => {
    throw Error("full");
  };
  expect(session.write()).toBe(false);
  expect(data.raw).toBe(original);
  data.setItem = set;
  expect(session.write()).toBe(true);
  expect(data.writes).toBe(1);
  expect(data.raw).toBe(JSON.stringify(jiangge));
});

test("only a confirmed landing can replace a record in water or on an impossible lower level", () => {
  for (const invalid of [
    { x: -125, z: 12, yaw: 0, pitch: 0 },
    { ...jiangge, under: true as const },
    { ...poseOf(findPlace("bridge")!), under: true as const },
  ]) {
    const original = JSON.stringify(invalid, null, 2);
    const data = memory(original);
    const blocked = resume("", () => data);
    expect(blocked.warning).toBe(false);
    expect(blocked.pose).toEqual(invalid);
    expect(walkable(blocked.pose.x, blocked.pose.z, blocked.pose.under)).toBe(false);
    delete blocked.pose.under;
    Object.assign(blocked.pose, jiangge);
    blocked.checkLanding();
    expect(blocked.warning).toBe(true);
    blocked.pose.pitch += 0.1;
    expect(blocked.write()).toBe(false);
    expect(data.raw).toBe(original);
    expect(data.writes).toBe(0);
  }

  const known = memory(JSON.stringify(taiping));
  const map = resume("", () => known);
  Object.assign(map.pose, jiangge);
  map.checkLanding("?place=jiangge");
  expect(map.warning).toBe(false);
  expect(map.write()).toBe(true);
  expect(known.raw).toBe(JSON.stringify(jiangge));
});
