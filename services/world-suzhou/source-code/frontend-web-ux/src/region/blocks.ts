import { forecourt } from "./courts";
import { slot, size } from "./survey";
import * as T from "three";
import { sample, type Vec } from "../geography";
import { Batch, tone } from "../mesh";
import type { Landmark } from "./landmark";
import { elevation, origin, type Building, type Cell, type Shape } from "./survey";
import { hiddenBuilding } from "./surface";
import { streets } from "./streets";

export type Scale = "walk" | "sandbox" | "whitebox";
export const colors = [
  0x95a36b, 0x548f9c, 0x88a65d, 0x678c50, 0xb3b470, 0xc8bd9e, 0xc7c0ae, 0xb2afa7, 0xc8bba4,
  0x9eb56c,
];
const walls = [
  [0xe8e6d8, 0xf5f1df, 0xdacfc0],
  [0xdac6a8, 0xd6d3cb, 0xc2b7a4, 0xe2d7c7, 0xd7c2a8],
  [0x829fae, 0x8ba1a7, 0xa7bbbd, 0x75929f],
  [0xb7bdba, 0xc6c8c1, 0xc8c0b1],
  [0xe2d6bd, 0xd5c3a6, 0xefecdf, 0xe2ddd0],
  [0xc59a78, 0xdccbb7, 0xc8bfb1],
];
type Mode = { scale: Scale; material: T.Material; plain: T.Material };
const pigment = (b: Building) => {
  const palette = walls[b.kind - 30]!;
  const roll = sample(Math.round(b.x * 67 + b.z * 121));
  return palette[Math.floor(roll * palette.length)]!;
};
export function footprint(batch: Batch, cell: Cell, building: Building, white: boolean) {
  const { path, kind, height, holes } = building;
  let y = elevation(cell, building.x, building.z),
    low = y,
    high = y;
  if (cell.relief) {
    for (const [i, [x, z]] of path.entries()) {
      const [u, v] = path[(i + 1) % path.length]!;
      const corner = elevation(cell, x, z),
        edge = elevation(cell, (x + u) / 2, (z + v) / 2);
      low = Math.min(low, corner, edge);
      high = Math.max(high, corner, edge);
    }
    if (high - low > 0.25) y = high + 0.1;
  }
  const wall = white ? 0xf9f8f1 : pigment(building);
  const gable = (kind === 30 || kind === 34) && height <= 14 && path.length === 4 && !holes.length;
  const top = y + height;
  const roof = white
    ? 0xeae8e1
    : kind === 30
      ? 0x475151
      : kind === 34
        ? 0x77726a
        : kind === 33
          ? 0x7995a0
          : kind === 32
            ? 0x778994
            : 0xbfb9a9;
  const base = tone(wall, 0.62);
  batch.surface = kind;
  for (const ring of [path, ...holes])
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i]!,
        [u, v] = ring[(i + 1) % ring.length]!;
      const terrace = high - low > 0.25;
      const h = terrace ? y : Math.min(elevation(cell, x, z), elevation(cell, u, v), y) - 0.24;
      if (terrace) {
        batch.surface = 0;
        batch.quad(
          [x, low - 0.5, z],
          [u, low - 0.5, v],
          [u, y, v],
          [x, y, z],
          white ? 0xe1e1db : 0x888378,
          white ? 0xc7c7c0 : 0x69655b,
        );
        batch.surface = kind;
      }
      batch.quad([x, h, z], [u, h, v], [u, top, v], [x, top, z], wall, base);
    }
  batch.surface = 0;
  if (gable) {
    const length = (i: number) => Math.hypot(path[i]![0] - path[1]![0], path[i]![1] - path[1]![1]);
    const first = length(0) < length(2) ? 0 : 1;
    const pts = Array.from({ length: 4 }, (_, j): Vec => {
      const [x, z] = path[(first + j) % 4]!;
      return [x, top, z];
    });
    const pitch = Math.min(2.15, Math.min(length(0), length(2)) * 0.23);
    const mid = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, top + pitch, (a[2] + b[2]) / 2];
    const [a, b, c, d] = pts as [Vec, Vec, Vec, Vec];
    const one = mid(a, b),
      two = mid(c, d);
    batch.tri(a, b, one, wall);
    batch.tri(c, d, two, wall);
    batch.quad(a, one, two, d, roof);
    batch.quad(b, c, two, one, tone(roof, 1.14));
  } else batch.patch(path, holes, top, roof);
}

function hill(b: Batch, cell: Cell, color: number) {
  const [x, z] = origin(cell.id);
  const values = cell.relief!;
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      const at = (u: number, v: number): Vec => [
        x + u * 64,
        values[v * 33 + u]! * 0.25 - 0.012,
        z + v * 64,
      ];
      const a = at(i, j),
        c = at(i + 1, j),
        d = at(i, j + 1),
        e = at(i + 1, j + 1);
      if (Math.max(a[1], c[1], d[1], e[1]) <= 0) continue;
      const tint = tone(color, 0.87 + sample(i + j * 33) * 0.12);
      b.tri(a, d, c, tint);
      b.tri(c, d, e, tint);
    }
}
export function fillGround(b: Batch, shape: Shape, white: boolean, offset = 0) {
  const k = shape.kind;
  const color = white
    ? k === 1
      ? 0x95b9c9
      : k >= 10
        ? 0xd6d8ce
        : k <= 4
          ? 0xb3c5ae
          : 0xd5cebf
    : colors[k >= 10 ? 0 : k]!;
  b.surface = k >= 10 ? 2 : k;
  const y = k >= 10 ? -0.024 : k === 1 ? 0.032 : k === 9 ? 0.021 : k * 0.0025;
  b.patch(shape.path, shape.holes, y + offset, color);
}
export function drawCell(cell: Cell, landmarks: Landmark[], mode: Mode) {
  const group = new T.Group();
  group.name = "苏州街区 " + cell.id;
  const white = mode.scale === "whitebox";
  const ground = new Batch(),
    architecture = new Batch();
  for (const s of cell.districts) fillGround(ground, s, white);
  for (const s of cell.ground) fillGround(ground, s, white);
  if (cell.relief) {
    ground.surface = 3;
    hill(ground, cell, white ? 0xabc3b1 : 0x688954);
  }
  for (const site of landmarks)
    if (slot(site.x, site.z) === cell.id) forecourt(ground, site, white, mode.scale === "walk");
  streets(ground, architecture, cell, mode.scale);
  for (const building of cell.buildings) {
    if (hiddenBuilding(building, landmarks)) continue;
    if (!landmarks.some((site) => site.facade?.(architecture, building, white)))
      footprint(architecture, cell, building, white);
  }
  const earth = ground.finish("水岸和街道", mode.plain);
  for (const site of landmarks) site.excavate?.(earth.geometry, origin(cell.id), size);
  earth.castShadow = false;
  group.add(earth);
  if (architecture.count) group.add(architecture.finish("楼宇与桥梁", mode.material));
  return group;
}
export function drawLandmark(l: Landmark, mode: Mode, detail = mode.scale === "walk") {
  const batch = new Batch();
  l.draw(batch, detail);
  const geometry = batch.finish(l.name, mode.material);
  if (
    detail &&
    l.lettering &&
    l.signs?.length &&
    typeof document !== "undefined" &&
    mode.scale !== "whitebox"
  )
    geometry.add(l.lettering(l.signs));
  if (mode.scale === "whitebox") {
    const color = new T.Color(0xf3f2ed),
      attribute = geometry.geometry.getAttribute("color");
    for (let i = 0; i < attribute.count; i++) attribute.setXYZ(i, color.r, color.g, color.b);
  }
  return geometry;
}
export function dispose(root: T.Object3D) {
  root.removeFromParent();
  root.traverse((node) => {
    if (node instanceof T.InstancedMesh) node.dispose();
    else if (node instanceof T.Mesh) node.geometry.dispose();
  });
}
