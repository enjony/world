import { expect, test } from "bun:test";
import { findPlace, poseOf } from "../src/geography";
import { resume, saveKey, valid } from "../src/persistence";

const canal = poseOf(findPlace("canal")!);
const garden = poseOf(findPlace("garden")!);
const tea = poseOf(findPlace("tea")!);
function memory(raw: string | null = null) {
  const data = {
    raw,
    writes: 0,
    getItem(key: string) {
      expect(key).toBe("world-suzhou:walk:v1");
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
  const old = JSON.stringify(garden, null, 2);
  const data = memory(old);
  const session = resume("", () => data);
  expect(session.pose).toEqual(garden);
  expect(session.warning).toBe(false);
  expect(session.write()).toBe(true);
  const tour = resume("?place=tea", () => data);
  expect(tour.pose).toEqual(tea);
  expect(tour.write()).toBe(true);
  expect(data.raw).toBe(old);
  expect(data.writes).toBe(0);
  tour.pose.yaw += 0.2;
  expect(tour.write()).toBe(true);
  expect(tour.write()).toBe(true);
  expect(data.writes).toBe(1);
  expect(resume("", () => data).pose).toEqual(tour.pose);
});

test("invalid, empty and future records stay byte-identical, including on direct entry", () => {
  for (const raw of [
    "",
    "null",
    "{",
    "[]",
    "{}",
    JSON.stringify({ ...garden, version: 2 }),
    JSON.stringify({ state: garden, version: 2 }),
    JSON.stringify({ ...garden, extra: true }),
    JSON.stringify({ ...garden, x: "1" }),
    JSON.stringify({ ...garden, yaw: 99 }),
    JSON.stringify({ ...garden, z: -1387 }),
    JSON.stringify({ ...garden, pitch: 1.37 }),
  ]) {
    const data = memory(raw);
    for (const search of ["", "?place=tea"]) {
      const session = resume(search, () => data);
      expect(session.warning).toBe(true);
      expect(session.pose).toEqual(search ? tea : canal);
      session.pose.yaw += 0.5;
      expect(session.write()).toBe(false);
      expect(data.raw).toBe(raw);
      expect(data.writes).toBe(0);
    }
  }
});

test("stale tabs never replace another tab's first save, replacement or deletion", () => {
  for (const raw of [null, JSON.stringify(garden)]) {
    const data = memory(raw);
    const stale = resume("", () => data),
      other = resume("", () => data);
    Object.assign(other.pose, tea);
    expect(other.write()).toBe(true);
    stale.pose.pitch += 0.12;
    expect(stale.write()).toBe(false);
    expect(data.raw).toBe(JSON.stringify(tea));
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
  const original = JSON.stringify(tea),
    data = memory(original);
  const session = resume("", () => data);
  for (const value of [NaN, Infinity, -Infinity, -682, 151]) {
    session.pose.x = value;
    expect(valid(session.pose)).toBe(false);
    expect(session.write()).toBe(false);
  }
  Object.assign(session.pose, canal);
  const set = data.setItem;
  data.setItem = () => {
    throw Error("full");
  };
  expect(session.write()).toBe(false);
  expect(data.raw).toBe(original);
  data.setItem = set;
  expect(session.write()).toBe(true);
  expect(data.writes).toBe(1);
  expect(data.raw).toBe(JSON.stringify(canal));
});

test("a scene fallback protects the previous record while an explicit map visit can save", () => {
  const original = JSON.stringify({ x: 149, z: 330, yaw: 0, pitch: 0 });
  const data = memory(original);
  const blocked = resume("", () => data);
  Object.assign(blocked.pose, canal);
  blocked.checkLanding();
  expect(blocked.warning).toBe(true);
  blocked.pose.pitch += 0.1;
  expect(blocked.write()).toBe(false);
  expect(data.raw).toBe(original);

  const known = memory(JSON.stringify(garden));
  const map = resume("", () => known);
  Object.assign(map.pose, canal);
  map.checkLanding("?place=canal");
  expect(map.warning).toBe(false);
  expect(map.write()).toBe(true);
  expect(known.raw).toBe(JSON.stringify(canal));
});

test("six-district progress requires a verified landing, survives underpasses and returns to v1", () => {
  const data = memory(JSON.stringify(canal));
  const visit = resume("", () => data);
  const out = { x: 1482, z: 82, yaw: 1.46, pitch: 0, under: true as const };
  Object.assign(visit.pose, out);
  expect(visit.write()).toBeFalse();
  expect(visit.write(() => false)).toBeFalse();
  expect(data.raw).toBe(JSON.stringify(canal));
  expect(visit.write((at) => at.x === 1482)).toBeTrue();
  expect(JSON.parse(data.raw!)).toEqual({ region: 1, ...out });
  const again = resume("", () => data);
  expect(again.pose).toEqual(out);
  Object.assign(again.pose, tea);
  expect(again.write()).toBeTrue();
  expect(data.raw).toBe(JSON.stringify(tea));
  for (const value of [
    { ...out },
    { ...out, region: 2 },
    { ...out, region: 1, x: -70000 },
    { ...out, region: 1, extra: 1 },
  ]) {
    const stored = memory(JSON.stringify(value));
    const loaded = resume("", () => stored);
    expect(loaded.warning).toBeTrue();
    expect(loaded.pose).toEqual(canal);
  }
});
