import { advanceRoute, footpath, lengthOf } from "../src/footpath";
import { navigation, type Tree } from "../src/navigation";
import { Explorer, idle } from "../src/player";
import { bearing, composition, findPlace, places, route, type Place } from "../src/places";
import { hillPath } from "../src/hill";
import { distance } from "../src/survey";

// Exercise the real generated tree layout on each device tier. Every path
// starts at an actual stop. Advance the player with the fixed-step movement
// controller and check every metre of the result against the built environment.
export async function checkRoutes(trees: Tree[]) {
  const nav = navigation(trees);
  const failures: string[] = [];
  const results = [];
  let hillLength = 0;
  for (let i = 1; i < hillPath.length; i++) {
    const a = hillPath[i - 1]!,
      b = hillPath[i]!;
    hillLength += distance(a, b);
    for (let j = 0; j <= 10; j++) {
      const x = a.x + ((b.x - a.x) * j) / 10,
        z = a.z + ((b.z - a.z) * j) / 10;
      if (!nav.walk(x, z, 1.5)) failures.push("Trail " + i + " at " + x + "," + z);
    }
  }
  const gate = findPlace("gate")!;
  const legs: [Place, Place][] = [];
  for (const to of places) if (to !== gate) legs.push([gate, to]);
  for (const [i, from] of route.entries()) {
    const to = route[(i + 1) % route.length]!;
    legs.push([from, to], [to, from]);
  }
  for (const [from, to] of legs) {
    const key = from.code + " → " + to.code,
      player = new Explorer(nav, true);
    player.travel(from.spawn);
    const start = performance.now();
    const line = await footpath(nav, player, to.spawn);
    if (!line) {
      failures.push(key + " failed to plan");
      continue;
    }
    const ms = performance.now() - start;
    const input = { ...idle(), forward: 1 };
    const length = lengthOf(line);
    let budget = Math.ceil(length * 40) + 180;
    for (const target of line.slice(1)) {
      while (distance(player, target) > 0.28 && budget > 0) {
        player.look(bearing(player, target) - player.yaw, 0);
        player.update(input, 1 / 60);
        budget--;
      }
      if (budget <= 0) {
        failures.push(
          key + " blocked at " + player.x + "," + player.z + " via " + JSON.stringify(line),
        );
        break;
      }
    }
    results.push({
      key,
      ms,
      metres: length,
      steps: line.length,
      error: distance(player, to.spawn),
    });
  }
  // The live arrow may skip a corner when the next one comes into view.
  // Follow it at the HUD's refresh interval with real acceleration and inertia.
  // Verify both the initial line above and what a player actually sees below.
  const guided = [];
  for (const bike of [false, true])
    for (const [from, to] of legs) {
      const player = new Explorer(nav, true);
      player.travel(from.spawn);
      if (bike) player.cycle();
      const key = (bike ? "ride " : "walk ") + from.code + " → " + to.code;
      let points = await footpath(nav, player, to.spawn, undefined, bike);
      if (!points) {
        failures.push(key + " no plan");
        continue;
      }
      const length = lengthOf(points);
      const input = { ...idle(), forward: 1 };
      let budget = Math.ceil(length * 3) + 100;
      const arrived = () =>
        route.includes(to) ? !composition(to, player).remaining : distance(player, to.spawn) < 2.65;
      while (!arrived() && budget-- > 0) {
        const next = points[1]!;
        player.look(bearing(player, next) - player.yaw, 0);
        for (let j = 0; j < 5; j++) player.update(input, 1 / 60);
        if (arrived()) break;
        const updated = advanceRoute(nav, player, points, bike);
        if (!updated || player.moved > length * 1.17 + 8) break;
        points = updated.points;
      }
      if (!arrived())
        failures.push(
          key +
            " stopped at " +
            player.x +
            "," +
            player.z +
            " via " +
            JSON.stringify(points.slice(0, 3)),
        );
      guided.push({ key, planned: length, travelled: player.moved, arrived: arrived() });
    }
  const report = { treeCount: trees.length, hillLength, results, guided, failures };
  return report;
}
