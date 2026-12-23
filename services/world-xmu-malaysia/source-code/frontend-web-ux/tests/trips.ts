import { Guide } from "../src/guide";
import { navigation, type Navigation } from "../src/navigation";
import { bearing, places, type Place } from "../src/places";
import { plantSchedule } from "../src/planting";
import { Explorer, idle } from "../src/player";

// Follow the live arrow with the same controller and contact checks used
// by the browser. Run the guide at 12 Hz under a 60 Hz animation loop.
export async function trip(nav: Navigation, from: Place, to: Place, bike: boolean, interval = 5) {
  const player = new Explorer(nav, true);
  const restored = new Explorer(nav, true);
  player.travel(from.spawn);
  if (bike) player.cycle();
  const name = from.code + " → " + to.code + (bike ? " by bike" : " on foot");
  const messages: string[] = [];
  function fail(reason: string): never {
    throw Error(name + " " + reason + " " + JSON.stringify({ at: player.snapshot(), messages }));
  }
  if (player.ride !== (bike ? "bike" : "walk")) fail("could not start");
  let count = 0,
    frame = 0;
  const guide = new Guide(
    player,
    () => {
      if (guide.searching) count++;
    },
    (s) => messages.push(s),
    () => (frame * 1000) / 60,
  );
  await guide.request(to);
  const length = guide.path?.remaining;
  if (!length) return fail("no route");
  const controls = { ...idle(), forward: 1 };
  let stalled = 0,
    arrived: Place | undefined;
  const deadline = performance.now() + 10000;
  while (guide.target && player.moved < length * 1.25 + 9) {
    while (guide.searching) {
      if (performance.now() > deadline) fail("planner timed out");
      await Bun.sleep(1);
    }
    if (!guide.path) fail("lost the route");
    const last = player.moved;
    player.look(bearing(player, guide.path.next) - player.yaw, 0);
    for (let i = 0; i < interval; i++) {
      player.update(controls, 1 / 60);
      frame++;
    }
    if (!restored.restore(player.snapshot())) fail("snapshot cannot be reopened");
    stalled = player.moved - last < 0.001 ? stalled + interval : 0;
    if (stalled > 120) fail("blocked for two seconds");
    arrived = guide.update();
  }
  if (arrived !== to || messages.at(-1) !== "已到达 · " + to.name) fail("did not arrive");
  return { distance: player.moved, replans: count - 1 };
}

if (import.meta.main) {
  const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
  const nav = navigation(plantSchedule(plan).obstacles);
  const counts = { walk: 0, bike: 0, replans: 0, longest: 0 };
  const errors: string[] = [];
  for (const from of places) {
    for (const to of places)
      if (from !== to)
        for (const mode of ["walk", "bike"] as const) {
          try {
            const { distance, replans } = await trip(nav, from, to, mode === "bike");
            counts[mode]++;
            counts.longest = Math.max(distance, counts.longest);
            counts.replans += replans;
          } catch (e) {
            errors.push(String(e));
            console.error(e);
          }
        }
    console.log(from.code, JSON.stringify(counts));
  }
  const expected = places.length * (places.length - 1);
  if (errors.length || counts.walk !== expected || counts.bike !== expected)
    throw Error(errors.length + " failures");
  console.log("Arrived", counts.walk + counts.bike, "of", expected * 2);
}
