import { travelTarget } from "./atlas";
import type { Scene } from "three";
import { exitPath, traceSteps, type WalkPoint } from "./walking-exit";
import { WalkingMarks } from "./walking-marks";
import { eastPaths } from "./east-plan";
import { Game, angleDiff, clamp, distance, stampRadius, stops, type Point } from "./game";
import { map, distanceToSegment, type Outline } from "./geography";
import { artsApproach } from "./haibin-plan";
import { inPassage, terrainHeight, tunnelZ } from "./relief";
import { reservoirLink } from "./reservoir-loop";
import { dockPoint } from "./training-dock";
import mooring from "./mooring.json" with { type: "json" };

// A tunnel is an edge between two portals. None of the roads on the
// hillside above it may acquire a junction inside the tunnel.
type Node = Point & { way: number; near: Node[]; portal?: Node };
const cell = (x: number, z: number) => Math.floor(x / 16) * 8192 + Math.floor(z / 16);
class Roads {
  cells = new Map<number, Node[]>();
  west = this.add(-201, tunnelZ(-201), -1);
  east = this.add(808, tunnelZ(808), -2);
  constructor() {
    this.west.portal = this.east;
    this.east.portal = this.west;
  }
  private add(x: number, z: number, way: number) {
    const n: Node = { x, z, way, near: [] };
    const k = cell(x, z);
    const row = this.cells.get(k);
    if (row) row.push(n);
    else this.cells.set(k, [n]);
    return n;
  }
  private trace(way: number, line: Outline) {
    let prev: Node | undefined;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      const pieces = Math.ceil(Math.hypot(u - x, v - z) / 8);
      for (let j = prev ? 1 : 0; pieces && j <= pieces; j++) {
        const p = this.add(x + ((u - x) * j) / pieces, z + ((v - z) * j) / pieces, way);
        if (prev) {
          p.near.push(prev);
          prev.near.push(p);
        }
        prev = p;
      }
    }
  }
  *build() {
    for (const [id, , above, path] of map.roads) {
      if (above || id === 151338217) continue;
      this.trace(id, path);
      yield;
    }
    this.trace(artsApproach[0], artsApproach[3]);
    this.trace(-302, reservoirLink);
    // Follow the floating gangway onto the apron and turn at the side stairs.
    const bridge = (mooring.bridge[0]! + mooring.bridge[2]!) / 2;
    const v = mooring.sideSteps.v;
    const gate = mooring.walk.stations[mooring.walk.gateIndex]![0]!;
    this.trace(
      -303,
      [
        [bridge, -2.1],
        [bridge, v],
        [gate, v],
      ].map(([u, z]) => {
        const p = dockPoint(u!, z!);
        return [p.x, p.z];
      }),
    );
    eastPaths.forEach((path, i) => this.trace(-400 - i, path));
  }
  around(p: Point, range: number) {
    const k = cell(p.x, p.z),
      r = Math.ceil(range / 16);
    const result: Node[] = [];
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const group = this.cells.get(k + i * 8192 + j);
        if (group) for (const n of group) if (distance(p, n) < range) result.push(n);
      }
    return result;
  }
  neighbors(p: Node, reach: number) {
    return p.near.concat(this.around(p, reach).filter((n) => n.way !== p.way));
  }
}
let roads: Roads | undefined;

// The live collision index is shared. Ignore transient traffic while choosing
// a path, but preserve the parked car, terrain, water, walls and steps.
export function walkingSurvey(g: Game) {
  const plan = new Game();
  plan.obstacles = g.obstacles;
  plan.footbridge = g.footbridge;
  plan.walks = g.walks;
  plan.kerbHeight = g.kerbHeight;
  plan.car = { ...g.car };
  return plan;
}
// Trace and clearance must agree on the subdivision of long segments.
// Otherwise shifting a sample by a few centimetres while following the
// very same path can clip the safety margin at a wall and trigger a replan.
const divisions = (length: number) => (length > 80 ? 1 : Math.max(1, Math.ceil(length / 8)));
export function walkClear(plan: Game, from: WalkPoint, to: WalkPoint, starting = false) {
  if (from.floor || to.floor) {
    if (!plan.walks) return false;
    const step = traceSteps(plan, from, to, starting);
    return step !== null && (step?.floor ?? 0) === (to.floor ?? 0);
  }
  const length = distance(from, to);
  const pieces = divisions(length);
  const steps = pieces * Math.max(1, Math.ceil(length / pieces / 0.58));
  let height = terrainHeight(from.x, from.z);
  const last = { x: from.x, z: from.z };
  let wasStep = false;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      x = from.x * (1 - t) + to.x * t,
      z = from.z * (1 - t) + to.z * t;
    if ((x < -195 || x > 802) && inPassage(x, z, 1.1)) return false;
    const r = starting ? Math.min(0.72, 0.34 + t * length * 0.18) : 0.72;
    if (plan.solid(x, z, r) || plan.touchesCar(x, z, r - 0.34)) return false;
    const support = plan.walks?.sample(x, z);
    if (support?.floor) return false;
    if (i && (wasStep || support)) {
      // Road samples are farther apart than a tread. Subdivide the
      // segment at both edges of each flight as the walker does.
      const step = traceSteps(plan, last, { x, z }, starting);
      if (step === null || step?.floor) return false;
    } else if (plan.walks?.nearby(x, z)) {
      const y = plan.kerbHeight?.(x, z) ?? terrainHeight(x, z);
      if (plan.walks.blocked(x, z, y + 0.04, y + 1.78, r)) return false;
    }
    wasStep = !!support;
    last.x = x;
    last.z = z;
    const h = terrainHeight(x, z);
    if (Math.abs(h - height) > 0.43) return false;
    height = h;
  }
  return true;
}

// Directory pins include courtyards a block away from the nearest mapped
// road. Only extend the graph locally when the roads alone leave a gap or
// force a long detour. Never share these samples between different walks.
class Connections {
  private points = new Map<number, Node>();
  constructor(
    private start: Point,
    private target: Point,
  ) {}
  around(p: Point) {
    const result: Node[] = [];
    const gap = Math.min(distance(this.target, p), distance(this.start, p));
    if (gap > 150) return result;
    const step = gap < 30 ? 2 : 5;
    const ix = Math.round(p.x / step),
      iz = Math.round(p.z / step);
    for (let i = ix - 1; i <= ix + 1; i++)
      for (let j = iz - 1; j <= iz + 1; j++) {
        const key = (i * 8192 + j) * step;
        let n = this.points.get(key);
        if (!n) {
          n = { x: i * step, z: j * step, way: 0, near: [] };
          this.points.set(key, n);
        }
        if (p !== n) result.push(n);
      }
    return result;
  }
}

type Visit = { p: Node; length: number; score: number; prev?: Visit };
function trace(start: Point, visit: Visit, last?: Point) {
  const line: Point[] = last ? [last] : [];
  for (let v: Visit | undefined = visit; v; v = v.prev) line.push({ x: v.p.x, z: v.p.z });
  // A long final approach must not depend on pivoting on one exact spot.
  // Keep the same spacing as the surveyed roads. The tunnel is one edge.
  const result: Point[] = [];
  for (const to of line.reverse()) {
    const from = result.at(-1) ?? start;
    const span = distance(from, to);
    const pieces = divisions(span);
    for (let i = 1; i < pieces; i++) {
      const t = i / pieces;
      result.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
    }
    result.push(to);
  }
  return result;
}

// Yield throughout the search so slow devices can keep rendering and
// accepting input. Keep the graph immutable across independent searches.
export function* walkingRoute(
  g: Game,
  id: number | Point,
): Generator<void, WalkPoint[] | undefined> {
  const stop = typeof id === "number" ? stops[id] : id;
  if (!stop) return;
  const plan = walkingSurvey(g);
  const support = g.footSupport;
  const stairs = support?.floor ? yield* exitPath(plan, g.subject, support) : [];
  if (!stairs) return;
  const start = stairs.at(-1) ?? { x: g.subject.x, z: g.subject.z };
  const route = yield* outside(plan, start, g.underground, stop, id);
  if (route) return stairs.concat(route);
}

function* outside(plan: Game, start: Point, underground: boolean, stop: Point, id: number | Point) {
  // A directory pin represents a walkable entrance, not a stamp radius.
  // A short clear approach should never send someone back to the road.
  if (
    typeof id !== "number" &&
    !underground &&
    distance(start, id) < 64 &&
    walkClear(plan, start, id, true)
  )
    return [id];
  if (!roads) {
    const index = new Roads();
    yield* index.build();
    roads = index;
  }
  const target = typeof id === "number" ? travelTarget(plan, stop, id) : id;
  const path = yield* findPath(roads, plan, start, underground, target, id);
  if (typeof id === "number") return path;
  const length = (line: Point[]) =>
    line.reduce((sum, p, i) => sum + distance(line[i - 1] ?? start, p), 0);
  if (path && length(path) < distance(start, target) * 1.65 + 18) return path;
  const assisted = yield* findPath(
    roads,
    plan,
    start,
    underground,
    target,
    id,
    new Connections(start, target),
  );
  return assisted && (!path || length(assisted) < length(path)) ? assisted : path;
}

function* findPath(
  roads: Roads,
  plan: Game,
  start: Point,
  underground: boolean,
  target: Point,
  id: number | Point,
  connections?: Connections,
): Generator<void, Point[] | undefined> {
  const range = typeof id === "number" ? stampRadius(id) - 1.4 : 0;
  const gap = (p: Point) =>
    typeof id === "number" ? plan.landmarkDistance(id, p) : distance(p, target);
  const best = new Map<Node, number>();
  const queue: Visit[] = [];
  const visit = (p: Node, length: number, prev?: Visit) => {
    if ((best.get(p) ?? Infinity) <= length) return;
    best.set(p, length);
    const score = length + Math.max(0, gap(p) - range);
    let lo = 0,
      hi = queue.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (queue[mid]!.score > score) lo = mid + 1;
      else hi = mid;
    }
    queue.splice(lo, 0, { p, length, score, prev });
  };
  if (underground) {
    for (const p of [roads.west, roads.east]) visit(p, distance(start, p));
  } else {
    const nearby = roads.around(start, 80).sort((a, b) => distance(start, a) - distance(start, b));
    for (const p of nearby) {
      const d = distance(start, p);
      if (d > 27 && best.size >= 3) break;
      if (walkClear(plan, start, p, true)) visit(p, d * 1.12);
      yield;
    }
    if (connections) {
      for (const p of connections.around(start)) {
        if (walkClear(plan, start, p, true)) visit(p, distance(start, p) * 1.18);
        yield;
      }
    }
  }
  let shortest: Visit | undefined;
  let total = Infinity;
  while (queue.length) {
    const cur = queue.pop()!;
    const p = cur.p;
    if (best.get(p)! < cur.length) continue;
    if (cur.score >= total) break;
    if (gap(p) < range) return trace(start, cur);
    const finish = distance(p, target);
    if (finish < 75 && cur.length + finish * 1.12 < total && walkClear(plan, p, target)) {
      shortest = cur;
      total = cur.length + finish * 1.12;
    }
    if (p.portal) visit(p.portal, cur.length + distance(p, p.portal), cur);
    const next = roads.neighbors(p, !p.way ? 9 : typeof id === "number" ? 10 : 19);
    if (connections) next.push(...connections.around(p));
    for (const n of next) {
      const weight = !p.way || !n.way ? 1.18 : p.way === n.way ? 1 : 1.08;
      const length = cur.length + distance(p, n) * weight;
      if (length < (best.get(n) ?? Infinity) && walkClear(plan, p, n)) visit(n, length, cur);
    }
    yield;
  }
  return shortest ? trace(start, shortest, target) : undefined;
}

export class WalkingGuide {
  following = false;
  private marks?: WalkingMarks;
  private dirty = true;
  private search?: ReturnType<typeof walkingRoute>;
  private plan: Game;
  private obstacleCount: number;
  private from: Point;
  private line: WalkPoint[] = [];
  private lengths: number[] = [];
  private index = 0;
  private checked: Point | undefined;
  private retry?: Point;
  constructor(
    private g: Game,
    readonly id: number | Point,
  ) {
    this.from = { ...g.subject };
    this.plan = walkingSurvey(g);
    this.obstacleCount = g.obstacles.length;
    this.search = walkingRoute(g, id);
  }
  private reroute() {
    this.dirty = true;
    this.line = [];
    this.index = 0;
    this.from = { ...this.g.subject };
    this.plan = walkingSurvey(this.g);
    this.obstacleCount = this.g.obstacles.length;
    this.checked = undefined;
    this.retry = undefined;
    this.search = walkingRoute(this.g, this.id);
  }
  get state() {
    return this.search ? "planning" : this.line.length ? "ready" : "direct";
  }
  get aim() {
    return this.line[this.index];
  }
  get remaining() {
    return this.aim ? this.lengths[this.index]! + distance(this.g.subject, this.aim) : undefined;
  }
  private bearing(aim: Point) {
    const { x, z } = this.g.subject;
    return Math.atan2(aim.x - x, z - aim.z);
  }
  toggleFollow() {
    if (!this.aim) return;
    this.following = !this.following;
    if (this.following) {
      this.g.recenter();
      this.g.view = this.bearing(this.aim);
    }
  }
  // Only steer an existing forward input. Never increase thumb travel.
  // Looking around or steering by hand takes over.
  steer(x: number, y: number, dt: number, steady: boolean) {
    const g = this.g;
    if (!this.following) return;
    if (g.manualView > 0 || !g.walkingOnGround || y < 0 || Math.abs(x) > y * 0.2) {
      this.following = false;
      return;
    }
    if (!this.aim || !y) return;
    const gap = distance(g.subject, this.aim);
    const onStairs = !!(this.aim.floor || g.footSupport);
    if (!onStairs && gap < 0.5) return;
    if (onStairs && gap < 0.018) return { x: 0, y: 0 };
    const heading = this.bearing(this.aim);
    if (!steady) {
      const delta = angleDiff(heading, g.view);
      g.view += clamp(delta * (1 - Math.exp(-dt * 6)), -dt * 2.8, dt * 2.8);
    }
    const relative = angleDiff(heading, g.view);
    // Give the next HUD tick time to choose a safe turn at the landing,
    // even with sprint held and automatic camera rotation disabled.
    const strength = Math.hypot(x, y);
    const amount = onStairs ? Math.min(strength, 0.13 + gap * 0.49) : strength;
    return { x: amount * Math.sin(relative), y: amount * Math.cos(relative) };
  }
  // Work within a small fraction of the HUD refresh. A changed destination
  // discards the old iterator without another callback or map update.
  update() {
    const support = this.g.footSupport;
    const floor = support?.floor;
    const p: WalkPoint = floor
      ? { x: this.g.subject.x, z: this.g.subject.z, floor }
      : this.g.subject;
    if (this.retry && distance(this.retry, p) > 10) this.reroute();
    if (this.search) {
      const end = performance.now() + 3;
      do {
        const next = this.search.next();
        if (next.done) {
          this.search = undefined;
          this.line = next.value ?? [];
          this.lengths = [];
          let d = 0;
          for (let i = this.line.length - 1; i >= 0; i--) {
            this.lengths[i] = d;
            if (i > 0) d += distance(this.line[i]!, this.line[i - 1]!);
          }
          if (!this.line.length) {
            this.following = false;
            this.retry = { ...p };
          }
          break;
        }
      } while (performance.now() < end);
    }
    if (!this.aim) return;
    if (
      this.plan.obstacles !== this.g.obstacles ||
      this.obstacleCount !== this.g.obstacles.length ||
      this.plan.footbridge !== this.g.footbridge ||
      this.plan.walks !== this.g.walks ||
      distance(this.plan.car, this.g.car) > 0.1 ||
      this.plan.car.yaw !== this.g.car.yaw
    ) {
      this.reroute();
      return;
    }
    if (this.checked && distance(p, this.checked) < (support ? 0.01 : 0.06)) return;
    this.checked = { ...p };
    this.dirty = true;
    // The next few nodes can be collinear samples from one road. Look ahead
    // only through clear ground. A sharp bend at a stair must remain visible.
    const old = this.index;
    const next = this.line[this.index + 1];
    const gap = distance(p, this.aim);
    if (
      next &&
      gap < 1.6 &&
      ((gap < 0.52 && !support && !this.aim.floor) || walkClear(this.plan, p, next, true))
    )
      this.index++;
    if (this.g.underground) return;
    for (let i = Math.min(this.index + 5, this.line.length - 1); i > this.index; i--) {
      const to = this.line[i]!;
      if (distance(p, to) < 22 && walkClear(this.plan, p, to, true)) {
        this.index = i;
        break;
      }
    }
    const to = this.aim!;
    if (old !== this.index) this.from = { ...p };
    const prev = this.from;
    const inTunnel = distance(prev, to) > 900 && Math.abs(p.z - tunnelZ(p.x)) < 4.2;
    if (inTunnel) return;
    const drift = distanceToSegment(p.x, p.z, [prev.x, prev.z], [to.x, to.z]);
    // On a segment we already checked, sampling it from a slightly different
    // origin can catch the outside margin of a corner and cause a false turn.
    // Recheck a changed segment or actual lateral deviation. The simulation
    // continues to resolve collisions every step.
    const changed = old !== this.index || drift > 0.08;
    if (drift > 10 || (changed && distance(p, to) > 2 && !walkClear(this.plan, p, to, true))) {
      this.reroute();
    }
  }
  project(scene: Scene, visible: boolean) {
    const show = visible && !!this.aim;
    if (this.marks) this.marks.mesh.visible = show;
    if (!show || !this.dirty) return;
    this.marks ??= new WalkingMarks(scene);
    this.marks.draw(this.g, this.line, this.index, this.remaining!);
    this.dirty = false;
  }
  dispose() {
    this.marks?.dispose();
    this.marks = undefined;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    x: (x: number) => number,
    z: (z: number) => number,
    full: boolean,
  ) {
    if (!this.aim) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x(this.g.subject.x), z(this.g.subject.z));
    for (let i = this.index; i < this.line.length; i++) {
      const p = this.line[i]!;
      ctx.lineTo(x(p.x), z(p.z));
    }
    ctx.strokeStyle = "#062937";
    ctx.lineWidth = full ? 8 : 11;
    ctx.stroke();
    ctx.strokeStyle = "#48f6e7";
    ctx.lineWidth = full ? 4.5 : 6;
    ctx.stroke();
    ctx.restore();
  }
}
