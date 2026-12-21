import * as T from "three";
import binding from "../../../../../data/survey/terrain/buildings.json" with { type: "json" };

// Same verified order as the Blender export, including the compressed path.
// A null run delegates its geometry to a new terrain-dependent runtime mesh.
// Compact the instance and colour buffers together before indexing the roofs.
export function gradeBuildings(scene: T.Group, partial = false) {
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
          matrix[p] = matrix[p]! + mm / 1000;
        }
        write += n;
      }
      read += n;
    }
    if (read !== node.count) throw Error("建筑实例与地形不匹配");
    // Preserve the top plane exactly, including profiles extruded from
    // y=0 and boxes centred at y=0. Horizontal bearings never move.
    const bases = (binding.bases as Record<number, number[]>)[index];
    if (bases) {
      const geometry = node.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      const height = max.y - min.y;
      let previous = 0;
      for (let k = 0; k < bases.length; k += 3) {
        const start = bases[k]!,
          end = start + bases[k + 1]!,
          extra = bases[k + 2]! / 10;
        if (!(height > 0 && start >= previous && end > start && end <= write && extra > 0))
          throw Error("建筑基础与模型不匹配");
        const scale = extra / height;
        for (let i = start; i < end; i++) {
          const p = 16 * i;
          matrix[p + 5] = matrix[p + 5]! + scale;
          matrix[p + 13] = matrix[p + 13]! - scale * max.y;
        }
        previous = end;
      }
    }
    node.count = write;
    node.boundingBox = node.boundingSphere = null;
    node.instanceMatrix.needsUpdate = true;
    if (node.instanceColor) node.instanceColor.needsUpdate = true;
    kept += write;
  });
  if (!partial && group !== binding.shifts.length) throw Error("校园地形缺少建筑");
  return kept;
}
