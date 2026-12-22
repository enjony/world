import type { Campus } from "./campus";
import type { Block } from "./east-plan";

export function frameAt(x: number, z: number, yaw: number) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  return (u: number, v: number): [number, number] => [x + u * cos + v * sin, z - u * sin + v * cos];
}

// The coping follows a flat, landable slab. Keep its thin trim outside the
// roof index so the character does not bob with every course.
export function flatRoof(
  c: Campus,
  height: number,
  width: number,
  depth: number,
  trim: string,
  deck: string,
) {
  c.rooftop = true;
  c.box(0, height, 0, width + 0.24, 0.2, depth + 0.24, deck);
  c.rooftop = false;
  for (const side of [-1, 1]) {
    c.box(0, height + 0.117, side * (depth / 2 + 0.026), width + 0.24, 0.235, 0.19, trim);
    c.box(side * (width / 2 + 0.026), height + 0.117, 0, 0.19, 0.235, depth + 0.24, trim);
  }
}

export function wall(c: Campus, block: Block, side: number) {
  const [x, z, yaw, w, d] = block;
  const a = yaw + (side * Math.PI) / 2;
  const width = side % 2 ? d : w,
    depth = side % 2 ? w : d;
  c.place(x + (Math.sin(a) * depth) / 2, z + (Math.cos(a) * depth) / 2, a);
  return width;
}
