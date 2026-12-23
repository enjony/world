import { distance, type Point } from "./survey";
import { type Place, route, composition } from "./places";
import type { Explorer } from "./player";
import type { Directions } from "./footpath";

// The pathfinder is an optional module. It shares collision data with the
// player and is used only after someone asks for a route.
export class Guide {
  target?: Place;
  path?: Directions;
  private planner?: typeof import("./footpath");
  private controller?: AbortController;
  private last?: Point;
  private bike = false;
  private lastTry = -Infinity;
  constructor(
    private player: Explorer,
    private redraw: (fit: boolean) => void,
    private notify: (s: string) => void,
    private clock = () => performance.now(),
  ) {}
  stop() {
    this.controller?.abort();
    this.controller = undefined;
    this.target = this.path = this.last = undefined;
    this.redraw(false);
  }
  get searching() {
    return !!this.controller;
  }
  async request(place: Place, fit = true) {
    this.controller?.abort();
    const control = (this.controller = new AbortController());
    this.target = place;
    this.path = undefined;
    this.lastTry = this.clock();
    const { x, z, ride, nav } = this.player;
    this.last = { x, z };
    this.bike = ride === "bike";
    this.redraw(fit);
    try {
      this.planner = await import("./footpath");
      if (control.signal.aborted) return;
      const points = await this.planner.footpath(
        nav,
        { x, z },
        place.spawn,
        control.signal,
        this.bike,
      );
      if (control.signal.aborted) return;
      if (points)
        this.path = { points, remaining: this.planner.lengthOf(points), next: points[1]! };
      if (!this.path) this.notify("附近通道较窄，请移到开阔处再试");
    } catch {
      if (!control.signal.aborted) this.notify("路线载入失败，请重试");
    } finally {
      if (this.controller === control) {
        this.controller = undefined;
        this.redraw(fit);
      }
    }
  }
  update() {
    const p = this.target,
      here = this.player;
    if (!p) return;
    if (here.ride === "fly") {
      this.stop();
      return;
    }
    const arrived = route.includes(p)
      ? !composition(p, here).remaining
      : distance(here, p.spawn) < 2.65;
    if (arrived) {
      this.stop();
      this.notify("已到达 · " + p.name);
      return p;
    }
    if (this.searching || !this.planner || !this.last) return;
    const bike = here.ride === "bike";
    // An obstruction may stop the player before the next position sample.
    // Check the live leg then, but do not poll a failed plan while stationary.
    if (distance(this.last, here) < 0.16 && this.bike === bike && (!here.blocked || !this.path))
      return;
    const updated = this.path && this.planner.advanceRoute(here.nav, here, this.path.points, bike);
    if (updated && this.bike === bike) {
      this.path = updated;
      this.last = { x: here.x, z: here.z };
      return;
    }
    if (this.clock() - this.lastTry > 750) void this.request(p, false);
  }
}
