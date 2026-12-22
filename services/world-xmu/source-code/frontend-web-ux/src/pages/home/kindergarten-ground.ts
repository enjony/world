import * as T from "three";
import { bank, edgeOffset, edgeZ } from "./kindergarten-bank";
import { grid, terrainHeight } from "./relief";

// A four-metre cell can straddle two streets roughly ten metres apart
// vertically. Cut out only the affected rectangle from the regular tiles.
export function cutBank(g: T.BufferGeometry, x: number, z: number, cols: number, rows: number) {
  const step = grid.step;
  const beginX = Math.max(0, (bank.west - x) / step),
    endX = Math.min(cols, (bank.east - x) / step);
  const beginZ = Math.max(0, (bank.north - z) / step),
    endZ = Math.min(rows, (bank.south - z) / step);
  if (endX <= beginX || endZ <= beginZ) return;
  // The regular terrain tiles share an index buffer until a cut is made.
  g.setIndex(g.index!.clone());
  for (let r = beginZ; r < endZ; r++) {
    g.index!.array.fill(0, (r * cols + beginX) * 6, (r * cols + endX) * 6);
  }
}

// Separate top and bottom vertices even at the same plan coordinate.
// The unchanged perimeter samples line up with the adjoining coarse grid.
export function bankGeometry() {
  const { x, z, cols, rows, step } = grid;
  const width = bank.east - bank.west;
  const depth = bank.south - bank.north;
  // A cut between rows adds two lip vertices to the depth + 1 samples.
  // Each column then has at most depth + 1 nonzero intervals across both sides.
  const capacity = (width + 1) * (depth + 3);
  const positions = new Float32Array(capacity * 3);
  const uv = new Float32Array(capacity * 2);
  const indices = new Uint16Array(width * (depth + 1) * 6);
  let vertices = 0,
    offset = 0;
  let previous = new Uint16Array(depth + 1);
  let column = new Uint16Array(depth + 1);
  for (const south of [false, true]) {
    for (let px = bank.west; px <= bank.east; px++) {
      const cut = edgeZ(px);
      let priorZ;
      for (let j = bank.north; j <= bank.south; j++) {
        const pz = south ? Math.max(j, cut) : Math.min(j, cut);
        if (priorZ !== pz) {
          const sample = pz === cut ? pz + (south ? edgeOffset : -edgeOffset) : pz;
          positions[vertices * 3] = px;
          positions[vertices * 3 + 1] = terrainHeight(px, sample) - 0.034;
          positions[vertices * 3 + 2] = pz;
          uv[vertices * 2] = (px - x) / (cols * step);
          uv[vertices * 2 + 1] = (pz - z) / (rows * step);
          vertices++;
          priorZ = pz;
        }
        const k = j - bank.north;
        column[k] = vertices - 1;
        if (!k || px === bank.west) continue;
        const nw = previous[k - 1]!,
          ne = column[k - 1]!,
          sw = previous[k]!,
          se = column[k]!;
        if (nw !== sw) {
          indices[offset++] = nw;
          indices[offset++] = sw;
          indices[offset++] = ne;
        }
        if (ne !== se) {
          indices[offset++] = ne;
          indices[offset++] = sw;
          indices[offset++] = se;
        }
      }
      [previous, column] = [column, previous];
    }
  }
  const surface = new T.BufferGeometry();
  surface.setAttribute("position", new T.BufferAttribute(positions.subarray(0, vertices * 3), 3));
  surface.setAttribute("uv", new T.BufferAttribute(uv.subarray(0, vertices * 2), 2));
  surface.setIndex(new T.BufferAttribute(indices.subarray(0, offset), 1));
  surface.computeVertexNormals();
  return surface;
}
