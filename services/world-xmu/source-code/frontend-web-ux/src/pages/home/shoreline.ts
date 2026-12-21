import mooring from "./mooring.json" with { type: "json" };

type Pair = [number, number];
type WaterRing = [number, Pair[]];

// Replace only the spurious spur at the inlet. The two surveys used by the
// game and Blender have different simplifications, so match the endpoints.
export function shoreline([id, ring]: WaterRing): WaterRing {
  if (id !== 152570681) return [id, ring];
  const bank = mooring.eastBank as Pair[];
  const index = ([x, z]: Pair) => ring.findIndex(([a, b]) => a === x && b === z);
  const start = index(bank[0]!);
  const end = index(bank[bank.length - 1]!);
  if (start < 0 || end <= start) throw Error("Missing east bank tie points");
  return [id, [...ring.slice(0, start), ...bank, ...ring.slice(end + 1)]];
}
