import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";
import { drape } from "./terrain";

// XA13. East stand and oval terraces traced against the z19 track centre.
// Keep the west approach open and move goals with the pitch.
export function stadium(model: T.Group) {
  const x = 662,
    z = -290;
  for (const mesh of [...model.children] as T.Mesh[]) {
    // The original avenue runs through the relocated east portals. Leave a
    // forecourt between the flanking rows without moving the road itself.
    if (/^XA05_East_roads00[3-7]$/.test(mesh.name)) {
      const g = mesh.geometry;
      const p = g.attributes.position;
      const kept: number[] = [];
      const count = g.index?.count ?? p.count;
      for (let i = 0; i < count; i += 3) {
        const face = [i, i + 1, i + 2].map((j) => g.index?.getX(j) ?? j);
        // Trunks are spaced 12 m apart. Snap foliage to its trunk before filtering.
        const trunk = -286.5 + 12 * Math.round((p.getZ(face[0]) + 286.5) / 12);
        if (p.getX(face[0]) > 720 && Math.abs(trunk - z) < 40) continue;
        // The western avenue uses 13 m spacing. Keep the crossing clear.
        const westRow = Math.round((p.getZ(face[0]) + 286.5) / 13);
        if (Math.abs(p.getX(face[0]) - 427.5) < 7 && (westRow === -1 || westRow === 0)) continue;
        kept.push(...face);
      }
      // grove() samples raw vertices, including any unused by the index.
      g.setIndex(kept);
      mesh.geometry = g.toNonIndexed();
      g.dispose();
      continue;
    }
    if (!mesh.name.startsWith("XA13_Stadium")) continue;
    const part = Number(mesh.name.slice("XA13_Stadium".length));
    // The map shows red runoffs behind both goals, not an oval lawn.
    if ([1, 4, 6].includes(part) || part >= 7) {
      model.remove(mesh);
      continue;
    }
    mesh.geometry.translate(40.5, 0, 5);
  }
  // Follow the western slope, then narrow to the 16 m gap between terraces.
  const paths: T.BufferGeometry[] = [];
  function pave(left: number, right: number, north: number, south: number) {
    const g = new T.BoxGeometry(
      right - left,
      0.45,
      south - north,
      Math.ceil(right - left),
      1,
      Math.ceil(south - north),
    );
    g.translate((left + right) / 2, 0.125, (north + south) / 2);
    paths.push(drape(g));
  }
  pave(414.5, 565, -298, -278);
  pave(565, 608, -297, -283);
  pave(565, 576, -403, -297);
  pave(565, 576, -283, -165);
  for (const center of [479, 496.5, 514, 531.5, 549]) {
    pave(center - 2, center + 2, -278, -264);
    pave(center - 2, center + 2, -301.5, -298);
  }
  const paving = new T.Mesh(
    mergeGeometries(paths),
    new T.MeshStandardMaterial({ color: 0xeee5ce }),
  );
  paving.material.name = "d9d1bc";
  paving.name = "XA13_WestWalk";
  paving.receiveShadow = true;
  model.add(paving);
  const base = elevation(x, z);
  const sections = new Map<string, T.BufferGeometry[]>();
  function add(color: string, g: T.BufferGeometry) {
    if (!sections.has(color)) sections.set(color, []);
    sections.get(color)!.push(g.translate(x, base, z));
  }
  function block(
    c: string,
    u: number,
    v: number,
    w: number,
    d: number,
    y: number,
    h: number,
    angle = 0,
  ) {
    add(c, new T.BoxGeometry(w, h, d).rotateY(angle).translate(u, y + h / 2, v));
  }
  const stone = "e8e4d9",
    brick = "a65340";
  // Approximate 68 x 108 m footprint from the four z19 touchline corners.
  for (let i = 0; i < 24; i++)
    block(i % 2 ? "82b953" : "64a342", 0, (i - 11.5) * 4.5, 68, 4.5, 0.41, 0.2);
  // IFAB Law 1 details within the existing 68 x 108 m outline.
  const paint = "ffffeb",
    frame = "ffffff",
    turf = 0.61;
  function stripe(u: number, v: number, w: number, d: number) {
    add(paint, new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(u, turf + 0.02, v));
  }
  function arc(u: number, v: number, r: number, start = 0, span = 2 * Math.PI) {
    add(
      paint,
      new T.RingGeometry(Math.max(0, r - 0.06), r + 0.06, Math.ceil(16 * span), 1, start, span)
        .rotateX(-Math.PI / 2)
        .translate(u, turf + 0.02, v),
    );
  }
  stripe(0, 0, 68, 0.12);
  arc(0, 0, 9.15);
  arc(0, 0, 0.06);
  for (const end of [-1, 1]) {
    stripe(end * 33.94, 0, 0.12, 108);
    stripe(0, end * 53.94, 68, 0.12);
    arc(0, end * 43, 0.06);
    const half = Math.acos(5.5 / 9.15);
    arc(0, end * 43, 9.15, (end * Math.PI) / 2 - half, 2 * half);
    for (const depth of [5.5, 16.5]) {
      const width = 7.32 + 2 * depth;
      stripe(0, end * (54 - depth), width, 0.12);
      for (const side of [-1, 1])
        stripe(side * (width / 2 - 0.06), end * (54 - depth / 2), 0.12, depth);
    }
    for (const side of [-1, 1]) {
      arc(side * 34, end * 54, 1, Math.atan2(end, -side) - Math.PI / 4, Math.PI / 2);
      block(frame, side * 3.72, end * 53.94, 0.12, 0.12, turf, 2.44);
    }
    block(frame, 0, end * 53.94, 7.56, 0.12, turf + 2.44, 0.12);
  }
  for (const side of [-1, 1]) block("b85642", side * 40, 0, 12, 141, 0.36, 0.1);
  for (let i = 0; i < 8; i++) {
    const radius = 54 + i * 0.9,
      top = 0.52 + i * 0.42;
    const color = i === 7 ? stone : i % 2 ? "367eba" : "498fce";
    block(color, radius, 0, 0.91, 84, 0, top);
    for (const side of [-1, 1]) {
      block(color, -radius, side * 25, 0.91, 34, 0, top);
      for (let j = 0; j < 72; j++) {
        const a = ((j + 0.5) * Math.PI) / 72;
        block(
          color,
          radius * Math.cos(a),
          side * (42 + radius * Math.sin(a)),
          0.91,
          (radius * Math.PI) / 72 + 0.02,
          0,
          top,
          -side * a,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 72; j++) {
      const a = ((j + 0.5) * Math.PI) / 72;
      block(brick, 61 * Math.cos(a), side * (42 + 61 * Math.sin(a)), 0.6, 2.69, 0, 3.4, -side * a);
      if (j % 6 === 0)
        block(
          stone,
          61.3 * Math.cos(a),
          side * (42 + 61.3 * Math.sin(a)),
          0.85,
          1,
          0,
          4,
          -side * a,
        );
    }
    block(brick, -61, side * 25, 0.6, 34, 0, 3.5);
  }
  block("d8d3c7", 70, 0, 19, 62, 0, 0.55);
  block(stone, 63, 0, 6, 64, 13.6, 0.4);
  for (const v of [-24, -8, 8, 24]) {
    block(brick, 63, v, 6, 16, 0, 13.6);
    block("514443", 66.1, v, 0.22, 6.4, 0.55, 6.5);
    block(stone, 66, v, 2, 16, 13.4, 0.7);
    for (const side of [-1, 1]) {
      block(stone, 66, v + side * 7.25, 2, 1.5, 0, 15);
      block(stone, 66.3, v + side * 3.4, 0.52, 0.42, 0.55, 6.5);
    }
    for (const [radius, color] of [
      [3.2, "514443"],
      [3.62, stone],
    ] as const) {
      const arch = new T.RingGeometry(radius === 3.2 ? 0 : 3.2, radius, 32, 1, 0, Math.PI);
      add(color, arch.rotateY(Math.PI / 2).translate(66.24, 7.05, v));
    }
    block("95b5bd", 61, v, 10, 13, 14, 0.3);
    for (let k = -3; k <= 3; k++) block(stone, 61, v + k * 2, 12, 0.72, 14.32, 0.7);
  }
  for (const [color, parts] of sections) {
    const m = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ color: "#" + color, roughness: 0.78 }),
    );
    m.name = "XA13_Terrace_" + color;
    m.receiveShadow = m.castShadow = true;
    model.add(m);
  }
  model.updateMatrixWorld(true);
}
