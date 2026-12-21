import type { Game, Point } from "./game";

export const tramStops = [
  { name: "白城沙滩", x: -277, z: 290, yaw: Math.PI },
  { name: "演武海岸", x: -1257, z: 175, yaw: Math.PI },
] as const;

const [east, west] = tramStops;
const length = east.x - west.x;
const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

// Metres west from Baicheng. Keep the rails level at each stop. The centre
// of the line swings out to sea, clearing the lamps on the Yanwu viaduct.
export function railPoint(m: number) {
  const u = unit((m - 17) / (length - 34));
  const bend = Math.sin(Math.PI * u);
  const climb = smooth(unit((Math.min(m, length - m) - 17) / 135));
  return {
    x: east.x - m,
    z: east.z + 4 + (west.z - east.z) * smooth(u) + 154 * bend * bend,
    y: 0.18 + climb * (17.3 + 4.6 * bend * bend),
  };
}

export const lineLength = length;
export const railOverrun = 14;

// X is monotone along the whole line. The 3.6 m allowance on either side
// includes the deck at its steepest bend and the rider's collision radius.
export function railClearance(x: number, z: number): number {
  const m = east.x - x;
  if (m < -railOverrun - 1 || m > length + railOverrun + 1) return 0;
  const p = railPoint(m);
  return Math.abs(z - p.z) <= 3.6 ? p.y + 7.8 : 0;
}

const dwell = 1.2,
  travel = 36,
  ramp = 4;
function fraction(t: number): number {
  if (t <= 0) return 0;
  if (t >= travel) return 1;
  const rate = 1 / (travel - ramp);
  if (t < ramp) return (rate * t * t) / (2 * ramp);
  if (t > travel - ramp) return 1 - (rate * (travel - t) ** 2) / (2 * ramp);
  return rate * (t - ramp / 2);
}

export class TramRide {
  active = false;
  height = 0;
  progress = 0;
  private start: 0 | 1 = 0;
  private elapsed = 0;
  get origin() {
    const { x, z, yaw } = tramStops[this.start];
    return { x, z, yaw };
  }
  get destination() {
    return tramStops[this.start ? 0 : 1].name;
  }
  get direction() {
    return this.start ? -1 : 1;
  }
  get metres() {
    return (this.start ? 1 - this.progress : this.progress) * length;
  }
  get doors() {
    return smooth(unit(1 - Math.min(this.elapsed, travel + 2 * dwell - this.elapsed) / 0.95));
  }
  near(point: Point) {
    return tramStops.some((p) => Math.abs(p.x - point.x) <= 11 && Math.abs(p.z - point.z) <= 2.6);
  }
  cancel() {
    this.active = false;
    this.elapsed = this.progress = this.height = 0;
  }
  toggle(g: Game) {
    if (this.active) return this.leave(g);
    if (!g.atStation) return "请先到观光电车站台";
    this.cancel();
    this.start = Math.abs(g.player.x - east.x) <= 11 ? 0 : 1;
    this.active = true;
    g.firstPerson = g.onOverpass = false;
    g.speed = g.stride = g.steer = 0;
    g.relocations++;
    this.tick(g, 0);
    return "滨海观光电车 · 开往" + this.destination;
  }
  private leave(g: Game) {
    const stop = this.progress >= 0.5 ? tramStops[this.start ? 0 : 1] : tramStops[this.start];
    // Use the ordinary safe landing search in case a car was parked there.
    if (!g.teleport(stop, stop.yaw)) return "站台暂时拥挤，请稍候";
    this.cancel();
    return "已下车 · " + stop.name;
  }
  tick(g: Game, dt: number): number {
    if (!this.active) return -1;
    const before = this.metres;
    this.elapsed += dt;
    this.progress = fraction(this.elapsed - dwell);
    const p = railPoint(this.metres);
    const ahead = railPoint(this.metres + this.direction);
    g.player.x = p.x;
    g.player.z = p.z;
    g.player.yaw = Math.atan2(ahead.x - p.x, p.z - ahead.z);
    this.height = p.y + 1.09;
    g.speed = dt ? Math.abs(this.metres - before) / dt : 0;
    if (this.elapsed >= travel + dwell * 2) this.leave(g);
    return -1;
  }
}
