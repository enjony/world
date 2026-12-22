import { bankGeometry, cutBank } from "./kindergarten-ground";
import { markedLane } from "./kindergarten-bank";
import * as T from "three";
import { grid, gridHeights, steppedPaths } from "./heightmap";
import { tunnelZ } from "./relief";
import { map, isYanwuCourt, type Outline } from "./geography";
import { paving as roads, isFootpath } from "./paving";

// The road paint shares the cut-and-fill triangles with the grass and sand.
// Keep a single colour pass and a single set of vertices even at junctions.
function groundMap(high: boolean) {
  const { x, z, cols, rows, step } = grid;
  const canvas = document.createElement("canvas");
  const px = high ? 1 : 0.5;
  canvas.width = cols * step * px;
  canvas.height = rows * step * px;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#839b52";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(px, px);
  ctx.translate(-x, -z);
  function path(points: Outline, centerline = 0) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [a, b] = points[i]!;
      if (centerline && i && markedLane(centerline, (points[i - 1]![0] + a) / 2)) ctx.moveTo(a, b);
      else ctx.lineTo(a, b);
    }
  }
  ctx.fillStyle = "#cfb487";
  for (const p of map.sand) {
    path(p);
    ctx.fill();
  }
  for (const [id, p] of map.fields) {
    ctx.fillStyle = isYanwuCourt(id) ? "#387392" : "#49783b";
    path(p);
    ctx.fill();
  }
  ctx.lineJoin = ctx.lineCap = "round";
  for (const layer of [0, 1, 2])
    for (const [id, w, bridge, p] of roads) {
      if (bridge || id === 151338217) continue;
      const walk = isFootpath(id, w);
      if (layer === 2 && (w < 8 || id < 0)) continue;
      path(p, layer === 2 ? id : 0);
      ctx.setLineDash([]);
      if (layer === 0) {
        ctx.strokeStyle = walk ? "#d5c5a2" : "#c6b89d";
        ctx.lineWidth = w + (walk ? 1 : 2);
      } else if (layer === 1) {
        ctx.strokeStyle = walk
          ? steppedPaths.has(id)
            ? "#ada494"
            : "#d5c4a2"
          : id < -200
            ? "#88857e"
            : "#696d70";
        ctx.lineWidth = w;
      } else {
        ctx.strokeStyle = "#f9d887";
        ctx.lineWidth = high ? 0.34 : 0.55;
        ctx.setLineDash([3, 3]);
      }
      ctx.stroke();
    }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = high ? 8 : 2;
  return texture;
}

// Extend the edges to the lower surrounding land outside the walkable area.
// All interior vertices, including edges shared between tiles, come from the
// same array as terrainHeight. The split runs NE–SW, also at tablet quality.
export function* gradeTiles(
  scene: T.Scene,
  grass: T.MeshLambertMaterial,
  high: boolean,
  gate: boolean,
) {
  const { x, z, cols, rows, step } = grid;
  const w = cols * step,
    d = rows * step;
  grass.color.set(0xffffff);
  grass.map = groundMap(high);
  const stride = cols + 1;
  const tile = 64;
  for (let j = 0; j < rows; j += tile)
    for (let i = 0; i < cols; i += tile) {
      if (gate && (i < 320 || i >= 448 || j < 128 || j >= 256)) continue;
      const dx = Math.min(tile, cols - i),
        dz = Math.min(tile, rows - j);
      const g = new T.PlaneGeometry(dx * step, dz * step, dx, dz)
        .rotateX(-Math.PI / 2)
        .translate(x + (i + dx / 2) * step, 0, z + (j + dz / 2) * step);
      const pos = g.getAttribute("position"),
        uv = g.getAttribute("uv");
      for (let r = 0; r <= dz; r++)
        for (let c = 0; c <= dx; c++) {
          const k = r * (dx + 1) + c;
          const v = (r + j) * stride + c + i;
          const px = pos.getX(k),
            pz = pos.getZ(k);
          // Maritime cells lie below the sea. Keep the vector shoreline below
          // the grid so a shallow edge never exposes the open ocean on land.
          const offshore = gridHeights[v] === 0 && pz > -860 && px < 110 && belowCoast(px, pz);
          const rim = i + c === 0 || j + r === 0 || i + c === cols || j + r === rows;
          pos.setY(k, offshore ? -0.55 : rim ? -0.12 : gridHeights[v]! - 0.034);
          uv.setXY(k, (px - x) / w, (pz - z) / d);
        }
      const index = g.index!;
      for (const edge of [-200, 804]) {
        const c = (edge - x) / step - i;
        if (c < 0 || c >= dx) continue;
        for (let r = 0; r < dz; r++) {
          if (Math.abs(z + (j + r + 0.5) * step - tunnelZ(edge)) > 6) continue;
          const offset = 6 * (r * dx + c);
          for (let n = 0; n < 6; n++) index.setX(offset + n, 0);
        }
      }
      cutBank(g, x + i * step, z + j * step, dx, dz);
      g.computeVertexNormals();
      // Match shading across cells of neighbouring tiles.
      const normal = g.getAttribute("normal");
      const n = new T.Vector3();
      for (let r = 0; r <= dz; r++)
        for (let c = 0; c <= dx; c++) {
          if (c !== 0 && r !== 0 && c !== dx && r !== dz) continue;
          const v = (r + j) * stride + i + c;
          if (i + c === 0 || j + r === 0 || i + c === cols || j + r === rows) continue;
          n.set(
            gridHeights[v - 1]! - gridHeights[v + 1]!,
            2 * step,
            gridHeights[v - stride]! - gridHeights[v + stride]!,
          ).normalize();
          normal.setXYZ(r * (dx + 1) + c, n.x, n.y, n.z);
        }
      const hill = new T.Mesh(g, grass);
      hill.receiveShadow = true;
      hill.userData.ground = true;
      scene.add(hill);
      yield;
    }
  if (gate) return;
  const bank = new T.Mesh(bankGeometry(), grass);
  bank.receiveShadow = bank.userData.ground = true;
  scene.add(bank);
}

// The mapped south shore is monotone from the western seawall to Hulishan.
const coast = map.land.slice(0, -4);
function belowCoast(x: number, z: number) {
  let lo = 0,
    hi = coast.length - 1;
  if (x < coast[0]![0]) return z > coast[0]![1];
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (coast[mid]![0] < x) lo = mid;
    else hi = mid;
  }
  const [a, b] = coast[lo]!,
    [u, v] = coast[hi]!;
  return z > b + ((v - b) * (x - a)) / (u - a);
}
