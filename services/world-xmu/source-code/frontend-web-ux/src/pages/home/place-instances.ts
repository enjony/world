// Sparse runs in the original Blender order. Move the basis and centre of
// every window, balcony and wall as a single rigid lot before compaction.
// The offline footing pass uses the very same float32 matrix operations.
export function placeInstances(
  matrix: { [index: number]: number },
  count: number,
  runs?: readonly number[],
) {
  if (!runs) return;
  if (runs.length % 6) throw Error("建筑平面变换缺少参数");
  let previous = 0;
  for (let k = 0; k < runs.length; k += 6) {
    const start = runs[k]!,
      end = start + runs[k + 1]!,
      dx = runs[k + 2]!,
      dz = runs[k + 3]!,
      cos = runs[k + 4]!,
      sin = runs[k + 5]!;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < previous ||
      end > count ||
      start >= end ||
      !Number.isFinite(dx + dz + cos + sin) ||
      Math.abs(cos * cos + sin * sin - 1) > 1e-6
    )
      throw Error("建筑平面位置与模型不匹配");
    previous = end;
    for (let i = start * 16; i < end * 16; i += 16) {
      if (sin !== 0 || cos !== 1)
        for (let j = i; j < i + 12; j += 4) {
          const a = matrix[j]!,
            b = matrix[j + 2]!;
          matrix[j] = a * cos + b * sin;
          matrix[j + 2] = b * cos - a * sin;
        }
      const x = matrix[i + 12]!,
        z = matrix[i + 14]!;
      matrix[i + 12] = x * cos + z * sin + dx;
      matrix[i + 14] = z * cos - x * sin + dz;
    }
  }
}
