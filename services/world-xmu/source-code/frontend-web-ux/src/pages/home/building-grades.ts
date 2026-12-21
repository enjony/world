import * as T from "three";
import binding from "../../../../../data/survey/terrain/buildings.json" with { type: "json" };
import { map } from "./geography";
import { terrainHeight } from "./relief";

// A facade, its shell and all its fittings move as a unit. Extend only the
// underground part of each extruded shell on the downhill side. Keep its
// original roof elevation relative to the entrance landing.
function foundationLevels() {
  const levels = new Map<string, number>();
  for (const [id, , outline] of map.buildings) {
    let low = Infinity,
      a = outline.at(-1)!;
    for (const b of outline) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1];
      const count = Math.max(1, Math.ceil(Math.hypot(dx, dz)));
      for (let i = 0; i < count; i++)
        low = Math.min(low, terrainHeight(a[0] + (dx * i) / count, a[1] + (dz * i) / count));
      a = b;
    }
    levels.set("OSM " + id, low - 0.55);
  }
  return levels;
}

// Same verified order as the Blender export, including the compressed path.
// A null run delegates its geometry to a new terrain-dependent runtime mesh.
// Compact the instance and colour buffers together before indexing the roofs.
export function gradeBuildings(scene: T.Group, partial = false) {
  const levels = foundationLevels();
  let group = 0,
    kept = 0;
  scene.traverse((node) => {
    if (!(node instanceof T.InstancedMesh)) return;
    const index = partial ? node.userData.surveyGroup : group;
    group++;
    const runs = binding.shifts[index];
    if (!runs) throw Error("建筑分组与地形不匹配");
    const matrix = node.instanceMatrix.array;
    const moves = (binding.translations as Record<number, number[]>)[index];
    if (moves) {
      for (let k = 0; k < moves.length; k += 4) {
        const start = moves[k]!,
          end = start + moves[k + 1]!;
        if (start < 0 || end > node.count) throw Error("建筑平面位置与模型不匹配");
        for (let j = start; j < end; j++) {
          const p = j * 16 + 12;
          matrix[p] = matrix[p]! + moves[k + 2]!;
          matrix[p + 2] = matrix[p + 2]! + moves[k + 3]!;
        }
      }
    }
    const colors = node.instanceColor?.array;
    const low = levels.get(node.userData.kind);
    let read = 0,
      write = 0;
    for (let k = 0; k < runs.length; k += 2) {
      const n = runs[k]!,
        mm = runs[k + 1];
      if (!n || mm === undefined || read + n > node.count) throw Error("建筑高程序列损坏");
      if (mm !== null) {
        if (write !== read) {
          matrix.copyWithin(write * 16, read * 16, (read + n) * 16);
          colors?.copyWithin(write * 3, read * 3, (read + n) * 3);
        }
        for (let j = write; j < write + n; j++) {
          const p = j * 16 + 13;
          const base = matrix[p]! + mm / 1000;
          matrix[p] = base;
          if (low !== undefined && base > low) {
            const geo = node.geometry;
            if (!geo.boundingBox) geo.computeBoundingBox();
            const height = geo.boundingBox.max.y;
            if (height > 0) {
              matrix[p - 8] = matrix[p - 8]! + (base - low) / height;
              matrix[p] = low;
            }
          }
        }
        write += n;
      }
      read += n;
    }
    if (read !== node.count) throw Error("建筑实例与地形不匹配");
    node.count = write;
    node.boundingBox = node.boundingSphere = null;
    node.instanceMatrix.needsUpdate = true;
    if (node.instanceColor) node.instanceColor.needsUpdate = true;
    kept += write;
  });
  if (!partial && group !== binding.shifts.length) throw Error("校园地形缺少建筑");
  return kept;
}
