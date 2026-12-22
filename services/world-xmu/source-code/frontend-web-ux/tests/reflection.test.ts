import { expect, test } from "bun:test";
import * as T from "three";
import { atmosphere } from "../src/pages/home/atmosphere";
import { lakeLevel, furongLevel } from "../src/pages/home/geography";

function reflectionPass() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.19, 2400);
  const draw = atmosphere(scene, "mobile");
  const heights: number[] = [];
  const ground = new T.Group(),
    hidden = new T.Group();
  ground.userData.ground = hidden.userData.ground = true;
  hidden.visible = false;
  scene.add(ground, hidden);
  const renderer = {
    shadowMap: { autoUpdate: true },
    target: new T.WebGLRenderTarget(16, 16),
    getRenderTarget(): T.WebGLRenderTarget {
      return renderer.target;
    },
    setRenderTarget(target: T.WebGLRenderTarget) {
      renderer.target = target;
    },
    render(_scene: T.Scene, mirror: T.Camera) {
      expect(ground.visible).toBe(false);
      expect(renderer.shadowMap.autoUpdate).toBe(false);
      heights.push(mirror.position.y);
    },
  };
  return {
    scene,
    camera,
    heights,
    ground,
    hidden,
    renderer,
    draw: (time: number) => draw(time, camera, renderer as unknown as T.WebGLRenderer),
  };
}

test("reflect only visible water in shader range and refresh the correct lake after camera jumps", () => {
  const { camera, heights, draw } = reflectionPass();
  camera.position.set(-628, 35, -110);
  camera.lookAt(-628, 0, 80);
  draw(1);
  expect(heights).toHaveLength(0);
  camera.lookAt(-628, 0, -254);
  draw(1.01);
  expect(heights[0]).toBeCloseTo(2 * (furongLevel + 0.013) - 35);
  draw(1.02);
  expect(heights).toHaveLength(1);
  camera.position.y = 101;
  camera.lookAt(-628, 0, -254);
  draw(2);
  expect(heights).toHaveLength(1);
  // The shader samples the upper lake's mirror up to and including 260 metres.
  camera.position.set(-32, 70, -150);
  camera.lookAt(-32, lakeLevel, -410);
  draw(3);
  expect(heights).toHaveLength(2);
  expect(heights[1]).toBeCloseTo(2 * (lakeLevel + 0.018) - 70);
  camera.position.set(-628, 35, -110);
  camera.lookAt(-628, 0, -254);
  draw(3.01);
  expect(heights[2]).toBeCloseTo(2 * (furongLevel + 0.013) - 35);
});

test("reflection preserves the scene's existing visibility and shadow settings", () => {
  const { camera, ground, hidden, renderer, heights, draw } = reflectionPass();
  camera.position.set(-628, 35, -110);
  camera.lookAt(-628, 0, -254);
  const previous = renderer.target;
  renderer.shadowMap.autoUpdate = false;
  draw(1);
  expect(heights).toHaveLength(1);
  expect(renderer.target).toBe(previous);
  expect(renderer.shadowMap.autoUpdate).toBe(false);
  expect(hidden.visible).toBe(false);
  expect(ground.visible).toBe(true);
});

test("the gate haze stays while streaming and clears after the district replaces it", () => {
  const { scene, camera, draw, heights } = reflectionPass();
  const fog = new T.FogExp2(0xffffff);
  scene.fog = fog;
  scene.userData.streamingGate = true;
  camera.position.set(-740, 10, 75);
  draw(1);
  draw(4);
  expect(fog.density).toBeCloseTo(0.00673, 6);
  delete scene.userData.streamingGate;
  draw(4.5);
  expect(fog.density).toBeCloseTo(0.00373, 6);
  draw(5);
  expect(fog.density).toBeCloseTo(0.00073, 6);
  expect(heights).toHaveLength(0);
});
