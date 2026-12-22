import * as T from "three";
import { plots, span } from "./plots";
export { plots } from "./plots";
import { bank, sample, transform, type Pose } from "./geography";
import { Batch, tone } from "./mesh";
import { courtyard } from "./courts";
import { Grass, Flags, Bark } from "./finishes";
import { Leaves } from "./foliage";

function district(i: number, light: T.Material, leaf: T.Material) {
  const root = new T.Group(),
    b = new Batch(),
    leaves = new Leaves();
  for (const h of plots(i)) {
    const { x, z, width, depth, angle, id } = h,
      dist = Math.abs(x - bank(z).center);
    const near = dist < 74;
    courtyard(b, h, near);
    b.surface = Flags;
    // A slightly varied yard elevation avoids coplanar neighbouring paving.
    b.box(
      x,
      -0.034 + 0.012 * sample(id + 6),
      z,
      width + 1.832,
      0.086,
      depth + 2.748,
      0xaaa38e,
      angle,
    );
    if (sample(id + 64) < 0.471) {
      const [a, c] = transform(x, z, angle, width * 0.38, depth / 2 + 1.959);
      canopy(b, leaves, a, c, id);
    }
  }
  b.surface = Grass;
  for (const side of [-1, 1])
    for (let k = 0; k < 8; k++) {
      const z = i * span + k * 8,
        q = z + 8;
      const start = bank(z),
        end = bank(q);
      const x = side < 0 ? start.west - 18.77 : start.road + 15.94;
      const u = side < 0 ? end.west - 18.77 : end.road + 15.94;
      b.quad(
        [x, 0.003, z],
        [u, 0.003, q],
        [u + side * 161, 0.003, q],
        [x + side * 161, 0.003, z],
        0x99946d,
      );
    }
  const shell = b.finish("巷里人家", light);
  shell.castShadow = false;
  root.add(shell);
  leaves.addTo(root, leaf);
  for (const child of root.children) child.castShadow = false;
  return root;
}

// Tiny crown clusters behind walls, so upper-level views have depth.
function canopy(b: Batch, leaves: Leaves, x: number, z: number, id: number) {
  const s = 0.86 + sample(id + 35) * 0.87;
  b.surface = Bark;
  b.pole(x, 0.01, z, 0.222 * s, s * 4.16, 0x584a3a, 5, 0.098);
  for (let j = 0; j < 17; j++) {
    const a = j * 2.4,
      green = [0x698245, 0x486332, 0x507337, 0x567048][Math.abs((id + j) % 4)]!;
    const y = (3.09 + 0.914 * sample(j + id)) * s;
    leaves.spray(
      [x, y, z],
      a,
      0.284 + sample(j + id + 7) * 1.013,
      3.488 * s,
      3.277 * s,
      tone(green, 0.679 + sample(j - id + 21) * 0.64),
    );
  }
}

export function skyline(material: T.Material, leaf: T.Material) {
  const root = new T.Group();
  const attached = new Map<number, T.Group>();
  let previous = Infinity;
  function focus(p: Pose) {
    const center = Math.floor(p.z / span);
    if (center === previous) return;
    previous = center;
    for (const [i, group] of attached) {
      if (Math.abs(i - center) <= 3) continue;
      group.traverse((item) => {
        if (item instanceof T.Mesh) item.geometry.dispose();
      });
      root.remove(group);
      attached.delete(i);
    }
    for (let i = center - 3; i <= center + 3; i++) {
      if (i < -18 || i > 5 || attached.has(i)) continue;
      const section = district(i, material, leaf);
      root.add(section);
      attached.set(i, section);
    }
  }
  return { root, focus };
}
