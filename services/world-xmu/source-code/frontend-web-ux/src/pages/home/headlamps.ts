import * as T from "three";
import { roadPass } from "./road-pass";
import type { Game } from "./game";

const angle = 0.64;

// Both dipped beams share the same lens pattern. Coordinates are
// lateral and vertical metres per metre of road in front of the lamps.
export function beamAt(x: number, y: number) {
  const right = T.MathUtils.smoothstep(x, -0.045, 0.17);
  const horizon = -0.012 + right * 0.025;
  const cut = 1 - T.MathUtils.smoothstep(y, horizon - 0.042, horizon + 0.036);
  // The centre reaches down the street. The wider foreground lobe
  // illuminates the kerbs without blowing out the first metres of road.
  const width = 0.215 + Math.min(0.35, Math.abs(y) * 2.6);
  const reach = Math.exp(-(((x - 0.01) / 0.155) ** 2 + ((y + 0.034) / 0.022) ** 2));
  const forward = Math.exp(-(((x - 0.028) / width) ** 2));
  const depth = Math.max(0, -y - 0.028);
  const shoulder = Math.exp(-((x / 0.53) ** 2));
  const spill = 0.044 * (1 - T.MathUtils.smoothstep(y, 0.02, 0.29)) * shoulder;
  return (
    spill +
    cut *
      (0.37 * reach +
        (0.46 * forward) / (1 + (depth / 0.063) ** 2.4) +
        (0.126 * shoulder) / (1 + (depth / 0.13) ** 2.2))
  );
}

function pattern() {
  const size = 192;
  const pixels = new Uint8Array(size * size);
  const scale = (Math.tan(angle) * 2) / size;
  for (let row = 0, i = 0; row < size; row++)
    for (let col = 0; col < size; col++) {
      const level = Math.round(
        255 * beamAt((col + 0.5 - size / 2) * scale, (row + 0.5 - size / 2) * scale),
      );
      pixels[i++] = level;
    }
  const map = new T.DataTexture(pixels, size, size, T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export async function headlamps(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
) {
  const eye = new T.PerspectiveCamera(T.MathUtils.radToDeg(angle * 2), 1, 0.19, 49);
  const aim = new T.Vector3();
  const { paint, dispose } = await roadPass(scene, renderer, camera, eye, pattern());
  let power = 0,
    halfSpacing = 0;
  let failed = false;
  scene.userData.paintHeadlights = () => {
    if (!power) return;
    try {
      paint(power, halfSpacing);
    } catch (error) {
      // A lost context is restored by the game loop. For other failures
      // keep the base scene and controls available without retrying every frame.
      if (renderer.getContext().isContextLost()) return;
      failed = true;
      delete scene.userData.paintHeadlights;
      dispose();
      console.warn("Headlights disabled", error);
    }
  };
  return (game: Game, active: boolean) => {
    if (failed) return false;
    if (!active) {
      power = 0;
      return true;
    }
    const { x, z, yaw } = game.subject;
    const car = game.driving;
    // Lens centres on the two front fenders. Widen the shared depth
    // camera only horizontally, leaving the dipped cutoff unchanged.
    const spacing = car ? 0.69 : 0;
    if (spacing !== halfSpacing) {
      halfSpacing = spacing;
      eye.aspect = car ? 1.76 : 1;
      eye.updateProjectionMatrix();
    }
    const nose = car ? 2.28 : 1.08;
    const grade = game.groundGrade(yaw);
    const offset = nose / Math.hypot(1, grade);
    const direction = yaw + (car ? game.steer * 0.145 : 0);
    const y = game.height + (car ? 0.64 : 0.86) + offset * grade;
    eye.position.set(x + Math.sin(yaw) * offset, y, z - Math.cos(yaw) * offset);
    eye.lookAt(aim.set(Math.sin(direction), grade, -Math.cos(direction)).add(eye.position));
    power = (car ? 185 : 134) * (game.daylight === 1 && !game.underground ? 0.64 : 1);
    return true;
  };
}
