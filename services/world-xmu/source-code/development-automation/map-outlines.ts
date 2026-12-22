import { deepStrictEqual } from "node:assert";
import survey from "../frontend-web-ux/src/pages/home/map-survey";
import { expandOutlines, layers } from "../frontend-web-ux/src/pages/home/outline-transfer";

export function packOutlines() {
  const data = structuredClone(survey);
  for (const key of layers)
    for (const row of data[key] as unknown[][]) {
      const path = row.pop() as [number, number][];
      const deltas: number[] = [];
      let x = 0,
        z = 0;
      for (const [a, b] of path) {
        const u = Math.round(a * 10),
          v = Math.round(b * 10);
        deltas.push(u - x, v - z);
        x = u;
        z = v;
      }
      row.push(deltas);
    }
  const packed = JSON.stringify(data);
  // Reject any survey change that this representation cannot preserve.
  deepStrictEqual(expandOutlines(JSON.parse(packed)), survey);
  return packed;
}
