import * as T from "three";
import { angleDiff, clamp, type Game } from "./game";

const cells = 16,
  ribs = 4;
const sections = [0, 0.055, 0.16, 0.31, 0.5, 0.68, 0.82, 0.94, 1];
const orange = 0xf35425,
  ocean = 0x103566;

// An egret over blue water, with rescue-orange tips and reinforced seam tapes.
// One local texture wraps both skins, keeping the wing to a single draw call.
function sailcloth() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, "#21c6d4");
  sky.addColorStop(0.54, "#067fa9");
  sky.addColorStop(1, "#123863");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 384);
  ctx.translate(512, 0);
  function paint(color: string, path: string) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    paint("#fff7da", "M334 0H512V384H92Q290 260 334 0");
    paint("#ffb32c", "M360 0H512V384H128Q315 256 360 0");
    paint("#fc5120", "M406 0H512V384H204Q365 282 406 0");
    paint("#153353", "M484 0H512V384H394Q455 263 484 0");
    ctx.restore();
  }
  paint("#fffff6", "M-263 153Q-91 90 0 211Q91 90 263 153Q119 148 0 295Q-119 148 -263 153");
  ctx.fillStyle = "#11274459";
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 64 - 1, 0, 2, 384);
  ctx.fillStyle = "#ffffff6a";
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 64 + 1, 0, 1, 384);
  ctx.fillStyle = "#122740";
  ctx.fillRect(-512, 0, 1024, 13);
  ctx.fillRect(-512, 372, 1024, 12);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Each rib runs from a dark, open intake to a thin trailing edge. Upper and lower
// skins share their seams but billow separately across each inflated cell.
function wing() {
  const xyz: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const anchors: { side: number; vertex: number; aft: boolean }[] = [];
  const row = sections.length,
    surface = row * (ribs + 1);
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, c, a, c, d);
  }
  for (let i = 0; i < cells; i++) {
    const base = xyz.length / 3;
    for (const lower of [false, true]) {
      for (let j = 0; j <= ribs; j++) {
        const u = (i + j / ribs) / (cells / 2) - 1;
        const a = 0.99 * u;
        const puff = Math.sin((Math.PI * j) / ribs);
        for (const [k, v] of sections.entries()) {
          const profile = Math.sin(Math.PI * v);
          const fullness = (1 - v) * (0.8 + 1.8 * profile);
          const thickness = (lower ? -0.064 : 0.103) * fullness * (1 + 0.55 * puff);
          const x = (3.04 + thickness) * Math.sin(a);
          const y = 1.25 + (2.89 + thickness) * Math.cos(a) + 0.128 * profile - 0.12 * v;
          const z = (v - 0.5) * (2.13 - 0.57 * u * u) + 0.36 * u * u;
          const vertex = xyz.length / 3;
          xyz.push(x, y, z);
          uv.push((u + 1) / 2, 1 - v);
          const shade = (0.72 + 0.28 * puff) * (lower ? 0.85 : 1) * (k === 1 ? 0.18 : 1);
          colors.push(shade, shade, shade);
          if (j && k) {
            const d = vertex - row - 1;
            if (lower) quad(d, d + row, vertex, d + 1);
            else quad(d, d + 1, vertex, d + row);
          }
          if (lower && j === 0 && i % 2 === 1 && (k === 2 || k === 6))
            anchors.push({ side: Math.sign(u), vertex, aft: k === 6 });
        }
      }
    }
    // Recess the lining behind the inlet lip. Each cell has a separate rib wall.
    for (let j = 0; j < ribs; j++) {
      const a = base + j * row + 1;
      quad(a, a + row, a + row + surface, a + surface);
    }
    for (const j of i === cells - 1 ? [0, ribs] : [0]) {
      for (let k = 1; k < row; k++) {
        const a = base + j * row + k;
        quad(a - 1, a, a + surface, a + surface - 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  const position = new T.Float32BufferAttribute(xyz, 3);
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const fabric = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      map: sailcloth(),
      vertexColors: true,
      roughness: 0.87,
    }),
  );
  fabric.name = "Lanyu · ram-air canopy";
  fabric.castShadow = true;
  fabric.frustumCulled = false;
  let previous = -1,
    oldFlare = -1;
  function deploy(open: number, flare: number) {
    if (open === previous && Math.abs(oldFlare - flare) < 0.01) return;
    previous = open;
    oldFlare = flare;
    // Inflate the centre above the pack first, leaving the tips trailing and pleated.
    const lift = T.MathUtils.smoothstep(open, 0, 0.78);
    const fold = 1 - open;
    for (let j = 0; j < position.count; j++) {
      const x = xyz[3 * j]!,
        y = xyz[3 * j + 1]!,
        z = xyz[3 * j + 2]!;
      const v = sections[j % row]!;
      const tip = (x * x) / 6.5;
      const pleat = Math.cos(x * 18) * fold;
      position.setXYZ(
        j,
        x * (0.045 + 0.955 * open),
        1.33 +
          lift * (y - 1.33 - tip * fold * 1.1) +
          0.055 * pleat +
          flare * (0.095 - v * v * 0.34),
        (0.35 + 0.36 * lift) * fold + z * (0.06 + 0.94 * open) + 0.045 * pleat,
      );
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { fabric, deploy, position, anchors };
}

export type Harness = { shoulder: T.Vector3; grip: T.Vector3 }[];

// Both risers attach to the moving shoulders. Brake lines pass through the hands.
// All webbing and suspension lines share one dynamic instanced mesh.
function suspension() {
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 5, 1, true),
    new T.MeshLambertMaterial(),
    64,
  );
  mesh.name = "Lanyu · lines and risers";
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const node = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  const shade = new T.Color();
  function cord(a: T.Vector3, b: T.Vector3, radius: number, color: number) {
    delta.subVectors(b, a);
    const length = delta.length();
    if (length < 0.001) return;
    node.position.lerpVectors(a, b, 0.5);
    node.scale.set(radius, length, radius);
    node.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / length));
    node.updateMatrix();
    mesh.setMatrixAt(mesh.count, node.matrix);
    mesh.setColorAt(mesh.count++, shade.setHex(color));
  }
  return { mesh, cord };
}

export function flightKit(parent: T.Group, straps: Harness) {
  const { fabric, deploy, position, anchors } = wing();
  const { mesh, cord } = suspension();
  const lines = new T.Group();
  lines.add(fabric, mesh);
  parent.add(lines);
  const end = new T.Vector3(),
    mid = new T.Vector3(),
    riser = new T.Vector3();
  let bank = 0,
    lastYaw = 0,
    speed = 0;
  function open(g: Game, t: number, dt: number) {
    const q = g.canopy;
    lines.visible = q > 0 && !g.firstPerson;
    const turn = angleDiff(g.player.yaw, lastYaw) / Math.max(dt, 0.001);
    lastYaw = g.player.yaw;
    if (!lines.visible) {
      bank = speed = 0;
      return;
    }
    const flare = g.falling ? 1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 4) : q;
    deploy(q, flare);
    bank = T.MathUtils.damp(bank, clamp(-turn * 0.053, -0.26, 0.26), 6, dt);
    speed = T.MathUtils.damp(speed, Math.min(1, g.speed / 28), 4, dt);
    // The leading edge lifts under braking. The unweighted wing then
    // spills aft, not straight back through the pilot's head.
    const slack = g.falling ? 0 : Math.sin(q * Math.PI);
    fabric.rotation.set(
      q * (0.032 * Math.sin(t * 1.77) - speed * 0.1 + 0.085 * flare) + slack * 0.14,
      0,
      q * (bank + 0.028 * Math.sin(t * 1.41)),
    );
    fabric.position.z = q * speed * 0.15 + slack * 0.4;
    fabric.updateMatrix();
    mesh.count = 0;
    for (const [i, strap] of straps.entries()) {
      const side = i ? 1 : -1;
      riser.set(side * (0.15 + q * 0.19), 1.34 + 0.55 * q, 0.33 * (1 - q) - 0.08 * q);
      if (g.biking || g.boating) {
        // The rescue bridle loads the chassis while the rider holds the bars.
        cord(end.set(side * 0.25, 0.87, 0.61), riser, 0.022, ocean);
        cord(end.set(side * 0.22, 0.84, -0.52), riser, 0.017, orange);
      } else {
        cord(strap.shoulder, riser, 0.022, ocean);
        cord(strap.grip, riser, 0.012, orange);
      }
      for (const a of anchors) {
        if (a.side !== side) continue;
        end.fromBufferAttribute(position, a.vertex).applyMatrix4(fabric.matrix);
        mid.lerpVectors(riser, end, 0.52);
        mid.y -= 0.32 * (1 - q);
        mid.z += 0.2 * (1 - q);
        const color = a.aft ? 0x17323c : 0x42556a;
        cord(riser, mid, 0.0065, color);
        cord(mid, end, 0.0065, color);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }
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
