import { paintRoadMarkings } from "./road-markings";
import { bankGeometry, cutBank } from "./kindergarten-ground";
import { markedLane } from "./kindergarten-bank";
import * as T from "three";
import { grid, gridHeights, steppedPaths } from "./heightmap";
import { tunnelZ } from "./relief";
import { map, isYanwuCourt, type Outline } from "./geography";
import { paving as roads, isFootpath } from "./paving";

// The road paint shares the cut-and-fill triangles with the grass and sand.
// Keep a single colour pass and a single set of vertices even at junctions.
export function groundMap(high: boolean, markDrives = true) {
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
  // The gate and the district use the same map. Waiting for the district
  // to add the markings would upload the entire 4096 × 2176 canvas twice.
  if (markDrives && typeof HTMLCanvasElement !== "undefined" && canvas instanceof HTMLCanvasElement)
    paintRoadMarkings(ctx, high);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = high ? 8 : 2;
  return texture;
}

const tile = 64;

// The two right triangles of a cell have the same projected area. Their
// cross products reduce to one height difference per horizontal axis.
// Accumulate in index order so Float32 rounding matches computeVertexNormals.
function tileNormals(positions: Float32Array, indices: ArrayLike<number>) {
  const { step } = grid;
  const normals = new Float32Array(positions.length);
  function add(k: number, x: number, z: number) {
    normals[k] = normals[k]! + x;
    normals[k + 1] = normals[k + 1]! + step * step;
    normals[k + 2] = normals[k + 2]! + z;
  }
  for (let i = 0; i < indices.length; i += 6) {
    const se = indices[i + 4]! * 3;
    if (se === 0) continue; // The tunnel and bank cuts zero both triangles.
    const nw = indices[i]! * 3;
    const sw = indices[i + 1]! * 3;
    const ne = indices[i + 2]! * 3;
    const north = (positions[nw + 1]! - positions[ne + 1]!) * step;
    const west = (positions[nw + 1]! - positions[sw + 1]!) * step;
    const south = (positions[sw + 1]! - positions[se + 1]!) * step;
    const east = (positions[ne + 1]! - positions[se + 1]!) * step;
    add(nw, north, west);
    add(sw, north, west);
    add(ne, north, west);
    add(sw, south, east);
    add(se, south, east);
    add(ne, south, east);
  }
  return new T.BufferAttribute(normals, 3);
}

// The NE–SW diagonal matches the triangles sampled by terrainHeight.
function tileIndex(dx: number, dz: number) {
  const indices = new Uint16Array(6 * dx * dz);
  let offset = 0;
  for (let r = 0; r < dz; r++)
    for (let c = 0; c < dx; c++) {
      const nw = r * (dx + 1) + c;
      const sw = nw + dx + 1;
      indices[offset++] = nw;
      indices[offset++] = sw;
      indices[offset++] = nw + 1;
      indices[offset++] = sw;
      indices[offset++] = sw + 1;
      indices[offset++] = nw + 1;
    }
  return new T.BufferAttribute(indices, 1);
}

// Tiles with the same dimensions share an index buffer. Only tiles with
// holes need their own copy. Keep the shared buffers local to this scene.
export function* terrainTiles(gate: boolean) {
  const templates = new Map<string, T.BufferAttribute>();
  for (let j = 0; j < grid.rows; j += tile)
    for (let i = 0; i < grid.cols; i += tile) {
      if (gate && (i < 320 || i >= 448 || j < 128 || j >= 256)) continue;
      const dx = Math.min(tile, grid.cols - i),
        dz = Math.min(tile, grid.rows - j);
      const key = dx + "x" + dz;
      if (!templates.has(key)) templates.set(key, tileIndex(dx, dz));
      yield gradeTile(i, j, dx, dz, templates.get(key)!);
    }
}

// Write world coordinates directly, without transforming a flat plane
// before replacing every vertex attribute.
function gradeTile(i: number, j: number, dx: number, dz: number, template: T.BufferAttribute) {
  const { x, z, cols, rows, step } = grid;
  const stride = cols + 1;
  const count = (dx + 1) * (dz + 1);
  const positions = new Float32Array(3 * count);
  const uv = new Float32Array(2 * count);
  let k = 0;
  for (let r = 0; r <= dz; r++) {
    const pz = z + (j + r) * step;
    const row = (j + r) * stride + i;
    for (let c = 0; c <= dx; c++, k++) {
      const px = x + (i + c) * step;
      const height = gridHeights[row + c]!;
      // Maritime cells lie below the sea. Keep the vector shoreline below
      // the grid so a shallow edge never exposes the open ocean on land.
      const offshore = height === 0 && pz > -860 && px < 110 && belowCoast(px, pz);
      const rim = i + c === 0 || j + r === 0 || i + c === cols || j + r === rows;
      positions[k * 3] = px;
      positions[k * 3 + 1] = offshore ? -0.55 : rim ? -0.12 : height - 0.034;
      positions[k * 3 + 2] = pz;
      uv[k * 2] = (i + c) / cols;
      uv[k * 2 + 1] = (j + r) / rows;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  g.setIndex(template);
  for (const edge of [-200, 804]) {
    const c = (edge - x) / step - i;
    if (c < 0 || c >= dx) continue;
    for (let r = 0; r < dz; r++) {
      if (Math.abs(z + (j + r + 0.5) * step - tunnelZ(edge)) > 6) continue;
      const start = 6 * (r * dx + c);
      if (g.index === template) g.setIndex(template.clone());
      g.index!.array.fill(0, start, start + 6);
    }
  }
  cutBank(g, x + i * step, z + j * step, dx, dz);
  g.setAttribute("normal", tileNormals(positions, g.index!.array));
  g.normalizeNormals();
  // Match shading across cells of neighbouring tiles.
  const normal = g.getAttribute("normal");
  const n = new T.Vector3();
  for (let r = 0; r <= dz; r++)
    for (let c = 0; c <= dx; c += r === 0 || r === dz ? 1 : dx) {
      if (i + c === 0 || j + r === 0 || i + c === cols || j + r === rows) continue;
      const v = (r + j) * stride + i + c;
      n.set(
        gridHeights[v - 1]! - gridHeights[v + 1]!,
        2 * step,
        gridHeights[v - stride]! - gridHeights[v + stride]!,
      ).normalize();
      normal.setXYZ(r * (dx + 1) + c, n.x, n.y, n.z);
    }
  return g;
}

export function* gradeTiles(
  scene: T.Scene,
  grass: T.MeshLambertMaterial,
  roadMap: T.CanvasTexture,
  gate: boolean,
) {
  grass.color.set(0xffffff);
  grass.map = roadMap;
  for (const geometry of terrainTiles(gate)) {
    const hill = new T.Mesh(geometry, grass);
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
