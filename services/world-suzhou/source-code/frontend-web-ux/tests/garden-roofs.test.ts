import { expect, test } from "bun:test";
import * as T from "three";
import { Tile, Wood } from "../src/finishes";
import { styles } from "../src/park-plan";
import { building } from "../src/pavilions";
import { Work } from "../src/workshop";

class Frame extends Work {
  readonly posts: Parameters<Work["pole"]>[] = [];
  override pole(...args: Parameters<Work["pole"]>) {
    if (this.surface === Wood) this.posts.push(args);
    super.pole(...args);
  }
}

test("garden posts meet the built soffit without piercing the tiles", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0));
  let count = 0;
  for (const plan of styles) {
    if (plan.gate) continue;
    const { h, height } = plan;
    const frame = new Frame();
    building(frame, plan, Math.hypot(h.x + 538, h.z + 1255) < 58);
    const mesh = frame.finish(h.name!);
    const geometry = mesh.geometry;
    // Only intersect the tiled shell. A rafter, bracket or ridge beam
    // sitting below the soffit would otherwise mask an unsupported post.
    const indices = geometry.index!,
      finish = geometry.getAttribute("finish");
    const shell: number[] = [];
    for (let i = 0; i < indices.count; i += 3) {
      const first = indices.getX(i);
      if (finish.getX(first) === Tile) shell.push(first, indices.getX(i + 1), indices.getX(i + 2));
    }
    geometry.setIndex(shell);
    function soffit(x: number, z: number) {
      ray.ray.origin.set(x, height - 0.6, z);
      const hit = ray.intersectObject(mesh, false)[0];
      if (!hit) throw Error("Missing roof over " + [h.name, x, z]);
      return hit.point.y;
    }
    const posts = frame.posts.filter(([, y]) => y === plan.base);
    expect(posts).toHaveLength(plan.pillars.length);
    for (const [x, y, z, r, length, , sides = 10, top = r] of posts) {
      const head = y + length;
      expect(head - soffit(x, z)).toBeCloseTo(0.004, 3);
      for (let i = 0; i < sides; i++) {
        const angle = (2 * Math.PI * i) / sides;
        const under = soffit(x + top * Math.cos(angle), z + top * Math.sin(angle));
        expect(under + 0.166 - head).toBeGreaterThan(0.01);
      }
      count++;
    }
    geometry.dispose();
    mesh.material.dispose();
  }
  expect(count).toBe(270);
});
