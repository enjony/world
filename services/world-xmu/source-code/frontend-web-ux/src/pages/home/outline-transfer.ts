export const layers = ["roads", "buildings", "water", "fields"] as const;
type PackedMap = Record<(typeof layers)[number], unknown[][]>;

// Each row ends with a path. Accumulate in integer decimetres, then
// convert once per coordinate so no floating point errors accumulate.
export function expandOutlines(data: PackedMap) {
  for (const key of layers)
    for (const row of data[key]) {
      const deltas = row.pop() as number[];
      const points: number[][] = [];
      let x = 0,
        z = 0;
      for (let i = 0; i < deltas.length; i += 2) {
        x += deltas[i]!;
        z += deltas[i + 1]!;
        points.push([x / 10, z / 10]);
      }
      row.push(points);
    }
  return data;
}
