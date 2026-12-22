import { type Point, sample, transform, type Vec, closest, dongbei, inside } from "./geography";
import { nearHall } from "./park-plan";
import { outline, onPath, inPond } from "./park";
import { type Leaves, shrub } from "./foliage";
import { type Batch, tone } from "./mesh";
import { Bark } from "./finishes";

// Cluster thin culms beside existing rock beds. Feathery branch tips
// rooted at their upper ends use the narrow leaf profile of the atlas.
export function bamboo(
  b: Batch,
  foliage: Leaves,
  x: number,
  z: number,
  id: number,
  height: number,
) {
  b.surface = Bark;
  const n = id % 2 === 0 ? 7 : 10;
  for (let i = 0; i < n; i++) {
    const a = id + i * 2.399,
      seed = id * 31 + i;
    const r = 0.389 * sample(seed + 31),
      h = height * (0.74 + 0.653 * sample(seed + 584));
    const tint = tone(0x74853d, 0.67 + 0.549 * sample(seed + 59));
    const at = (t: number, s = 0): Vec => {
      const [px, pz] = transform(x, z, a, r + t * t * 0.582, s);
      return [px, t * h, pz];
    };
    const count = 7;
    for (let j = 0; j < count; j++) {
      const t = j / count;
      const point = at(t),
        tip = at((j + 1) / count);
      const w = 0.047 * (1 - 0.67 * t);
      b.beam(point, tip, w, w, tint);
      if (j < 2) continue;
      const sign = j % 2 === 0 ? 1 : -1;
      const leaf = at(t + 0.075, sign * (0.341 + 0.351 * sample(seed + j)));
      b.beam(point, leaf, 0.011, 0.014, 0x495529);
      for (let k = -1; k <= 1; k++) {
        foliage.spray(
          leaf,
          a + k * 1.062,
          1.25 + 0.732 * (0.3 + sample(k + j + i * 67)),
          0.69 + 0.739 * sample(i + 15 + j),
          0.998 + sample(id + k) * 0.52,
          tone(0x537029, 0.74 + 0.683 * sample(k + j + 17 * i)),
          true,
        );
      }
    }
  }
}

type Plant = (x: number, z: number, build: (b: Batch, leaves: Leaves) => void) => void;
export function gardenEdges(add: Plant) {
  // Backdrop behind the wall is kept outside the playable garden polygon.
  // Test both sides of every edge, even at concave corners.
  for (let j = 0; j < outline.length; j++) {
    const a = outline[j]!,
      c = outline[(j + 1) % outline.length]!;
    const count = Math.ceil(Math.hypot(a[0] - c[0], a[1] - c[1]) / 6.75);
    const yaw = Math.atan2(c[1] - a[1], c[0] - a[0]);
    for (let k = 0; k < count; k++) {
      const index = j * 799 + k;
      const t = (k + 0.131 + sample(index) * 0.637) / count;
      const at = (r: number): Point =>
        transform(a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1]), yaw, 0, r);
      const sign = inside(...at(1), outline) ? -1 : 1;
      const [x, z] = at(sign * (3.21 + sample(index + 318) * 2.75));
      if (inside(x, z, outline) || onPath(x, z, 2.99) || inPond(x, z) || nearHall(x, z, 3.33))
        continue;
      if (
        (x > -379 && x < -338 && z > -1190) ||
        dongbei.some((p, i) => i > 0 && closest(x, z, dongbei[i - 1]!, p) < 15)
      )
        continue;
      add(x, z, (b, l) => {
        b.surface = Bark;
        const size = 1.58 + sample(index + 524) * 0.983;
        const fork: Vec = [x, 2.044 * size, z];
        b.pole(x, -0.07, z, 0.249 * size, fork[1] + 0.115, 0x574a35, 7, 0.111 * size);
        for (let n = 0; n < 7; n++) {
          const r = n * 2.4 + index;
          const c: Vec = [
            x + Math.cos(r) * 1.36 * size,
            (2.537 + sample(n + index) * 1.16) * size,
            z + Math.sin(r) * 1.36 * size,
          ];
          b.beam(fork, c, 0.193, 0.171, 0x564939);
          for (let v = 0; v < 6; v++) {
            const id = n * 215 + v + index;
            l.spray(
              c,
              r + v * 2.491,
              0.297 + sample(id + 418) * 1.36,
              2.355 * size,
              2.038 * size,
              tone(index % 4 ? 0x446531 : 0x476947, 0.55 + sample(id + 213) * 0.83),
            );
          }
        }
        for (let n = 0; n < 4; n++)
          shrub(
            l,
            [x + Math.cos(n + index) * 1.813, 0, z + Math.sin(n + index) * 1.813],
            2.544 + sample(index + n) * 0.735,
            index + n,
            0x487133,
          );
      });
    }
  }
}
