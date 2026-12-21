import type { Campus } from "./campus";
import { type Pair, furong, map } from "./geography";
import { Paving } from "./postcard-paving";
import { road } from "./relief";

// Local metres in the Song'en frame used by postcard-terrace and postcard-lake.
// The slab follows the ground grid instead of borrowing the tower's elevation.
const axis = 1.16;
const co = Math.cos(axis),
  si = Math.sin(axis);
function local([x, z]: Pair): Pair {
  return [(x + 757) * co - (z + 337) * si, (x + 757) * si + (z + 337) * co];
}
const stone = ["#d8d5cb", "#d4d3c9", "#dedbd1", "#d0cec3", "#dad7ce"];
const edge = "#a8a79b";
const border = "#b7aa9c";
const tint = (i: number) => stone[(i * 13 + 7) % stone.length]!;

// Small, shared-section strips turn with the path. At each corner the two
// offset edges meet on the angle bisector, leaving no wedges of grass.
function walk(p: Paving, points: Pair[], width: number, high: boolean, lift = 0.025) {
  const normals = points.slice(1).map(([x, z], i): Pair => {
    const [a, b] = points[i]!;
    const length = Math.hypot(x - a, z - b);
    return [-(z - b) / length, (x - a) / length];
  });
  const joins = points.map((_, i): Pair => {
    const [a, b] = normals[Math.max(0, i - 1)]!;
    const [u, v] = normals[Math.min(i, normals.length - 1)]!;
    const scale = 1 / Math.max(0.85, 1 + a * u + b * v);
    return [(a + u) * scale, (b + v) * scale];
  });
  const half = width / 2;
  const offsets = high ? [-half, -half + 0.19, 0, half - 0.19, half] : [-half, half];
  for (let j = 1; j < points.length; j++) {
    const [x, z] = points[j - 1]!,
      [u, v] = points[j]!;
    const [a, b] = joins[j - 1]!,
      [c, d] = joins[j]!;
    const n = Math.ceil(Math.hypot(u - x, v - z) / (high ? 1.4 : 2));
    const at = (t: number, s: number, y: number): [number, number, number] => [
      x + (u - x) * t + s * (a + (c - a) * t),
      y,
      z + (v - z) * t + s * (b + (d - b) * t),
    ];
    for (let i = 0; i < n; i++) {
      for (let k = 1; k < offsets.length; k++) {
        const side = high && (k === 1 || k === offsets.length - 1);
        const h = lift + (side ? 0.009 : 0);
        const left = offsets[k - 1]! + (high && k > 1 ? 0.011 : 0);
        const right = offsets[k]! - (high && k < offsets.length - 1 ? 0.011 : 0);
        const start = i / n,
          end = (i + 1 - (high ? 0.014 : 0)) / n;
        const color = side ? (i % 3 ? edge : border) : tint(i + j * 3 + k);
        p.quad(at(start, left, h), at(start, right, h), at(end, right, h), at(end, left, h), color);
      }
    }
  }
}

function court(p: Paving, high: boolean) {
  // The public drive is centred at local z=44. The four existing lamps
  // and the twin central inlays sit on this court between z=50 and z=69.
  const cols = high ? 55 : 33,
    rows = high ? 12 : 10;
  const min = -58.95,
    max = 33.36,
    start = 49.74,
    end = 69.32;
  const width = (max - min) / cols,
    depth = (end - start) / rows;
  for (let i = 0; i < cols; i++) {
    const x = min + i * width;
    for (let j = 0; j < rows; j++) {
      const z = start + j * depth;
      const side = i === 0 || i === cols - 1 || j === 0 || j === rows - 1;
      const color = side ? "#c5bfb0" : tint(i * 3 + j * 2 + Math.floor(i / 4));
      const seam = high ? 0.026 : 0;
      p.slab(x, x + width - seam, z, z + depth - seam, 0.024, color);
      if (high) {
        // The mortar sits in the two joints only, so no green lawn can show
        // through the stone and there is no second plane under the court.
        p.slab(x + width - seam, x + width, z, z + depth, 0.021, "#979890");
        p.slab(x, x + width - seam, z + depth - seam, z + depth, 0.021, "#979890");
      }
    }
  }
  // The six existing terrace trees sit in shallow square tree pits.
  for (const x of [-47, -39, -33, -27, -15, 11.6]) {
    const z = 69 - Math.abs(x + 25) * 0.16;
    p.slab(x - 1.24, x + 1.24, z - 1.1, z + 1.1, 0.048, "#999789");
    p.slab(x - 1.08, x + 1.08, z - 0.94, z + 0.94, 0.063, "#667e3c");
    if (high) p.ring(x, z, 0.26, 0.68, 0.079, "#655842");
  }
  for (const u of [-25.9, -15.1]) {
    for (let i = 0; i < 10; i++)
      p.slab(u - 0.1, u + 0.1, 49.8 + 1.95 * i, 51.74 + 1.95 * i, 0.036, border);
  }
}

// Continue the actual shore steps landward, with a broad stone spine
// between two planted crescents. Do not pave over the flag or the lake.
function foreland(p: Paving, high: boolean) {
  const bank = furong
    .map(local)
    .filter(([x, z]) => x >= -60 && x <= 8 && z > 71 && z < 83)
    .sort((a, b) => a[0] - b[0]);
  const lip = 69.32;
  for (let i = 1; i < bank.length; i++) {
    const [x, z] = bank[i - 1]!,
      [u, v] = bank[i]!;
    const n = Math.ceil((u - x) / (high ? 1.18 : 1.9));
    for (let j = 0; j < n; j++) {
      const l = x + ((u - x) * j) / n,
        r = x + ((u - x) * (j + 1)) / n;
      const near = z + ((v - z) * j) / n - 3.09,
        far = z + ((v - z) * (j + 1)) / n - 3.09;
      const upper = Math.max(lip + 0.02, near),
        end = Math.max(lip + 0.02, far);
      const center = Math.abs((l + r) / 2 + 20.5);
      // Align the garden borders across strips, including at the narrow tips.
      const sections = (h: number) => {
        const margin = Math.min((h - lip) * 0.23, 1.16);
        const a = lip + margin,
          b = h - margin;
        return [lip, a, a + (b - a) * 0.12, a + (b - a) * 0.5, b - (b - a) * 0.12, b, h];
      };
      const left = sections(upper),
        right = sections(end);
      for (let k = 0; k < 6; k++) {
        const grass = center > 5.1 && center < 29 && k > 0 && k < 5;
        const h = grass ? 0.057 : 0.027;
        const color = grass
          ? k === 1 || k === 4
            ? "#5f7e38"
            : k === 2
              ? "#779547"
              : "#819e4f"
          : k === 5
            ? "#c4bba7"
            : tint(i * 3 + j + k);
        p.quad(
          [l, h, left[k]!],
          [l, h, left[k + 1]!],
          [r, h, right[k + 1]!],
          [r, h, right[k]!],
          color,
        );
      }
    }
  }
}

export function furongWalks(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis: before, base } = c;
  c.place(-757, -337, axis);
  c.base = undefined;
  const p = new Paving();
  court(p, c.high);
  foreland(p, c.high);
  const south = road(300460812).map(local);
  // The palm-lined 122–181 m section is already tiled by postcard-terrace.
  walk(p, [[-107.7, 50.3], south[1]!, south[2]!, south[3]!], 3.96, c.high);
  walk(p, [[-87.41, 180.63], south[5]!, south[6]!], 3.96, c.high);
  walk(p, [...road(300460809).slice(0, 2).map(local), [-58.78, 67.6]], 3.52, c.high, 0.043);
  // Keep the walking edge on land at the two narrow bends. The east
  // lookout, chain posts and raised circular mosaic remain untouched.
  const north = road(300460808).map(local);
  walk(
    p,
    [
      [26.92, 69.32],
      [28.31, 85.16],
      [32.45, 119.41],
      [32.23, 135.84],
      [38.32, 174.18],
      north[6]!,
      north[7]!,
    ],
    3.42,
    c.high,
  );
  walk(p, [south[6]!, [-75.6, 241.96], [-56.3, 242.47], [-40.02, 242.18]], 3.62, c.high, 0.043);
  walk(p, [[-16.69, 240.51], [2, 239.61], north[7]!], 3.45, c.high, 0.044);
  // Smaller paths on the wooded point, tied to the existing two-part loop.
  // OSM 301006864 has two disjoint entries in the saved layout.
  for (const [id, , , points] of map.roads)
    if (id === 301006863 || id === 301006864)
      walk(p, points.map(local), 2.24, c.high, id === 301006863 ? 0.021 : 0.033);
  p.finish(c);
  c.place(ox, oz, before);
  c.base = base;
}
