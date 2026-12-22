import * as T from "three";
import type { Outline } from "./geography";

// Surveyed one-way carriageways of Huandao Road and Yanwu Bridge. The deck
// outline passed in here already includes the Baicheng headwall correction.
const viaduct = new Set([
  152446094, 152446096, 1551188283, 177861871, 1551188281, 1551188286, 1551188288, 127162288,
  177433002, 1551188289, 127162259, 1551188280,
]);

function asphalt() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  for (const edge of [0, 256]) {
    const base = ctx.createLinearGradient(edge, 0, edge + 256, 0);
    base.addColorStop(0, "#383f49");
    base.addColorStop(0.08, "#505864");
    base.addColorStop(0.25, "#46505e");
    base.addColorStop(0.5, "#545d69");
    base.addColorStop(0.75, "#46505e");
    base.addColorStop(0.92, "#505864");
    base.addColorStop(1, "#383f49");
    ctx.fillStyle = base;
    ctx.fillRect(edge, 0, 256, 256);
    ctx.fillStyle = "#f4bc57";
    ctx.fillRect(edge + 10, 0, 6, 256);
    ctx.fillStyle = "#f0efe2";
    ctx.fillRect(edge + 240, 0, 6, 256);
    if (!edge) ctx.fillRect(edge + 125, 54, 6, 105);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// A single two-triangle strip per span, with shared mitred joints and
// continuous dash spacing along each carriageway. No collision or shadows
// are cast by this thin wearing surface.
export class CoastalAsphalt {
  private xyz: number[] = [];
  private uv: number[] = [];
  private triangles: number[] = [];
  add(id: number, width: number, line: Outline, deck: number) {
    if (!viaduct.has(id) || line.length < 2) return;
    const top = deck + 0.686;
    const r = width * 0.5 - 0.31;
    const off = id === 1551188289 ? 0.5 : 0;
    const start = this.xyz.length / 3;
    let s = 0;
    const normals = line.slice(1).map(([x, z], i) => {
      const dx = x - line[i]![0],
        dz = z - line[i]![1];
      const length = Math.hypot(dx, dz);
      return { x: -dz / length, z: dx / length, length };
    });
    for (let k = 0; k < line.length; k++) {
      const [x, z] = line[k]!;
      const a = normals[Math.max(0, k - 1)]!,
        b = normals[Math.min(k, normals.length - 1)]!;
      const scale = r / (1 + a.x * b.x + a.z * b.z);
      if (k) s += a.length;
      for (const side of [-1, 1]) {
        this.xyz.push(x + (a.x + b.x) * scale * side, top, z + (a.z + b.z) * scale * side);
        this.uv.push(off + (side < 0 ? 0.003 : 0.497), s / 9);
      }
      if (!k) continue;
      const v = start + 2 * k;
      this.triangles.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
    return top;
  }
  finish(scene: T.Scene) {
    if (!this.triangles.length) return;
    const g = new T.BufferGeometry();
    g.setIndex(this.triangles);
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const mesh = new T.Mesh(
      g,
      new T.MeshLambertMaterial({
        map: asphalt(),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    mesh.receiveShadow = mesh.userData.ground = true;
    scene.add(mesh);
    return mesh;
  }
}
