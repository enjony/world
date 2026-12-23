import * as T from "three";
import type { Harness } from "./flight-kit";
import type { Game } from "./game";

// Detailed effects can arrive after a mode change. The animation loop is
// the only place that switches groups, so a late promise cannot remount
// anything or obscure the current view with a refresh prompt.
export function equipment<T>(
  scene: T.Scene,
  root: T.Group,
  build: (parent: T.Group) => Promise<T>,
  base: (parent: T.Group) => T,
  holdUntilFolded = false,
) {
  const detail = new T.Group(),
    simple = new T.Group();
  root.add(detail, simple);
  detail.visible = simple.visible = false;
  let job: Promise<void> | undefined;
  let update: T | undefined;
  let core: T | undefined;
  function prepare() {
    return (job ??= build(detail)
      .then((run) => {
        scene.userData.lightAddedMeshes?.(detail);
        update = run;
      })
      .catch((error) => {
        console.warn("Travel detail unavailable", error);
      }));
  }
  function use(needed: boolean, visible = needed) {
    if (needed && !job) void prepare();
    simple.visible = visible && (!update || (holdUntilFolded && simple.visible));
    detail.visible = needed && !!update && !simple.visible;
    if (simple.visible && !core) {
      core = base(simple);
      scene.userData.lightAddedMeshes?.(simple);
    }
    return simple.visible ? core : detail.visible ? update : undefined;
  }
  return { prepare, use, simple };
}

// Keep a rider supported even on the first frame across the waterline.
// Match the deck height, grip positions and the two jet outlets of surf.ts.
export function hull(group: T.Group) {
  const navy = 0x12294b,
    orange = 0xff731e;
  function part(geometry: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    const shape = new T.Mesh(geometry, new T.MeshPhongMaterial({ color }));
    shape.castShadow = shape.receiveShadow = true;
    shape.position.set(x, y, z);
    group.add(shape);
    return shape;
  }
  const oval = (x: number, y: number, z: number) => new T.SphereGeometry(1, 12, 8).scale(x, y, z);
  part(oval(0.51, 0.14, 1.16), 0xf4f8f6, 0, -0.13, 0);
  part(new T.BoxGeometry(0.51, 0.04, 1.21), navy, 0, -0.018, 0.05);
  part(oval(0.34, 0.31, 0.48).rotateX(0.24), orange, 0, 0.16, -0.82);
  part(new T.BoxGeometry(0.14, 0.79, 0.16).rotateX(0.42), navy, 0, 0.66, -0.61);
  part(new T.BoxGeometry(0.7, 0.06, 0.06), navy, 0, 1.035, -0.435);
  const lights: T.MeshPhongMaterial[] = [];
  for (const side of [-1, 1]) {
    part(oval(0.134, 0.15, 1.1), orange, side * 0.435, -0.025, 0);
    part(
      new T.CylinderGeometry(0.119, 0.15, 0.6, 12).rotateX(Math.PI / 2),
      navy,
      side * 0.163,
      0.075,
      0.79,
    );
    const cap = part(oval(0.077, 0.077, 0.015), 0x39f4ff, side * 0.163, 0.075, 1.09);
    cap.material.emissive.setHex(0x39f4ff);
    lights.push(cap.material);
  }
  return (speed: number) => {
    for (const light of lights) light.emissiveIntensity = Math.min(1.5, Math.abs(speed) * 0.12);
  };
}

// The light rig only exists if the detailed fabric has not arrived by
// deployment. Use a curved, closed airfoil with lines fixed to the moving
// harness. Keep the same wing until it folds so cords never jump mid-glide.
export function parachute(parent: T.Group, straps: Harness) {
  const segments = 12,
    ribs = 24;
  const geometry = new T.CylinderGeometry(1, 1, 2, segments, ribs);
  const points = geometry.getAttribute("position");
  const shades = [],
    color = new T.Color();
  for (let i = 0; i < points.count; i++) {
    const u = points.getY(i),
      a = 0.99 * u;
    const chord = points.getX(i),
      profile = points.getZ(i);
    points.setXYZ(
      i,
      3.04 * Math.sin(a),
      2.89 * Math.cos(a) + profile * (0.19 - 0.1 * chord),
      chord * (1.065 - 0.285 * u * u) + 0.36 * u * u,
    );
    const edge = Math.abs(u);
    color.setHex(
      edge > 0.82 ? 0xff5324 : edge > 0.69 ? 0xfff7da : edge < 0.09 ? 0x123863 : 0x0898bf,
    );
    shades.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  const sail = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  sail.castShadow = true;
  const ropes = new T.BufferGeometry();
  const ends = new T.Float32BufferAttribute(
    new Float32Array(straps.length * 4 * 2 * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  ropes.setAttribute("position", ends);
  const lines = new T.LineSegments(ropes, new T.LineBasicMaterial({ color: 0x183445 }));
  lines.frustumCulled = false;
  parent.add(sail, lines);
  const anchor = new T.Vector3();
  return (g: Game) => {
    const q = g.canopy;
    sail.position.set(0, 1.25, 0.44 * (1 - q));
    sail.scale.set(0.045 + 0.955 * q, T.MathUtils.smoothstep(q, 0, 0.78), 0.06 + 0.94 * q);
    sail.rotation.set(-0.1 * g.glideForward * q, 0, -0.16 * g.glideRight * q);
    sail.updateMatrix();
    let i = 0;
    for (const [side, strap] of straps.entries()) {
      // Anchor at the fore and aft seams on two ribs on each side.
      for (const offset of [2, 9]) {
        const rib = side ? offset : ribs - offset;
        for (const k of [9, 3]) {
          anchor.fromBufferAttribute(points, rib * (segments + 1) + k).applyMatrix4(sail.matrix);
          const start = k === 9 ? strap.shoulder : strap.grip;
          ends.setXYZ(i++, start.x, start.y, start.z);
          ends.setXYZ(i++, anchor.x, anchor.y, anchor.z);
        }
      }
    }
    ends.needsUpdate = true;
  };
}
