import * as T from "three";
import { grid, graded, terrainHeight, tunnelZ } from "./relief";
import { map } from "./geography";

// Drape a vector road layer onto the very same triangles as the ground.
// This keeps curved shoulders and junctions flush, including the switchback.
export function grades(scene: T.Scene, grass: T.Material, high: boolean) {
  const { x, z, cols, rows, step } = grid;
  const w = cols * step,
    d = rows * step;
  const g = new T.PlaneGeometry(w, d, cols, rows)
    .rotateX(-Math.PI / 2)
    .translate(x + w / 2, 0, z + d / 2);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  // Remove the two vertical end faces across the lower foot tunnel.
  const index = g.index!;
  for (const i of [(-200 - x) / step, (804 - x) / step]) {
    for (let j = 0; j < rows; j++) {
      if (Math.abs(z + (j + 0.5) * step - tunnelZ(x + i * step)) > 6) continue;
      const offset = 6 * (j * cols + i);
      for (let n = 0; n < 6; n++) index.setX(offset + n, 0);
    }
  }
  g.computeVertexNormals();
  const hill = new T.Mesh(g, grass);
  hill.position.y = -0.058;
  hill.receiveShadow = true;
  hill.userData.ground = true;
  scene.add(hill);
  const canvas = document.createElement("canvas");
  const px = high ? 2 : 1;
  canvas.width = w * px;
  canvas.height = d * px;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(px, px);
  ctx.translate(-x, -z);
  ctx.lineJoin = ctx.lineCap = "round";
  for (const layer of [0, 1, 2]) {
    for (const [id, width, , path] of map.roads) {
      if (!graded.has(id)) continue;
      ctx.beginPath();
      for (const [a, b] of path) ctx.lineTo(a, b);
      ctx.setLineDash([]);
      if (layer === 0) {
        ctx.lineWidth = width + 1.6;
        ctx.strokeStyle = "#c3b69f";
      } else if (layer === 1) {
        ctx.lineWidth = width;
        ctx.strokeStyle = width < 4 ? "#ad9772" : "#676866";
      } else {
        if (width < 8) continue;
        ctx.lineWidth = 0.2;
        ctx.strokeStyle = "#ffe2a0";
        ctx.setLineDash([3, 4]);
      }
      ctx.stroke();
    }
  }
  const image = new T.CanvasTexture(canvas);
  image.colorSpace = T.SRGBColorSpace;
  image.anisotropy = 4;
  const pavement = new T.Mesh(g, new T.MeshLambertMaterial({ map: image, alphaTest: 0.42 }));
  pavement.position.y = 0.002;
  pavement.receiveShadow = true;
  pavement.userData.ground = true;
  scene.add(pavement);
}
