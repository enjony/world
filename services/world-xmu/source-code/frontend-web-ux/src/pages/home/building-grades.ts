import * as T from "three";
import { placeInstances } from "./place-instances";
import binding from "../../../../../data/survey/terrain/buildings.json" with { type: "json" };

// Source GLBs use the full survey in development and offline tools.
// In a release the two independent GLBs each carry just their own rows.
const source = import.meta.env?.PROD ? undefined : binding;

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
    const runs: (number | null)[] | undefined = partial
      ? node.userData.shifts
      : source?.shifts[index];
    if (!runs) throw Error("建筑分组与地形不匹配");
    const matrix = node.instanceMatrix.array;
    const placements: number[] | undefined = partial
      ? node.userData.placements
      : (source?.placements as Record<number, number[]> | undefined)?.[index];
    placeInstances(matrix, node.count, placements);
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
    const bases: number[] | undefined = partial
      ? node.userData.bases
      : (source?.bases as Record<number, number[]> | undefined)?.[index];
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
  if (!partial && group !== source?.shifts.length) throw Error("校园地形缺少建筑");
  return kept;
}
