import { expect, test } from "bun:test";
import { CampusCamera, drawingPitch, drawingYaw, north } from "../src/campus/camera";
import {
  byOwner,
  byPlace,
  directory,
  landmarks,
  parts,
  topics,
  viewpoints,
} from "../src/campus/catalog";
import { Journey, neutral } from "../src/journey";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { Land, decode } from "../src/land";
import { distance, project, px, wings } from "../src/survey";
import { places } from "../src/places";

const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land));

test("every landmark, gate and model entrance can be reached, faced and walked from", () => {
  expect(landmarks).toHaveLength(places.length);
  expect(parts).toHaveLength(wings.length);
  expect(viewpoints(byPlace("gate")!, nav)).toHaveLength(3);
  expect(byPlace("图书馆")!.wing!.id).toBe("library");
  for (const topic of topics) for (const id of topic.ids) expect(byPlace(id)?.place?.id).toBe(id);
  for (const p of directory) {
    const tag = p.place?.id ?? p.wing!.id;
    if (p.owner) expect(byOwner(p.owner)?.name, tag).toContain(p.name);
    const candidates = viewpoints(p, nav);
    expect(candidates.length, tag).toBeGreaterThan(0);
    for (const v of candidates) {
      const j = new Journey(nav);
      expect(j.moveTo(v), tag).toBe(true);
      expect(distance(j.eye, v), tag).toBeLessThan(0.01);
      expect(j.eye.yaw, tag).toBeCloseTo(v.yaw, 5);
      expect(j.eye.pitch, tag).toBeCloseTo(v.pitch, 5);
      if (p.wing && v.label !== "地标机位") {
        const target = v.aim ?? p;
        expect(j.eye.yaw, tag).toBeCloseTo(Math.atan2(target.x - v.x, v.z - target.z), 5);
        expect(land.water(v.x, v.z), tag).toBe(false);
      }
      for (let i = 0; i < 25; i++) j.tick({ ...neutral(), forward: 1 });
      expect(distance(j.eye, v), tag).toBeGreaterThan(0.46);
    }
  }
});

test("orthographic screen coordinates, pointer anchoring and projection of the old drawing agree", () => {
  const view = new CampusCamera();
  view.resize(1440, 900, { left: 327, top: 190, right: 1350, bottom: 840 });
  view.fit();
  for (const preset of ["overview", "top"] as const) {
    view.fit(preset);
    for (const w of wings) {
      const p = view.project(w);
      expect(p.x).toBeGreaterThan(327);
      expect(p.x).toBeLessThan(1350);
      expect(p.y).toBeGreaterThan(190);
      expect(p.y).toBeLessThan(840);
      expect(distance(w, view.plane(p.x, p.y))).toBeLessThan(0.0001);
    }
    if (preset === "top") expect(view.compass).toBeCloseTo(0);
    const cursor = view.plane(665, 423);
    view.zoom(2, 665, 423);
    expect(distance(cursor, view.plane(665, 423))).toBeLessThan(0.0001);
    const bar = view.scaleBar;
    expect(bar.width / bar.metres).toBeCloseTo(view.frame.scale, 6);
    view.pan(38, 29);
    expect(view.project(cursor).x).toBeCloseTo(703, 4);
    expect(view.project(cursor).y).toBeCloseTo(452, 4);
  }
  view.focus(places[2], 24, 270, drawingYaw, drawingPitch);
  const center = view.screenCenter;
  const { u, v } = project(center.x, center.z);
  for (const p of wings) {
    const roof = project(p.x, p.z, p.h);
    const at = view.project(p, p.h);
    expect(at.x).toBeCloseTo(720 + ((roof.u - u) * view.frame.scale) / px, 5);
    expect(at.y).toBeCloseTo(450 + ((roof.v - v) * view.frame.scale) / px, 5);
  }
});
test("share links round trip finite cameras and bound untrusted inputs", () => {
  const view = new CampusCamera();
  view.resize(390, 844, { left: 12, top: 256, right: 325, bottom: 780 });
  view.fit();
  view.rotate(185, -56);
  view.zoom(2);
  const s = view.serialize();
  view.fit("top");
  expect(view.restore(s)).toBe(true);
  expect(view.serialize()).toBe(s);
  for (const text of [
    null,
    "0,0,0,0,0",
    "1,,0,1,0,2",
    "1000,0,0,0,0,0",
    "0,0,NaN,0,0,1",
    "0,0,0,Infinity,0,1",
    "0,0,0,0,0,-1",
  ])
    expect(view.restore(text)).toBe(false);
  expect(view.restore("900000,1000,-10000,5000,1000,90000")).toBe(true);
  expect(view.frame.x).toBeLessThan(1400);
  expect(view.frame.z).toBeGreaterThan(-1000);
  expect(view.frame.scale).toBeLessThanOrEqual(16);
  expect(view.frame.pitch).toBeCloseTo(north);
});
