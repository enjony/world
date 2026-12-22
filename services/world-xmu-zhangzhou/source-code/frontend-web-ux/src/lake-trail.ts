import { crossings } from "./crossings";
import { placeFor } from "./places";
import { local, type Point } from "./survey";

type Stop = Point & { name: string; completed: number; exit: boolean; radius: number };
const route: Stop[] = [];

// Start on the outer western bank and alternate shores on the timber walks.
// Each pair of gates keeps the visitor on the intended side of the channel.
for (const [number, sign] of [
  [5, 1],
  [4, -1],
  [3, 1],
  [2, -1],
  [0, 1],
  [1, 1],
] as const) {
  const span = crossings[number]!;
  const done = Math.floor(route.length / 2);
  if (done === 5) route.push({ ...placeFor("lotus")!, completed: 5, exit: false, radius: 4.5 });
  const at = sign * (span.length * 0.5 + 1.2);
  route.push({
    ...local(span, -at, 0),
    name: span.label + "桥头",
    completed: done,
    exit: false,
    radius: 1.06,
  });
  route.push({
    ...local(span, at, 0),
    name: span.label + "对岸",
    completed: done + 1,
    exit: true,
    radius: 1.18,
  });
}
export const lakeTrail: readonly Stop[] = route;
export const trailStart = {
  ...local(crossings[5]!, -crossings[5]!.length / 2 - 3.4, 0),
  yaw: Math.PI / 2 - crossings[5]!.yaw,
  pitch: -0.025,
};
