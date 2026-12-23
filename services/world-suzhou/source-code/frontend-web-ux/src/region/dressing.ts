import { turf, colonnade } from "./verge";
import { insideCourt } from "./courts";
import * as T from "three";
import { stops } from "./stops";
import { sample, type Pose } from "../geography";
import { Batch } from "../mesh";
import { contains, near, origin, type Cell, type Shape } from "./survey";
import { hiddenBuilding, links, type Surface } from "./surface";

import { grove } from "./planting";
function lamp(b: Batch, x: number, y: number, z: number, dx: number, dz: number) {
  const tint = 0x404d4b;
  b.pole(x, y, z, 0.115, 6.4, tint, 6, 0.072);
  b.pole(x, y, z, 0.18, 0.73, tint, 8);
  b.beam([x, y + 6.37, z], [x + dx, y + 6.68, z + dz], 0.09, 0.09, tint);
  b.box(x + dx, y + 6.63, z + dz, 0.7, 0.148, 0.28, 0xdbd6bd, Math.atan2(dz, dx));
}

export function dressing(surface: Surface, p: Pose, material: T.Material, coarse = false) {
  const plants: Parameters<typeof grove>[1] = [],
    street = new Batch();
  const occupied = new Set<number>();
  function plant(x: number, y: number, z: number, seed: number, d: number) {
    // Reject branches skimming a solid or growing through an elevated deck.
    const k = Math.floor(x / 5) + Math.floor(z / 5) * 65536;
    if (occupied.has(k)) return;
    let wet = false;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const check = surface.sample(x + Math.cos(a) * 4.5, z + Math.sin(a) * 4.5);
      if (check.landmark || check.building || check.height > y + 2.2) return;
      if (check.wet) wet = true;
    }
    occupied.add(k);
    plants.push({ x, y, z, seed, d, wet });
  }
  const area = coarse ? 530 : 286;
  // Authored planting belongs to the same visibility switch, foliage atlas
  // and distance bands as the natural vegetation. Its beds have collision.
  for (const site of surface.landmarks) {
    for (const [x, z] of site.trees ?? []) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > area + 64) continue;
      plants.push({ x, z, d, y: 0.392, seed: Math.round(x * 179 + z * 101), wet: false });
    }
  }
  const views = stops.filter((s) => Math.hypot(s.x - p.x, s.z - p.z) < area + 200);
  const safe = (x: number, z: number) => {
    if (
      surface.landmarks.some(
        (l) =>
          (l.keepClear?.(x, z) ?? Math.hypot(l.x - x, l.z - z) < l.radius * 1.08) ||
          insideCourt(l, x, z),
      )
    )
      return false;
    return !views.some((s) => {
      const u = x - s.x,
        v = z - s.z,
        c = Math.cos(s.yaw),
        t = Math.sin(s.yaw);
      const ahead = u * t - v * c,
        side = Math.abs(u * c + v * t);
      return (
        Math.hypot(u, v) < 6 ||
        (ahead >= 0 && ahead < 150 && side < Math.min(14, 4 + ahead * 0.104))
      );
    });
  };
  for (const cell of surface.cells.values()) {
    const [ox, oz] = origin(cell.id);
    const patches = cell.ground.filter(
      (s) => (s.kind === 2 || s.kind === 3 || s.kind === 9) && near(s, p.x, p.z, area),
    );
    const step = coarse ? 32 : 16;
    for (
      let i = Math.max(0, Math.floor((p.x - area - ox) / step));
      i < 2048 / step && i * step < p.x + area - ox;
      i++
    ) {
      for (
        let j = Math.max(0, Math.floor((p.z - area - oz) / step));
        j < 2048 / step && j * step < p.z + area - oz;
        j++
      ) {
        const seed = (cell.id * 16384 + i * 128 + j) >>> 0;
        const x = ox + step * (i + 0.1 + sample(seed) * 0.8),
          z = oz + step * (j + 0.1 + sample(seed + 21) * 0.8);
        const d = Math.hypot(p.x - x, p.z - z);
        if (d > area || !safe(x, z)) continue;
        const forest = patches.some((s) => contains(s, x, z));
        if (!forest && sample(seed + 43) > (surface.ground(x, z) > 9 ? 0.75 : 0.087)) continue;
        if (!surface.walkable(x, z) || surface.sample(x, z).height > surface.ground(x, z) + 0.01)
          continue;
        plant(x, surface.ground(x, z), z, seed, d);
      }
    }
    for (const way of cell.ways) {
      if (way.kind < 21 || way.kind > 24 || way.span || !near(way, p.x, p.z, area)) continue;
      for (const { a, b, length } of links(way)) {
        const u = (b[0] - a[0]) / length,
          v = (b[1] - a[1]) / length;
        if (
          Math.abs(p.x - (a[0] + b[0]) / 2) > area + length / 2 ||
          Math.abs(p.z - (a[1] + b[1]) / 2) > area + length / 2
        )
          continue;
        for (let i = 7; i < length - 3; i += coarse ? 27 : 13) {
          for (const s of [-1, 1]) {
            const x = a[0] + u * i - s * v * (way.width * 0.5 + 2),
              z = a[1] + v * i + s * u * (way.width * 0.5 + 2);
            const d = Math.hypot(x - p.x, z - p.z);
            if (
              d > area ||
              !safe(x, z) ||
              !surface.walkable(x, z) ||
              surface.sample(x, z).height > surface.ground(x, z) + 0.01
            )
              continue;
            const y = surface.ground(x, z),
              seed = Math.round(x * 563 + z * 173) >>> 0;
            if (!coarse && i % 39 === 7 && way.kind >= 22)
              lamp(street, x, y, z, s * v * 1.45, -s * u * 1.45);
            else plant(x, y, z, seed, d);
          }
        }
      }
    }
  }
  const root = new T.Group();
  if (!coarse) {
    const verge = new Batch();
    turf(verge, p, surface);
    colonnade(street, surface, p);
    if (verge.count) {
      const grass = verge.finish("草地", material);
      grass.castShadow = false;
      root.add(grass);
    }
  }
  grove(root, plants, coarse);
  if (street.count) root.add(street.finish("路灯", material));
  return root;
}

export function vicinity(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  x: number,
  z: number,
  surface: Surface,
) {
  function paint(poly: Shape) {
    ctx.beginPath();
    for (const path of [poly.path, ...poly.holes]) {
      ctx.moveTo(...path[0]!);
      for (const q of path) ctx.lineTo(...q);
      ctx.closePath();
    }
    ctx.fillStyle =
      poly.kind === 1
        ? "#498eab"
        : poly.kind >= 30
          ? "#c6b598"
          : poly.kind >= 5 && poly.kind <= 8
            ? "#829574"
            : "#689259";
    ctx.fill("evenodd");
  }
  for (const poly of cell.ground) if (near(poly, x, z, 180)) paint(poly);
  for (const b of cell.buildings)
    if (near(b, x, z, 180) && !hiddenBuilding(b, surface.landmarks)) paint(b);
  // Show the traversable openings on the radar at the same scale as the
  // rest of the city. The source shells sometimes cover a whole courtyard.
  const [ox, oz] = origin(cell.id);
  for (const place of surface.landmarks) {
    if (
      place.x < ox ||
      place.z < oz ||
      place.x >= ox + 2048 ||
      place.z >= oz + 2048 ||
      Math.abs(place.x - x) > place.radius + 180 ||
      Math.abs(place.z - z) > place.radius + 180
    )
      continue;
    ctx.fillStyle = "#c6b598";
    for (const ring of place.solid) {
      ctx.beginPath();
      ctx.moveTo(...ring[0]!);
      for (const point of ring) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const w of cell.ways) {
    if (!near(w, x, z, 180)) continue;
    ctx.beginPath();
    ctx.moveTo(...w.path[0]!);
    for (const q of w.path) ctx.lineTo(...q);
    ctx.lineWidth = Math.max(w.width, 2.6);
    ctx.strokeStyle = w.kind < 20 ? "#4896a4" : w.kind === 26 ? "#9c8c7d" : "#efe1bc";
    ctx.stroke();
  }
}
