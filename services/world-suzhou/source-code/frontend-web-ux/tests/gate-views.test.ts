import { expect, test } from "bun:test";
import * as T from "three";
import views from "../../../data/survey/orient-views.json" with { type: "json" };
import { Batch } from "../src/mesh";
import { east } from "../src/region/east";
import { gate, onSite } from "../src/region/gate-plan";

// Two independently fitted perspectives. Keep their optical axes fixed when
// changing the geometry. No photograph or generated guide is loaded by a visit.
for (const detail of [false, true]) {
  test(
    "both DJI perspectives distinguish the glass roof, arch and masts (" +
      (detail ? "near" : "overview") +
      ")",
    () => {
      const batch = new Batch();
      east.find((site) => site.id === "orient")!.draw(batch, detail);
      const model = batch.finish("orient");
      try {
        for (const photo of views) {
          const { camera, right, up, forward, focalPx, image, roofEnds, arch } = photo;
          const [x, z] = onSite(camera[0]!, camera[1]!);
          const c = Math.cos(gate.angle),
            s = Math.sin(gate.angle);
          const vector = ([u, v, h]: number[]) =>
            new T.Vector3(c * u! - s * v!, h!, s * u! + c * v!);
          const at = (col: number, row: number) => {
            const dir = vector(forward)
              .multiplyScalar(focalPx)
              .addScaledVector(vector(right), col - image[0]! * 0.5)
              .addScaledVector(vector(up), image[1]! * 0.5 - row);
            return new T.Raycaster(
              new T.Vector3(x, camera[2]!, z),
              dir.normalize(),
            ).intersectObject(model)[0]?.point;
          };
          const check = (col: number, row: number, solidAbove: boolean) => {
            const above = at(col, row - 7),
              below = at(col, row + 7);
            expect(!!above).toBe(solidAbove);
            expect(!!below).toBe(!solidAbove);
          };
          check(roofEnds[0]!, roofEnds[2]!, false);
          check(roofEnds[1]!, roofEnds[2]!, false);
          check(arch[0]!, arch[1]!, true);
          // The same crown can have the correct height but an incorrect
          // opening. Sample both sides of each photographed inner edge.
          // Keep the estimated camera fixed and check the opening itself.
          expect(photo.openingEdges).toHaveLength(photo.side === "east" ? 7 : 10);
          for (const [row, left, right] of photo.openingEdges) {
            expect(at(left! - 5, row!)).toBeDefined();
            expect(at(left! + 5, row!)).toBeUndefined();
            expect(at(right! - 5, row!)).toBeUndefined();
            expect(at(right! + 5, row!)).toBeDefined();
          }
          // The shopping centre roof lies in front of the towers in the
          // western image, and behind a pair of separate podiums in the east.
          const relativeV = (p: T.Vector3) => -(p.x - gate.x) * s + (p.z - gate.z) * c;
          // A binary hit alone cannot tell the low link from the atrium,
          // or the upper roof from a shop entrance underneath its lip.
          const boundary = (
            mark: number[],
            high: boolean,
            part: (v: number, h: number) => boolean,
          ) => {
            const [col, row] = mark;
            for (const d of [-7, 7]) {
              const p = at(col!, row! + d);
              expect(!!p && part(relativeV(p), p.y)).toBe(d < 0 ? high : !high);
            }
          };
          boundary(photo.bridgeBottom, true, (v) => v > 28 && v < 46);
          if (photo.side === "west") {
            boundary(photo.mallLip!, true, (v, h) => v > 195 && h > 32);
            boundary(photo.mallBack!, false, (v, h) => v > 80 && h > 32);
            expect(relativeV(at(480, 614)!)).toBeGreaterThan(100);
            expect(relativeV(at(480, 522)!)).toBeLessThan(52);
          } else {
            expect(relativeV(at(425, 405)!)).toBeLessThan(-45);
            expect(relativeV(at(530, 405)!)).toBeLessThan(-45);
            expect(relativeV(at(480, 394)!)).toBeGreaterThan(20);
          }
        }
      } finally {
        model.geometry.dispose();
        model.material.dispose();
      }
    },
  );
}
