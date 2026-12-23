import { frame, tone, type Batch } from "../mesh";
import { contains, type Building } from "../region/survey";
import { transform, type Point } from "../geography";

// Work on the original perimeter, including setbacks and courtyard holes.
// The exposed side of each segment is +v irrespective of its source winding.
export function faces(
  h: Building,
  f: (x: number, z: number, length: number, angle: number) => void,
) {
  for (const path of [h.path, ...h.holes]) {
    for (let i = 0; i < path.length; i++) {
      const [a, c] = path[i]!,
        [u, v] = path[(i + 1) % path.length]!;
      const length = Math.hypot(a - u, c - v);
      if (length < 0.045) continue;
      const x = (a + u) / 2,
        z = (c + v) / 2;
      let angle = Math.atan2(v - c, u - a);
      if (contains(h, ...transform(x, z, angle, 0, 0.063))) angle += Math.PI;
      f(x, z, length, angle);
    }
  }
}
export function shell(
  b: Batch,
  h: Building,
  height: number,
  base: number,
  roof: number,
  finish: number,
  white: boolean,
  trim: (wall: ReturnType<typeof frame>, length: number, angle: number) => void,
) {
  b.surface = 0;
  b.patch(h.path, h.holes, height, white ? 0xe3e3da : roof);
  // Only outward faces and the exposed rim of the coping survive the
  // street LOD. All recesses use the same orientation as the collision ring.
  const shade = white ? 0xd6d6cc : tone(base, 0.71);
  const color = white ? 0xf9f8f1 : base;
  faces(h, (x, z, len, angle) => {
    const wall = frame(b, x, z, angle);
    const { at } = wall,
      w = len / 2;
    b.surface = white ? 0 : finish;
    b.quad(at(-w, -0.16, 0), at(w, -0.16, 0), at(w, height, 0), at(-w, height, 0), color, shade);
    b.surface = 0;
    if (len < 4.3) return;
    if (!white) trim(wall, len, angle);
    b.surface = 0;
    b.quad(
      at(-w, height, 0),
      at(w, height, 0),
      at(w, height + 0.51, 0),
      at(-w, height + 0.51, 0),
      color,
    );
    b.quad(
      at(-w, height + 0.51, 0),
      at(w, height + 0.51, 0),
      at(w, height + 0.51, -0.3),
      at(-w, height + 0.51, -0.3),
      color,
    );
  });
  const x = h.x,
    z = h.z;
  if (!contains(h, x, z) || h.d < 4 || h.w < 6) return;
  let angle = 0,
    most = 0;
  faces(h, (a, c, w, rot) => {
    if (w <= most || Math.hypot(a - x, c - z) > 16) return;
    most = w;
    angle = rot;
  });
  const corners: Point[] = [
    [-3.6, -1.91],
    [3.6, -1.91],
    [-3.6, 1.91],
    [3.6, 1.91],
  ];
  if (!corners.every((q) => contains(h, ...transform(x, z, angle, ...q)))) return;
  const { box } = frame(b, x, z, angle);
  box(0, height + 1.12, 0, 6.9, 2.24, 3.59, white ? 0xf3f3ed : base);
}
