import { sample, transform, type Vec, type Pose } from "../geography";
import { Batch, tone, frame } from "../mesh";
import { insideCourt } from "./courts";
import { hiddenBuilding, type Surface } from "./surface";
import { contains, near } from "./survey";

// Sub-metre planting follows the same collision query as the person. Place
// tufts on a world grid so revisiting a district restores every group.
export function turf(b: Batch, p: Pose, surface: Surface) {
  const reach = 43;
  const zones = [...surface.cells.values()].flatMap((c) =>
    c.ground.filter((s) => near(s, p.x, p.z, reach)),
  );
  const baseX = Math.floor(p.x / 2),
    baseZ = Math.floor(p.z / 2);
  for (let i = baseX - 21; i <= baseX + 21; i++)
    for (let j = baseZ - 21; j <= baseZ + 21; j++) {
      const id = (Math.imul(i, 36497) + Math.imul(j, 65147)) >>> 0;
      const x = 2 * i + 2 * sample(id),
        z = 2 * j + 2 * sample(id + 9);
      const dist = Math.hypot(x - p.x, z - p.z);
      if (dist > reach || sample(id + 32) < 0.19) continue;
      const hit = surface.sample(x, z);
      if (!hit.clear || hit.height !== surface.ground(x, z) || !surface.district(x, z)) continue;
      if (
        surface.landmarks.some(
          (s) => Math.hypot(x - s.x, z - s.z) < s.radius || insideCourt(s, x, z),
        )
      )
        continue;
      if (zones.some((s) => s.kind > 4 && s.kind < 9 && contains(s, x, z))) continue;
      const seedTint = sample(id + 939);
      const green = tone(seedTint > 0.65 ? 0x9f9e58 : 0x73934c, 0.84 + sample(id + 72) * 0.35);
      const length = 0.087 + 0.18 * sample(id + 84);
      const shade = tone(green, 0.48);
      const count = dist < 17 ? 12 : 5;
      for (let n = 0; n < count; n++) {
        const q = id + 132 * n;
        const yaw = sample(q + 1) * 6.28;
        const [u, v] = transform(x, z, yaw, 0.07 + 0.32 * sample(q), 0.09 * sample(q + 3));
        const y = surface.ground(u, v) - 0.036;
        const h = length * (0.66 + sample(q + 4) * 0.68);
        const normal = (f: number, w: number): Vec => {
          const [a, c] = transform(u, v, yaw, h * f * f * 0.53, w);
          return [a, y + h * f, c];
        };
        const width = dist < 15 ? 0.022 : 0.041;
        b.quad(
          normal(0, -width),
          normal(0, width),
          normal(0.64, width * 0.71),
          normal(0.64, -width * 0.71),
          green,
          shade,
        );
        b.tri(
          normal(0.64, -width * 0.71),
          normal(0.64, width * 0.71),
          normal(1, 0),
          tone(green, 1.22),
        );
      }
    }
}
export function colonnade(b: Batch, surface: Surface, p: Pose) {
  // Modest pavement furniture and eave returns are confined to existing
  // facade edges near the observer. Leave the street clear for crossing.
  for (const cell of surface.cells.values())
    for (const h of cell.buildings) {
      if (!near(h, p.x, p.z, 127) || h.w < 2 || h.d < 2 || h.height < 3.5 || h.kind === 33)
        continue;
      const old = h.kind === 30 || h.kind === 34;
      if (hiddenBuilding(h, surface.landmarks)) continue;
      if (surface.landmarks.some((l) => l.detailFacade?.(b, h, p.x, p.z))) continue;
      for (const [i, [x, z]] of h.path.entries()) {
        const [u, v] = h.path[(i + 1) % h.path.length]!;
        const w = Math.hypot(u - x, v - z),
          cx = (u + x) * 0.5,
          cz = (z + v) * 0.5;
        if (w < 4.1 || w > 115 || Math.hypot(cx - p.x, cz - p.z) > 127) continue;
        const a = Math.atan2(v - z, u - x);
        const side = transform(cx, cz, a, 0, 0.47);
        const sign = contains(h, ...side) ? -1 : 1;
        const y = surface.ground(cx, cz);
        if (y > 1) continue;
        const { box } = frame(b, cx, cz, a);
        b.surface = 0;
        const roof = old ? 0x4f504d : h.kind === 32 ? 0x85a1a5 : 0xb7ad9d;
        box(0, y + 0.245, 0, w, 0.49, 0.196, old ? 0x817e77 : 0x968d80);
        const eave = y + h.height;
        box(0, eave - 0.05, sign * 0.122, w + 0.14, 0.205, old ? 0.72 : 0.32, roof);
        if (old) {
          box(0, eave - 0.245, sign * 0.067, w, 0.12, 0.292, 0x544333);
          for (let j = 0.45; j < w; j += 2.37)
            box(j - w / 2, eave - 0.39, sign * 0.157, 0.098, 0.224, 0.415, 0x653f2b);
        } else if (h.height > 15) {
          for (let j = 4; j < w - 2; j += 8.4)
            box(j - w / 2, eave / 2, sign * 0.094, 0.316, eave, 0.194, 0xd4c7b2);
        }
        if (w < 6 || i % 3 === 1) continue;
        const door = old ? 1.96 : 2.85,
          high = old ? 2.52 : 2.93;
        box(0, y + high / 2, sign * 0.069, door, high, 0.143, old ? 0x4b3427 : 0x334b54);
        for (const edge of [-1, 0, 1])
          box(
            (door / 2) * edge,
            y + high / 2,
            sign * 0.145,
            0.092,
            high,
            0.091,
            old ? 0x74472b : 0x9d9d95,
          );
        box(0, y + high + 0.055, sign * 0.274, door + 0.48, 0.12, 0.72, roof);
        if (old)
          for (const dx of [-0.45, 0.45]) {
            box(dx, y + 1.8, sign * 0.144, 0.74, 0.883, 0.044, 0x8b8972);
            for (let j = -2; j <= 2; j++)
              box(dx + 0.127 * j, y + 1.8, sign * 0.171, 0.025, 0.91, 0.035, 0x54392b);
          }
      }
    }
}
