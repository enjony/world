import { coachPose, overlaps, untilStop, type Body, type Bus } from "./transit-fleet";
import type { Call, Route } from "./transit-path";
import type { PlatformId } from "./transit-stops";

export type Leg = {
  route: Route;
  from: Call;
  next: Call;
  distance: number;
};

function following(r: Route, i: number) {
  return r.calls[i] ?? (r.loop ? r.calls[0] : undefined);
}

// Routes can be two disconnected pieces of the same line. Never connect
// the departure of the other piece to the end of the visible road.
export function directions(routes: Route[], id: PlatformId) {
  const result: Leg[] = [];
  for (const route of routes) {
    if (route.line.service === "限行绕行") continue;
    for (const [i, from] of route.calls.entries()) {
      if (from.id !== id) continue;
      const next = following(route, i + 1);
      if (!next) continue;
      const distance = next.s - from.s + (next.s <= from.s ? route.length : 0);
      result.push({ route, from, next, distance });
    }
  }
  return result;
}

export function stoppedAt(leg: Leg, buses: Bus[]) {
  return buses.find(
    (b) =>
      !b.away &&
      b.track === leg.route &&
      b.wait > 0 &&
      b.speed === 0 &&
      b.track.calls[b.next - 1] === leg.from,
  );
}

// The ticket skips to a departure at an empty berth. Keep the same fleet,
// run and platform as ordinary service. A coach already here always wins.
// While the berth is in use, let the other bus (and people) clear it first.
export function* findDeparture(
  leg: Leg,
  buses: Bus[],
  traffic: { bodies: () => Body[]; advance: () => void; moved?: () => void },
): Generator<number, Bus | undefined> {
  const { route, from } = leg;
  const eligible = buses.filter((b) => b.runs.includes(route));
  if (!eligible.length) return;
  const pose = coachPose(route, from.s, eligible[0]!.scale);
  for (let tick = 0; tick <= 900; tick++) {
    const here = stoppedAt(leg, buses);
    if (here) return here;
    // Use the next coach on this line. An inbound coach very close to
    // the stop must finish braking, not visibly jump into the platform.
    const distance = (b: Bus) =>
      b.track !== route
        ? Infinity
        : b.s <= from.s
          ? from.s - b.s
          : route.loop
            ? from.s + route.length - b.s
            : Infinity;
    const next = eligible.reduce((a, b) => (distance(a) <= distance(b) ? a : b));
    if (
      !buses.some((b) => !b.away && overlaps(b.pose, pose, 0.7)) &&
      !traffic.bodies().some((b) => overlaps(b, pose, 0.13))
    ) {
      if (next.track !== route || next.s > from.s) next.trips++;
      next.run = next.runs.indexOf(route);
      next.track = route;
      next.previous = next.s = from.s;
      next.pose = pose;
      next.speed = next.away = 0;
      next.next = route.calls.indexOf(from) + 1;
      next.calls++;
      next.wait = 5;
      traffic.moved?.();
      return next;
    }
    if (tick === 900) break;
    traffic.advance();
    yield (tick + 1) / 10;
  }
}

export function upcoming(route: Route, next: number) {
  const calls = route.calls.slice(next);
  if (route.loop) calls.push(...route.calls.slice(0, next));
  return calls;
}

export class Ride {
  destination?: Call;
  private bookedHere = false;
  get requested() {
    return this.destination !== undefined && this.destination === this.next;
  }
  current?: Call;
  private count: number;
  private start: number;

  constructor(readonly bus: Bus) {
    this.count = bus.calls;
    this.start = this.end - untilStop(bus);
  }
  get next() {
    return following(this.bus.track, this.bus.next);
  }
  private get end() {
    return this.next?.s ?? this.bus.s;
  }
  get distance() {
    return this.current || !this.next ? 0 : untilStop(this.bus);
  }
  get progress() {
    if (this.current) return 1;
    return Math.max(0, Math.min(1, 1 - this.distance / Math.max(1, this.end - this.start)));
  }
  get terminal() {
    return this.next === undefined;
  }
  get mustLeave() {
    return !!this.current && (this.terminal || this.bookedHere);
  }
  toggle() {
    if (!this.current) this.destination = this.requested ? undefined : this.next;
  }
  update() {
    const b = this.bus;
    if (b.calls !== this.count) {
      this.count = b.calls;
      this.current = b.track.calls[b.next - 1];
      this.bookedHere = this.destination === this.current;
      if (this.next) this.start = this.end - untilStop(b);
    } else if (this.current && !b.wait) {
      this.current = undefined;
    }
  }
}
