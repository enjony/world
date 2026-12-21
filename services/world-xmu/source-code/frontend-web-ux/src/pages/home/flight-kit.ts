import * as T from "three";
import type { Game } from "./game";

// Ram-air cells, with each suspension point following the canopy during deployment.
function canopy(parent: T.Group) {
  const sail = new T.Group();
  const panels = new T.Group();
  sail.add(panels);
  parent.add(sail);
  const anchors: T.Vector3[] = [];
  const cords = new T.BufferGeometry();
  const point = (u: number, v: number, r: number) => {
    const a = 1.02 * u;
    return new T.Vector3(
      2.35 * Math.sin(a),
      2.42 * Math.cos(a) - 0.28 * v * v + 0.062 * Math.sin(r * Math.PI),
      1.01 * v + 0.29 * u * u,
    );
  };
  const fabric = [0xeb5023, 0xff9153, 0x293d6b, 0x52e3f7, 0xfff3d7].map(
    (color) => new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.79 }),
  );
  for (let i = 0; i < 16; i++) {
    const xyz: number[] = [],
      ix: number[] = [];
    for (let a = 0; a <= 4; a++) {
      for (let b = 0; b <= 6; b++) {
        const p = point((i + a / 4 - 8) / 8, b / 3 - 1, a / 4);
        xyz.push(p.x, p.y, p.z);
        const j = a * 7 + b;
        if (a && b) ix.push(j - 8, j - 7, j, j - 8, j, j - 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    const k = Math.min(i, 15 - i);
    const panel = new T.Mesh(geo, fabric[[0, 0, 1, 4, 2, 3, 2, 0][k]!]!);
    panels.add(panel);
  }
  for (const u of [-1, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1])
    for (const v of [-0.92, 0.89]) anchors.push(point(u, v, 0));
  const line = new T.BufferAttribute(new Float32Array(anchors.length * 6), 3);
  cords.setAttribute("position", line);
  const lines = new T.LineSegments(cords, new T.LineBasicMaterial({ color: 0x163746 }));
  lines.frustumCulled = false;
  sail.add(lines);
  sail.position.y = 1.33;
  let opened = 0;
  const p = new T.Vector3();
  return (g: Game, t: number, dt: number) => {
    sail.visible = g.falling && !g.biking && !g.firstPerson;
    if (!sail.visible) {
      opened = 0;
      return;
    }
    opened = Math.min(1, opened + dt * 2.65);
    const v = T.MathUtils.smootherstep(opened, 0, 1);
    panels.scale.set(0.06 + 0.94 * v, 0.1 + 0.9 * v, 0.09 + 0.91 * v);
    panels.rotation.z = 0.056 * Math.sin(t * 2.45);
    panels.updateMatrix();
    for (const [i, a] of anchors.entries()) {
      p.copy(a).applyMatrix4(panels.matrix);
      line.setXYZ(i * 2, 0.17 * Math.sign(a.x), 0, 0.028);
      line.setXYZ(i * 2 + 1, p.x, p.y, p.z);
    }
    line.needsUpdate = true;
  };
}
export function flightKit(parent: T.Group) {
  const open = canopy(parent);
  const ripple = new T.Group();
  const rings = [0x99faff, 0xffb257].map((color, i) => {
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.024, 6, 72, Math.PI * 1.8),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = i * Math.PI;
    ripple.add(ring);
    return ring;
  });
  parent.add(ripple);
  let onset = -1,
    active = false;
  return (g: Game, t: number, dt: number) => {
    open(g, t, dt);
    const boost = g.boosted && (g.biking || g.boating || g.flying);
    if (boost && !active) onset = t;
    active = boost;
    const q = (t - onset) / 0.59;
    ripple.visible = q <= 1 && !g.firstPerson;
    if (!ripple.visible) return;
    ripple.position.set(0, g.flying ? 0.7 : 0.19, q * 1.6);
    for (const [j, ring] of rings.entries()) {
      ring.material.opacity = (1 - q) * 0.88;
      ring.rotation.z = t * 4 + j * Math.PI;
      ring.scale.setScalar(0.55 + q * 2.64 + 0.13 * j);
    }
  };
}
