import * as T from "three";

// Compact only when the displayed models change. The hidden instances
// stay at the end of the same buffers, so changing back costs no rebuild.
// Matrices, tints, material IDs and atlas panel offsets move as a unit.
export function hideOwners(batches: readonly T.Object3D[], hidden: ReadonlySet<number>) {
  for (const batch of batches) {
    if (!(batch instanceof T.InstancedMesh)) continue;
    const attrs = batch.geometry.attributes;
    const ids = attrs.wing ?? attrs.surfaceInfo;
    if (!ids) continue;
    const mask = (i: number) => hidden.has(attrs.wing ? ids.getX(i) : ids.getX(i) >> 4);
    let left = 0,
      right = ids.count - 1;
    if (!hidden.size) {
      batch.count = ids.count;
      continue;
    }
    let buffers: T.BufferAttribute[] | undefined;
    while (left <= right) {
      if (!mask(left)) {
        left++;
        continue;
      }
      if (mask(right)) {
        right--;
        continue;
      }
      buffers ??= [
        batch.instanceMatrix,
        ...(batch.instanceColor ? [batch.instanceColor] : []),
        ...Object.values(attrs).filter(
          (a): a is T.InstancedBufferAttribute => a instanceof T.InstancedBufferAttribute,
        ),
      ];
      for (const { array, itemSize } of buffers) {
        let i = left * itemSize,
          j = right * itemSize;
        for (let k = 0; k < itemSize; k++, i++, j++) {
          const value = array[i]!;
          array[i] = array[j]!;
          array[j] = value;
        }
      }
      left++;
      right--;
    }
    batch.count = left;
    if (buffers) for (const b of buffers) b.needsUpdate = true;
  }
}
