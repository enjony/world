import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { local, wings, type Pose } from "./survey";
import type { Light } from "./daylight";

type Facade = Pose & { width: number; height: number; nx: number; nz: number; weight: number };

// One view of the opposite side of the street for the largest bank of
// nearby windows. All panes still render their own rooms and frames.
function elevations() {
  const faces: Facade[] = [];
  function face(p: Pose, width: number, height: number, weight = 1) {
    faces.push({ ...p, nx: Math.sin(p.yaw), nz: Math.cos(p.yaw), width, height, weight });
  }
  for (const w of wings) {
    if (["library", "music", "dining", "hall", "stadium", "utility", "kiosk"].includes(w.kind))
      continue;
    const setback = w.kind === "academic" ? 1.2 : w.kind === "research" ? 0.49 : 0.16;
    for (const s of [-1, 1]) {
      const point = local(w, 0, s * (w.d * 0.5 - setback));
      face({ ...point, yaw: w.yaw + (s === 1 ? 0 : Math.PI) }, w.w, w.h);
      if (w.kind === "academic" || w.kind === "research" || w.kind === "gym") {
        face({ ...local(w, s * w.w * 0.5, 0), yaw: w.yaw + (s * Math.PI) / 2 }, w.d, w.h);
      }
    }
  }
  face({ x: 0, z: 1.13, yaw: 0 }, 54, 35, 1.25);
  return faces;
}

export function reflectionPass(renderer: T.WebGLRenderer, u: Light) {
  const faces = elevations();
  // The reflector itself stays off-scene. The façade shader projects the
  // resulting texture only onto panes parallel to the chosen elevation.
  const tap = new Reflector(new T.PlaneGeometry(), {
    textureWidth: 512,
    textureHeight: 368,
    multisample: 0,
    clipBias: 0.0001,
  });
  const mat = tap.material as T.ShaderMaterial;
  const tex = mat.uniforms.textureMatrix!.value as T.Matrix4;
  const inverse = new T.Matrix4(),
    direction = new T.Vector3();
  const empty = u.facade.value;
  const group = new T.Group();
  const previous = new T.Vector3(1e5, 1e5, 1e5);
  const previousDirection = new T.Vector3();
  const previousLens = new T.Matrix4();
  let cached: Facade | undefined,
    stamp = -1,
    evening = -1;

  let last: Facade | undefined;
  function select(eye: T.Vector3) {
    let best = 0.001,
      pick: Facade | undefined,
      strength = 0;
    for (const f of faces) {
      const x = eye.x - f.x,
        z = eye.z - f.z;
      if (Math.abs(x) > f.width + 64 || Math.abs(z) > f.width + 64) continue;
      const range = x * f.nx + z * f.nz;
      if (range < 0.42 || range > 56 || eye.y > f.height + 12) continue;
      const toward = -(direction.x * f.nx + direction.z * f.nz);
      if (toward < 0.21) continue;
      const contact = range / toward;
      const offset = (x + contact * direction.x) * f.nz - (z + contact * direction.z) * f.nx;
      const y = eye.y + contact * direction.y;
      const outside = Math.max(0, Math.abs(offset) - f.width * 0.5, y - f.height, -y);
      const margin = Math.max(2, contact * 0.5);
      const fade =
        (1 - T.MathUtils.smoothstep(outside, 0, margin)) *
        (1 - T.MathUtils.smoothstep(range, 33, 56)) *
        T.MathUtils.smoothstep(toward, 0.21, 0.58) *
        T.MathUtils.smoothstep(range, 0.42, 1.61);
      const value = (fade * f.weight * (last === f ? 1.18 : 1)) / (range + 4);
      if (value > best) {
        best = value;
        pick = f;
        strength = fade;
      }
    }
    last = pick;
    return pick ? { face: pick, strength } : undefined;
  }
  return (scene: T.Scene, camera: T.PerspectiveCamera, enabled: boolean) => {
    u.facadeWeight.value = 0;
    // Never bind the render target to a sampler during its own pass.
    u.facade.value = empty;
    if (!enabled || camera.position.y > 66) return;
    camera.getWorldDirection(direction);
    const choice = select(camera.position);
    if (!choice) return;
    const { face: f, strength } = choice;
    // Reproject the previous view for sub-degree changes. Refresh after a
    // short interval even at rest so the flag and clouds continue to move.
    const now = u.cloudTime.value;
    if (
      f !== cached ||
      evening !== u.dusk.value ||
      previous.distanceToSquared(camera.position) > 0.09 ||
      previousDirection.dot(direction) < 0.9997 ||
      Math.abs(previousLens.elements[0]! - camera.projectionMatrix.elements[0]!) > 0.008 ||
      Math.abs(previousLens.elements[5]! - camera.projectionMatrix.elements[5]!) > 0.008 ||
      now < stamp ||
      now - stamp > 0.14
    ) {
      tap.position.set(f.x, 0, f.z);
      tap.rotation.y = f.yaw;
      tap.updateMatrixWorld();
      tap.onBeforeRender(renderer, scene, camera, tap.geometry, mat, group);
      // The addon's texture matrix is in reflector-local space.
      u.facadeMatrix.value.copy(tex).multiply(inverse.copy(tap.matrixWorld).invert());
      u.facadePlane.value.set(f.nx, f.nz, -f.nx * f.x - f.nz * f.z);
      cached = f;
      stamp = now;
      evening = u.dusk.value;
      previous.copy(camera.position);
      previousDirection.copy(direction);
      previousLens.copy(camera.projectionMatrix);
    }
    u.facade.value = tap.getRenderTarget().texture;
    u.facadeWeight.value = strength;
  };
}
