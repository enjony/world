import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createTourView } from "../tour-view";

test("tour keeps a steady heading through turns and lifts smoothly at arrival", () => {
  const view = createTourView((x, y, h) => new Vector3((x - 500) / 2, h, (y - 800) / 2));
  const position = new Vector3();
  const target = new Vector3();
  const previous = new Vector3();
  let peak = 0;
  for (let frame = 0; frame <= 2520; frame++) {
    view(frame / 2520, position, target);
    const direction = target.clone().sub(position);
    if (frame) peak = Math.max(peak, direction.angleTo(previous));
    previous.copy(direction);
  }
  expect(peak).toBeLessThan(Math.PI / 60);
  expect(position.toArray()).toEqual([-115, 3.5, -217.5]);
  expect(target.toArray()).toEqual([-115, 14, -245]);
});
