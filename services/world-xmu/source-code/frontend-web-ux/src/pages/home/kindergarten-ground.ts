import * as T from "three";
import { bank, edgeOffset, edgeZ } from "./kindergarten-bank";
import { grid, terrainHeight } from "./relief";

// A four-metre cell can straddle two streets roughly ten metres apart
// vertically. Cut out only the affected rectangle from the regular tiles.
export function cutBank(g: T.PlaneGeometry, x: number, z: number, cols: number, rows: number) {
  const step = grid.step;
  const beginX = Math.max(0, (bank.west - x) / step),
    endX = Math.min(cols, (bank.east - x) / step);
  const beginZ = Math.max(0, (bank.north - z) / step),
    endZ = Math.min(rows, (bank.south - z) / step);
  if (endX <= beginX || endZ <= beginZ) return;
  for (let r = beginZ; r < endZ; r++) {
    g.index!.array.fill(0, (r * cols + beginX) * 6, (r * cols + endX) * 6);
  }
}

// Separate top and bottom vertices even at the same plan coordinate.
// The unchanged perimeter samples line up with the adjoining coarse grid.
export function bankGeometry() {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const { x, z, cols, rows, step } = grid;
  for (const south of [false, true]) {
    let previous: number[] = [];
    for (let px = bank.west; px <= bank.east; px++) {
      const cut = edgeZ(px);
      const column: number[] = [];
      let priorZ;
      for (let j = bank.north; j <= bank.south; j++) {
        const pz = south ? Math.max(j, cut) : Math.min(j, cut);
        if (priorZ !== pz) {
          const sample = pz === cut ? pz + (south ? edgeOffset : -edgeOffset) : pz;
          positions.push(px, terrainHeight(px, sample) - 0.034, pz);
          uv.push((px - x) / (cols * step), (pz - z) / (rows * step));
          priorZ = pz;
        }
        const k = column.length;
        column.push(positions.length / 3 - 1);
        if (!k || !previous.length) continue;
        const nw = previous[k - 1]!,
          ne = column[k - 1]!,
          sw = previous[k]!,
          se = column[k]!;
        if (nw !== sw) indices.push(nw, sw, ne);
        if (ne !== se) indices.push(ne, sw, se);
      }
      previous = column;
    }
  }
  const surface = new T.BufferGeometry();
  surface.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  surface.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  return surface;
}
