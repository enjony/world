import { tracks } from "./track-plan";
import type { Game, Point } from "./game";
import { distanceToSegment, inside, map } from "./geography";
import { surfaceHeight } from "./paving";
import { dockHeight } from "./training-dock";
import type { Bus } from "./transit-fleet";

const coast = map.land.slice(0, -4);
const unit = (v: number) => Math.max(0, Math.min(1, v));

// Skip the inland edges that close the land polygon. A north/south fade
// alone would put breaking surf behind the hills in the east of the map.
export function wash(x: number, z: number, height: number) {
  let separation = 92;
  for (let i = 1; i < coast.length; i++) {
    const a = coast[i - 1]!,
      b = coast[i]!;
    if (x > Math.max(a[0], b[0]) + separation || x < Math.min(a[0], b[0]) - separation) continue;
    separation = Math.min(separation, distanceToSegment(x, z, a, b));
  }
  return unit(1 - Math.hypot(separation, Math.max(0, height)) / 92) ** 2;
}

export function footing(game: Game) {
  const { x, z } = game.player;
  const support = game.footSupport;
  if (support?.floor) return support.deck.count ? "paving" : "inside";
  if (support || game.onRoof || game.onBridge || game.underground) return "paving";
  if (dockHeight(x, z) !== undefined) return "deck";
  for (const track of tracks) {
    const ground = track.ground(x, z);
    if (ground) return ground;
  }
  const surface = surfaceHeight(x, z);
  if (surface === -0.04 && map.sand.some((ring) => inside(ring, x, z))) return "sand";
  if (surface === -0.062) return "grass";
  return "paving";
}

export const steps = {
  // Heel resonance, toe scrape cutoff, tail and relative loudness.
  inside: [161, 1860, 0.138, 0.85],
  paving: [139, 2500, 0.092, 1],
  deck: [186, 1700, 0.147, 1.05],
  sand: [83, 3820, 0.158, 0.47],
  track: [112, 1320, 0.105, 0.88],
  grass: [96, 2960, 0.115, 0.56],
} as const;

export function passingBus(listener: Point, height: number, view: number, fleet: readonly Bus[]) {
  let nearest = 36;
  let pan = 0;
  let speed = 0;
  let approach = 0;
  for (const bus of fleet) {
    if (bus.away) continue;
    const { x, z, y, dx, dz } = bus.pose;
    const u = x - listener.x,
      v = z - listener.z;
    if (Math.abs(u) > nearest || Math.abs(v) > nearest || Math.abs(y - height) > 5) continue;
    const distance = Math.hypot(u, v, y - height);
    if (distance >= nearest) continue;
    nearest = distance;
    pan = (u * Math.cos(view) + v * Math.sin(view)) / Math.max(2, distance);
    speed = bus.speed;
    approach = (-(u * dx + v * dz) * speed) / Math.max(2, distance);
  }
  return { pan, speed, approach, level: unit(1 - nearest / 36) ** 2 };
}

// Frequencies in Hz, gain per voice. Electric drive follows wheel speed,
// while the outboard and motorcycle retain an audible idle.
export function propulsion(
  game: Pick<Game, "speed" | "falling" | "flying" | "driving" | "drive" | "boating" | "biking">,
) {
  const v = Math.abs(game.speed);
  if (game.falling) return;
  if (game.flying) {
    const thrust = unit(v / (game.biking ? 80 : 50));
    return game.biking
      ? {
          base: 114 + v * 0.98,
          high: 410 + v * 3.5,
          lowGain: 0.012 + 0.016 * thrust,
          highGain: 0.004 + 0.006 * thrust,
        }
      : {
          base: 71 + v * 1.8,
          high: 231 + v * 5.1,
          lowGain: 0.02 + 0.012 * thrust,
          highGain: 0.008,
        };
  }
  if (game.driving) {
    const torque = game.drive.pull + 0.55 * game.drive.brake;
    return {
      base: 46 + v * 3.45,
      high: 164 + v * 16,
      lowGain: 0.002 + unit(v / 18) * 0.018 + torque * 0.013,
      highGain: 0.001 + torque * 0.011 + unit(v / 23) * 0.003,
    };
  }
  if (game.boating)
    return {
      base: 48 + v * 3.8,
      high: 98 + v * 7.61,
      lowGain: 0.022 + v * 0.0014,
      highGain: 0.013,
    };
  if (game.biking)
    return {
      base: 59 + v * 3.35,
      high: 119 + v * 6.7,
      lowGain: 0.024 + unit(v / 25) * 0.02,
      highGain: 0.009 + unit(v / 20) * 0.009,
    };
}
