import { map, distanceToSegment, type Outline, type Pair } from "./geography";
import { dockPoint } from "./training-dock";
import mooring from "./mooring.json" with { type: "json" };

// The mapped west bank stops at the dam and at the upper fork. The walking
// film and drone show the missing continuation behind the boathouse. The
// connecting bends follow the model bank, not a surveyed centreline.
const west = map.roads.find(([id]) => id === 152570609)![3];
export const raised = mooring.walk.stations.map(([u, v]): Pair => {
  const { x, z } = dockPoint(u!, v!);
  return [x, z];
});
export const damWalk: Outline = [
  west[69]!,
  [-101, -355.65],
  [-91, -355.65],
  [-85, -353.9],
  [-79, -348.7],
  [-73.42, -339.77],
  [-66.32, -332.48],
  [-62.26, -328.63],
  [-53.8, -326.6],
  [-44.05, -324.67],
  [-37.5, -322.51],
  [-23, -317.5],
  [-12.5, -313.9],
  [-3.7, -304.7],
  [7.3, -297],
  [19, -289.6],
  [29.6, -283.2],
  [37.5, -277.9],
  [52.85, -268.2],
  [67.04, -261.63],
  [80.92, -258.22],
  [93, -256.58],
  [98, -255.89],
  [101, -257.9],
  [103.5, -270.2],
  [109.8, -284.2],
  [112.5, -293.3],
  [112.1, -300.3],
  [107, -310.5],
  [102.3, -316.2],
  [98.4, -318.7],
  // Meet the two end faces of the raised section squarely.
  [95.11115, -317.21],
  raised[0]!,
];
export const upperWalk: Outline = [
  raised.at(-1)!,
  [69.15, -352.86945],
  [64.6, -356.5],
  [56.4, -360.3],
  [50.2, -360.5],
  [42.1, -356.8],
  [32.5, -357.1],
  [22.8, -360],
  [17, -367],
  [11.1, -374],
  [-3, -377.7],
  // Pass inland around the raised stone plinth of the lake pavilion.
  [-2.55, -383.85],
  [-2.14, -390.3],
  [-2.64, -395.7],
  [-4.2, -400.9],
  [-6.8, -405.6],
  [-9.5, -416.9],
  [-10, -426.3],
  [-15.3, -434.6],
  [-18.7, -444.3],
  [-12.2, -451.0],
  [-9.8, -464.3],
  [-5, -469.2],
  [2.1, -473.2],
  [6.7, -478.2],
  [12.9, -490.7],
  [10.8, -501.5],
  [4.4, -508.8],
  [-2, -515.3],
  [-4, -523.6],
  [-10.5, -533.6],
  [-17, -545.7],
  [-22.7, -549.8],
  [-29.2, -548.8],
  [-40.2, -558.6],
  [-49, -570.4],
  [-55.1, -581.0],
  [-59.1, -597.9],
  [-66.6, -604.5],
  [-75.9, -612.6],
  [-84.7, -617.5],
  [-89.9, -634.7],
  [-96.9, -642],
  [-94, -657],
  [-91.1, -664.2],
  west[0]!,
];
export const reservoirLink: Outline = [...damWalk.slice(0, -1), ...raised, ...upperWalk.slice(1)];
export const reservoirCircuit: Outline = [...reservoirLink, ...west.slice(1, 70)];

export function nearReservoirLink(x: number, z: number, margin: number) {
  if (x < -110 - margin || x > 113 + margin || z < -669 - margin || z > -255 + margin) return false;
  return reservoirLink.some(
    (p, i) => i > 0 && distanceToSegment(x, z, reservoirLink[i - 1]!, p) < margin,
  );
}

// Use the full paved width plus a margin for leaning trunks. Timber
// benches and the stairs are separate, deliberately placed structures.
export function onLakeWalk(x: number, z: number, margin = 2.1) {
  if (x < -136 - margin || x > 113 + margin || z < -681 - margin || z > -255 + margin) return false;
  return reservoirCircuit.some(
    (p, i) => i > 0 && distanceToSegment(x, z, reservoirCircuit[i - 1]!, p) < margin,
  );
}
