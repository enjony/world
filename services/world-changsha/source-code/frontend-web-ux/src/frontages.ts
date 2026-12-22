import * as T from "three";
import { closest, nearLine, sample, survey, type Pose, type Point } from "./geography";
import { Batch, frame, tone } from "./mesh";
import { Glass, Lime, Rock, Wood } from "./finishes";
import type { Shade } from "./contact";
import { ringOf } from "./blocks";
import type { Block } from "./district-data";

// Put a door and cornice on the first row of ordinary buildings. The
// ornamental market shops have their own depth and keep their elevations.
type Face = { a: Point; b: Point; seed: number; h: number; tint: number };
const stone = 0xb2a899,
  base = 0x71695e,
  metal = 0x414847;
function build(batch: Batch, face: Face, range: number) {
  const { a, b, seed, h, tint } = face;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const x = (b[0] + a[0]) / 2,
    z = (b[1] + a[1]) / 2;
  const { box, at } = frame(batch, x, z, Math.atan2(a[1] - b[1], a[0] - b[0]));
  const eave = h < 14 ? 0x51473f : 0x827b72;
  const classic = h < 15 && sample(seed) > 0.37;
  const cream = tone(tint, 1.21);
  const frameTint = classic ? 0x593926 : metal;
  batch.surface = Rock;
  box(0, 0.324, 0.046, length, 0.632, 0.129, base);
  batch.surface = 0;
  box(0, h - 0.117, 0.076, length + 0.12, 0.238, 0.246, eave);
  box(0, h - 0.324, 0.059, length, 0.103, 0.187, cream);
  box(0, 3.23, 0.042, length, 0.217, 0.196, classic ? 0x8f7860 : stone);
  if (length < 2.64 || range > 143) return;
  const short = length < 5.2;
  const count = Math.max(1, Math.min(14, Math.floor(length / (short ? 3 : 4.2))));
  const size = length / count;
  const entrances = Math.max(1, Math.round(length / 18));
  // The façade is seated directly on the original ring. No displacement
  // of the lot or path centreline is needed for the foreground details.
  for (let i = 0; i < count; i++) {
    const u = size * (i + 0.5) - length * 0.5;
    const width = size - 0.28;
    const door = i === Math.floor(count / 2) || i % Math.ceil(count / entrances) === 0;
    const pane = Math.min(door ? 2.31 : 3.28, width - 0.32);
    batch.surface = Lime;
    box(u, 1.797, 0.045, size + 0.005, 2.729, 0.108, classic ? 0xb8987f : tint);
    batch.surface = Glass;
    const y0 = door ? 0.061 : 0.794,
      y1 = 2.826;
    const glass = tone(classic ? 0x453931 : 0x465457, 0.65 + sample(seed + i * 3) * 0.59);
    box(u, (y1 + y0) / 2, 0.114, pane, y1 - y0, 0.044, glass);
    batch.surface = 0;
    box(u, y1 + 0.029, 0.141, pane + 0.174, 0.156, 0.135, frameTint);
    for (const k of [-1, 1])
      box(u + k * pane * 0.5, (y1 + y0) / 2, 0.141, 0.099, y1 - y0 + 0.035, 0.117, frameTint);
    if (door) {
      box(u, 0.101, 0.163, pane + 0.251, 0.142, 0.296, base);
      box(u, 2.972, 0.371, width, 0.108, 0.81, classic ? 0x714933 : 0x405153);
      box(u, 2.902, 0.734, width + 0.02, 0.129, 0.101, classic ? 0x573022 : 0x6b8785);
      if (range < 84) {
        box(u, 1.44, 0.155, 0.091, 2.716, 0.065, frameTint);
        for (const k of [-1, 1]) box(u + k * 0.152, 1.202, 0.224, 0.039, 0.456, 0.07, 0xb28d56);
        box(u, 2.34, 0.151, pane, 0.073, 0.078, frameTint);
      }
    } else {
      box(u, 0.744, 0.137, pane + 0.245, 0.117, 0.225, stone);
      box(u, 1.81, 0.15, 0.071, 2.041, 0.038, frameTint);
      if (range < 75) {
        box(u, 2.296, 0.163, pane, 0.068, 0.064, frameTint);
        for (const k of [-1, 1])
          box(u + k * pane * 0.26, 1.818, 0.156, 0.046, 2.056, 0.075, frameTint);
      }
    }
    if (range < 84) {
      batch.surface = 0;
      box(u - width * 0.5 - 0.09, 1.894, 0.125, 0.193, 2.532, 0.124, cream);
      if (h <= 13.6 && classic) {
        batch.surface = Wood;
        for (let j = 0; j < Math.floor(width / 0.35); j++) {
          const x0 = u - width / 2 + 0.13 + j * 0.35;
          batch.beam(at(x0, 3.466, 0.07), at(x0, 3.22, 0.604), 0.163, 0.091, 0x504c48);
        }
      }
    }
  }
  batch.surface = 0;
  if (range < 111) {
    for (const s of [-1, 1])
      box(
        (length * 0.5 - 0.137) * s,
        Math.min(17.4, h) * 0.5,
        0.042,
        0.192,
        Math.min(17.4, h),
        0.136,
        cream,
      );
    for (let y = 6.47; y < h - 0.65 && y < 25; y += 3.25) {
      box(0, y, 0.016, length, 0.143, 0.221, tone(tint, 1.08));
      if (sample(seed) > 0.61) box(0, y - 0.16, 0.043, length, 0.064, 0.097, tone(tint, 0.62));
    }
  }
}
export function frontages(material: T.Material) {
  const walls: Face[] = [];
  const root = new T.Group();
  let revision = 0,
    lastRevision = -1,
    previous = "",
    current: T.Mesh | undefined,
    shadeLines: Face[] = [];
  function include(row: Block, tint: number) {
    const [id, h, , list] = row;
    if (h < 4) return;
    const ring = ringOf(list);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!,
        b = ring[(i + 1) % ring.length]!;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.96) continue;
      // Avoid second skins across a measured retail frontage.
      const x = (a[0] + b[0]) / 2,
        z = (a[1] + b[1]) / 2;
      if (nearLine(x, z, survey.pozi, 11.8)) continue;
      walls.push({ a, b, seed: id * 23 + i, h, tint });
    }
    revision++;
  }
  function focus(p: Pose) {
    const key = [Math.round(p.x / 49), Math.round(p.z / 49)].join("/");
    if (previous === key && lastRevision === revision) return false;
    previous = key;
    lastRevision = revision;
    const chosen = walls
      .flatMap((face) => {
        const { a, b } = face;
        if (Math.abs(a[0] - p.x) > 224 || Math.abs(a[1] - p.z) > 224) return [];
        const d = closest(p.x, p.z, a, b);
        if (d > 151) return [];
        const toward = (b[1] - a[1]) * (p.x - a[0]) - (b[0] - a[0]) * (p.z - a[1]);
        return toward > -6 ? [{ face, d }] : [];
      })
      .sort((a, b) => a.d - b.d);
    const batch = new Batch();
    shadeLines = [];
    for (const { face, d } of chosen) {
      if (batch.count > 48600) break;
      if (d < 85) shadeLines.push(face);
      build(batch, face, d);
    }
    if (current) {
      root.remove(current);
      current.geometry.dispose();
      current = undefined;
    }
    if (batch.count) {
      current = batch.finish("沿街立面", material);
      root.add(current);
    }
    return true;
  }
  function shade(s: Shade) {
    for (const { a, b } of shadeLines) {
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
      s.spot(
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        len * 0.832,
        0.692,
        1.62,
        Math.atan2(a[1] - b[1], a[0] - b[0]),
      );
    }
  }
  return { root, include, focus, shade };
}
