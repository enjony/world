import * as T from "three";
import { Pieces, Finish as F, type Kit, white, trim } from "./kit";
import { pitches, courts, pools, floodlights } from "./sports-sites";

const sides = [-1, 1] as const;
const steel = 0x7c8c90,
  scarlet = 0xb3312a;
type Stamp = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  yaw?: number;
  pitch?: number;
};

function paintSurface(
  root: T.Group,
  items: Stamp[],
  kind: "tennis" | "basketball" | "rope" | "net",
) {
  const ground = kind === "tennis" || kind === "basketball";
  const canvas = document.createElement("canvas");
  const w = ground ? 1536 : 512,
    h = ground ? 768 : 256;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const court = kind === "tennis";
  ctx.strokeStyle = "#f5f0db";
  if (ground) {
    ctx.fillStyle = court ? "#387f73" : "#9d453d";
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.scale(w / 32, h / 16);
    ctx.lineWidth = 0.082;
    const length = court ? 11.885 : 14,
      side = court ? 5.485 : 7.5;
    if (court) {
      ctx.fillStyle = "#477c9a";
      ctx.fillRect(-length, -side, 2 * length, 2 * side);
      ctx.strokeRect(-length, -4.115, length * 2, 8.23);
      ctx.strokeRect(-6.4, -4.115, 12.8, 8.23);
      ctx.beginPath();
      ctx.moveTo(-6.4, 0);
      ctx.lineTo(6.4, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#466e63";
      ctx.fillRect(-length, -side, 2 * length, 2 * side);
      for (const s of sides) {
        ctx.fillStyle = "#a04438";
        ctx.fillRect(s * length, -2.45, -s * 5.8, 4.9);
        ctx.strokeRect(s * length, -2.45, -s * 5.8, 4.9);
        ctx.beginPath();
        ctx.arc(s * (length - 5.8), 0, 1.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.beginPath();
        ctx.rect(-length, -side, length * 2, side * 2);
        ctx.clip();
        ctx.beginPath();
        ctx.arc(s * (length - 1.575), 0, 6.75, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeRect(-length, -side, length * 2, side * 2);
    ctx.beginPath();
    ctx.moveTo(0, -side);
    ctx.lineTo(0, side);
    ctx.stroke();
  } else {
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = kind === "rope" ? "#cad4c6" : "#f9fbec";
    for (let x = 0; x <= w; x += kind === "rope" ? 5 : 10) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += kind === "rope" ? 18 : 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshLambertMaterial({
    map,
    side: ground ? T.FrontSide : T.DoubleSide,
    transparent: !ground,
    depthWrite: ground,
    alphaTest: ground ? 0 : 0.085,
  });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, items.length);
  const t = new T.Object3D();
  items.forEach((s, i) => {
    t.position.set(s.x, s.y, s.z);
    t.scale.set(s.w, s.h, 1);
    t.rotation.set(s.pitch ?? 0, s.yaw ?? 0, 0, "YXZ");
    t.updateMatrix();
    mesh.setMatrixAt(i, t.matrix);
  });
  mesh.name = kind;
  mesh.receiveShadow = true;
  root.add(mesh);
}

export function recreation(kit: Kit, material: T.Material) {
  const b = new Pieces();
  const root = new T.Group();
  const net: Stamp[] = [],
    tennis: Stamp[] = [],
    basketball: Stamp[] = [],
    rope: Stamp[] = [];
  for (const p of pitches)
    for (const side of sides) {
      const x = p.x + p.half * side;
      for (const k of sides) {
        b.post(x, 1.23, p.z + k * 3.66, 0.127, 2.46, white);
        b.post(x + 2 * side, 1.18, p.z + k * 3.66, 0.066, 2.36, steel);
        b.box(x + side, 0.046, p.z + k * 3.66, 2.14, 0.091, 0.084, white, F.Steel);
        b.box(
          x + side,
          2.384,
          p.z + k * 3.66,
          2.04,
          0.064,
          0.054,
          white,
          F.Steel,
          0,
          0,
          -side * 0.06,
        );
        net.push({ x: x + side, y: 1.19, z: p.z + k * 3.66, w: 2, h: 2.38 });
      }
      b.put("post", x, 2.44, p.z, 0.122, 7.46, 0.122, white, F.Steel, 0, Math.PI / 2);
      net.push({ x: x + side * 2, y: 1.17, z: p.z, w: 7.34, h: 2.34, yaw: Math.PI / 2 });
      net.push({ x: x + side, y: 2.371, z: p.z, w: 2, h: 7.34, pitch: -Math.PI / 2 });
      for (const k of sides) {
        const z = p.z + k * p.width * 0.5;
        b.post(x, 0.8, z, 0.054, 1.6, white);
        b.box(x + 0.205, 1.39, z, 0.42, 0.32, 0.037, k > 0 ? 0xd63b1d : 0xf5bc28, F.Paint, 0.35);
      }
    }
  for (const { x, z, side } of floodlights) {
    b.put("plinth", x, 0.39, z, 0.63, 0.78, 0.63, trim, F.Stone);
    b.put("cone", x, 8.33, z, 0.39, 16, 0.39, steel, F.Steel);
    for (const dz of [-1, 1]) b.box(x, 16.48 + dz * 0.46, z, 3.42, 0.08, 0.13, steel, F.Steel);
    for (let i = -2; i <= 2; i++)
      for (const row of [-1, 1]) {
        b.box(
          x + i * 0.68,
          16.48 + row * 0.44,
          z,
          0.64,
          0.79,
          0.38,
          0x334443,
          F.Steel,
          side > 0 ? Math.PI : 0,
          0.4,
        );
        b.box(
          x + i * 0.68,
          16.4 + row * 0.44,
          z - side * 0.19,
          0.57,
          0.66,
          0.035,
          0xd2decd,
          F.Lamp,
          side > 0 ? Math.PI : 0,
          0.4,
        );
      }
  }
  for (const c of courts) {
    const { x, z } = c;
    if (c.tennis) {
      tennis.push({ x, y: 0.019, z, w: 32, h: 16, pitch: -Math.PI / 2 });
      rope.push({ x, y: 0.51, z, w: 12.7, h: 0.97, yaw: Math.PI / 2 });
      for (const k of sides) b.post(x, 0.58, z + k * 6.35, 0.13, 1.16, 0x184c44);
      b.box(x, 0.99, z, 0.069, 0.065, 12.68, white);
    } else {
      basketball.push({ x, y: 0.02, z, w: 32, h: 16, pitch: -Math.PI / 2, yaw: Math.PI / 2 });
      for (const side of sides) {
        const edge = z + side * 14.64;
        b.box(x, 1.57, edge, 0.28, 3.14, 0.31, 0x217365, F.Steel);
        b.box(x, 3.12, edge - side * 0.95, 0.21, 0.26, 2.12, steel, F.Steel);
        b.box(x, 3.444, edge - side * 1.9, 1.83, 1.09, 0.12, 0xd9e3d6, F.Steel);
        b.box(x, 3.12, edge - side * 1.98, 0.73, 0.37, 0.036, scarlet);
        b.box(x, 3.13, edge - side * 2.02, 0.64, 0.27, 0.02, white);
        b.put("ring", x, 3.051, edge - side * 2.23, 0.49, 0.059, 0.49, 0xdc4824, F.Steel);
      }
    }
  }
  for (const { x, z } of pools) {
    for (const side of sides) {
      b.box(x, 0.062, z + side * 10, 49.4, 0.16, 0.76, white, F.Stone);
      b.box(x + side * 24, 0.063, z, 0.76, 0.16, 20, white, F.Stone);
      for (let i = 0; i < 8; i++) {
        const lane = z - 8.75 + i * 2.5;
        b.box(x + side * 24.12, 0.313, lane, 0.51, 0.51, 0.57, 0xced6d4);
        b.box(x + side * 24.08, 0.62, lane, 0.72, 0.128, 0.62, 0x4686a4, F.Paint);
      }
    }
    for (let i = 1; i < 8; i++)
      for (let k = -2; k <= 2; k++) {
        b.put(
          "post",
          x + 9.55 * k,
          -0.106,
          z - 10 + i * 2.5,
          0.087,
          9.54,
          0.087,
          Math.abs(k) === 2 ? scarlet : i % 2 ? 0xf8d146 : 0x255e98,
          F.Paint,
          0,
          0,
          Math.PI / 2,
        );
      }
  }
  const built = b.build(kit, material);
  root.add(built.root);
  for (const [items, kind] of [
    [net, "net"],
    [rope, "rope"],
    [tennis, "tennis"],
    [basketball, "basketball"],
  ] as const)
    paintSurface(root, items, kind);
  root.name = "运动场与球场";
  return root;
}
