import { expect, test } from "bun:test";
import * as T from "three";
import { waterfrontDetail } from "../src/waterfront-detail";
import { type Light } from "../src/light";
import { bridge, island, islandRails, spanHeight, bridgeLength } from "../src/landform";
import { Finish, Model } from "../src/kit";
import { waterfront } from "../src/waterfront";
import { local } from "../src/survey";

const light = { uniforms: { uNight: { value: 1 } } } as Light;
const detail = waterfrontDetail(light, true);
const [glass, guides] = detail.group.children as T.Mesh<T.BufferGeometry, T.ShaderMaterial>[];
detail.group.updateMatrixWorld();

test("walking panes match the four chart infills and remain transparent from both sides", () => {
  let count = 0;
  class Survey extends Model {
    override box(...args: Parameters<Model["box"]>) {
      const [x, , z, w, , d, , finish] = args;
      if (finish !== Finish.RailGlass) return;
      expect(
        islandRails.some(
          (q) => q.x === x && q.z === z && (q.w || 0.03) === w && (q.d || 0.03) === d,
        ),
      ).toBe(true);
      count++;
    }
  }
  waterfront(new Survey());
  expect(count).toBe(4);
  expect(glass!.geometry.index!.count).toBe(24);
  expect(glass!.material.side).toBe(T.DoubleSide);
  expect(glass!.material.forceSinglePass).toBe(true);
  expect(glass!.material.transparent).toBe(true);
  expect(glass!.material.depthTest).toBe(true);
  expect(glass!.material.depthWrite).toBe(false);
  for (const { x, z, w } of islandRails)
    for (const side of [-1, 1]) {
      const p = local(island, w ? x : x - side, w ? z - side : z),
        q = local(island, x, z);
      const ray = new T.Raycaster(
        new T.Vector3(p.x, 0.83, p.z),
        new T.Vector3(q.x - p.x, 0, q.z - p.z),
        0,
        1.1,
      );
      const hit = ray.intersectObject(glass!)[0]!;
      expect(hit.distance).toBeCloseTo(1, 4);
      const normal = hit.normal!.transformDirection(glass!.matrixWorld);
      expect(Math.abs(normal.dot(ray.ray.direction))).toBeCloseTo(1, 5);
    }
});

test("both bridge guides follow the deck chords and stay out of distant touch draws", () => {
  const p = guides!.geometry.getAttribute("position");
  const step = bridgeLength / 28;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      j = Math.floor(x / step);
    const deck = T.MathUtils.lerp(spanHeight(j * step), spanHeight((j + 1) * step), x / step - j);
    expect(p.getY(i) - deck).toBeCloseTo(0.017, 4);
  }
  expect(detail.group.visible).toBe(false);
  detail.update(new T.Vector3(bridge.x, 3.25, bridge.z));
  expect(guides!.visible).toBe(true);
  expect(glass!.visible).toBe(false);
  detail.update(new T.Vector3(island.x, 1.92, island.z));
  expect(glass!.visible).toBe(true);
  expect(guides!.visible).toBe(false);
});
