import type { Guide } from "./guide";
import { element } from "./hud";
import { type Explorer } from "./player";
import {
  projection,
  distance,
  clamp,
  tilt,
  px,
  azimuth as chartAzimuth,
  DEG,
  type Point,
  type XYZ,
} from "./survey";
import { support } from "./landform";
import { islands, ring } from "./perimeter";
import { areaOf, type Area, type Place } from "./places";
import type { View } from "./world";

// Approximate north of the official building layer, fitted against the
// centres of 23 separate sites. See not-code/survey.md for uncertainty.
export const chartNorth = -5.83537 * DEG;

function sidebar() {
  return matchMedia("(pointer:coarse), (max-width:740px)").matches ? 0 : 293;
}
function portraitOverview() {
  return !sidebar() && innerHeight > innerWidth * 1.15;
}
const overviewPlaces = new Set(["A3", "bridge", "field", "B", "LY3", "D6", "tower", "activity"]);
const junctions = ring.map(([centre], i) => {
  const { x, z } = centre!;
  return {
    point: [x, z, support(x, z)] as XYZ,
    radius: (islands[i]! + 13) * px, // Include the 12.73 m paved surround.
  };
});

// The controls may still be loading when we pick the first material tier.
// Read their safe insets from the permanent HUD, then frame the outside
// edges of the four roundabouts in the space between the controls.
function campusView(): View {
  const style = getComputedStyle(element("ui"));
  const left = parseFloat(style.paddingLeft);
  const right = parseFloat(style.paddingRight);
  const top = parseFloat(style.paddingTop);
  const bottom = parseFloat(style.paddingBottom);
  const width = innerWidth - left - right - 16;
  const height = innerHeight - top - bottom - 16;
  // The survey view is about 3:2. Turn along the frontage on a wide
  // screen, or look down the long axis in portrait.
  const portrait = portraitOverview() || height > width;
  const wide = !portrait && width > height * 1.8;
  const turn = portrait ? 44 * DEG : wide ? chartNorth - chartAzimuth : 0;
  const elevation = portrait ? 28 * DEG : wide && height < 132 ? -7 * DEG : 0;
  const axes = projection(turn, elevation);
  let minU = Infinity,
    minV = Infinity,
    maxU = -Infinity,
    maxV = -Infinity;
  for (const { point, radius } of junctions) {
    const [u, v] = axes.project(...point);
    // The western bend extends 4.5 m past the ring of junctions when
    // facing north. Leave room for its outer footway in all three views.
    const r = radius + 5 * px;
    minU = Math.min(minU, u - r);
    maxU = Math.max(maxU, u + r);
    minV = Math.min(minV, v - r);
    maxV = Math.max(maxV, v + r);
  }
  const zoom = clamp(Math.min(width / (maxU - minU), height / (maxV - minV)), 0.065, 0.9);
  return {
    turn,
    elevation,
    zoom,
    u: (minU + maxU) / 2 + (right - left) / (2 * zoom),
    v: (minV + maxV) / 2 + (bottom - top) / (2 * zoom),
  };
}

// Material requests start before the labels and the player are constructed.
// Share the exact camera fit with startup, including the portrait overview.
export function atlasScale(focus: boolean, overview = true) {
  const side = sidebar();
  if (focus) return clamp((innerWidth - side) / 1090, 0.54, 1.21);
  if (overview) return campusView().zoom;
  return clamp(Math.min((innerWidth - side - 35) / 4540, (innerHeight - 65) / 2850), 0.065, 0.9);
}

// Share the initial zoom with material loading, even if a link selects a
// building without defining a separate camera.
export function siteScale(p: Place) {
  const meters =
    p.category === "街区"
      ? 298
      : p.code === "avenue" || p.code === "mall"
        ? 240
        : p.category && p.category !== "建筑"
          ? 58
          : p.code === "B"
            ? 213
            : p.code === "field"
              ? 166
              : p.code === "gate"
                ? 124
                : p.code === "statue"
                  ? 49
                  : 109;
  return clamp(
    Math.min((innerWidth - sidebar() - 85) / meters, (innerHeight - 205) / (meters * 0.78)) / 4,
    0.33,
    2.25,
  );
}

// One shared orthographic camera. Project every marker at the elevation of
// the actual landmark. Cursor-centred zoom keeps the same survey point in view.
export class Atlas {
  view: View = { u: 2292, v: 1450, zoom: 0.32, turn: 0, elevation: 0 };
  active?: Place;
  selected?: Place;
  area: Area = "campus";
  showNames = true;
  rotateDrag = false;
  moved = false;
  onLayout?: () => void;
  private needsLayout = true;
  get dirty() {
    return this.needsLayout;
  }
  set dirty(value: boolean) {
    this.needsLayout = value;
    if (value) this.wake();
  }
  private path: XYZ[] = [];
  private axes = projection();
  private dims = new Map<Place, [number, number]>();
  private pinAt = new Map<Place, XYZ>();
  constructor(
    private labels: Map<Place, HTMLButtonElement>,
    private player: Explorer,
    private wake: () => void,
  ) {
    window.addEventListener("resize", () => this.dims.clear());
    for (const p of labels.keys())
      this.pinAt.set(p, [p.marker.x, p.marker.z, support(p.marker.x, p.marker.z) + p.height]);
  }
  private get side() {
    return sidebar();
  }
  all(linkedZoom?: number) {
    this.area = "campus";
    this.active = undefined;
    this.moved = linkedZoom !== undefined;
    // Partial camera links use the original survey axes, even on a phone.
    const view =
      linkedZoom === undefined
        ? campusView()
        : {
            turn: 0,
            elevation: 0,
            zoom: linkedZoom,
            u: 2340 - (this.side * 0.5) / linkedZoom,
            v: 1430 - (this.side ? 0 : 17 / linkedZoom),
          };
    this.axes = projection(view.turn, view.elevation);
    Object.assign(this.view, view);
    this.dirty = true;
  }
  districts(area: Area, centre: Point) {
    this.area = area;
    this.active = undefined;
    this.moved = true;
    const turn = chartNorth - chartAzimuth;
    const elevation = 0.32;
    this.axes = projection(turn, elevation);
    // Frame both depth bands with room for the compass and the action bar.
    // The life tab starts at the two commercial fronts opposite the gate.
    const life = area === "life";
    const zoom = life
      ? clamp((innerWidth - this.side - 72) / (px * 288), 0.33, 1.13)
      : clamp(
          Math.min((innerWidth - this.side - 108) / (px * 2460), (innerHeight - 173) / (px * 1840)),
          0.025,
          0.33,
        );
    const [u, v] = life ? this.axes.project(centre.x, centre.z) : this.axes.project(-156, -162);
    Object.assign(this.view, { turn, elevation, zoom, u: u - (this.side * 0.5) / zoom, v });
    this.dirty = true;
  }
  focus(p: Point = this.player, place?: Place, scale = atlasScale(true)) {
    this.active = place;
    this.moved = true;
    const [x, y] = this.axes.project(p.x, p.z, support(p.x, p.z));
    this.view.zoom = scale;
    this.view.u = x - (this.side * 0.5) / this.view.zoom;
    // Leave space above the player for the landmark without putting the
    // player below a short landscape viewport on a high-zoom bookmark.
    this.view.v = y - Math.min(60, 72 / scale);
    this.dirty = true;
  }
  orbit(turn: number, pitch = 0, x = (innerWidth + this.side) / 2, y = innerHeight / 2) {
    const v = this.view;
    const elevation = clamp(v.elevation + pitch, -0.17, Math.PI / 2 - tilt);
    if (!turn && elevation === v.elevation) return;
    this.moved = true;
    const du = (x - innerWidth / 2) / v.zoom,
      dv = (y - innerHeight / 2) / v.zoom;
    const pivot = this.location(x, y);
    v.turn = Math.atan2(Math.sin(v.turn + turn), Math.cos(v.turn + turn));
    v.elevation = elevation;
    this.axes = projection(v.turn, v.elevation);
    const [u, t] = this.axes.project(pivot.x, pivot.z, support(pivot.x, pivot.z));
    v.u = u - du;
    v.v = t - dv;
    this.pan(0, 0);
  }
  get vertical() {
    return tilt + this.view.elevation >= Math.PI / 2 - 0.0001;
  }
  get north() {
    return this.axes.heading(chartNorth);
  }
  faceNorth() {
    this.orbit(chartNorth - this.view.turn - chartAzimuth, Math.PI / 2);
  }
  restore(view: View) {
    this.axes = projection(view.turn, view.elevation);
    Object.assign(this.view, view);
    this.pan(0, 0);
  }
  frame(p: Place, zoom = siteScale(p)) {
    this.moved = true;
    const [u, v] = this.axes.project(
      p.marker.x,
      p.marker.z,
      support(p.marker.x, p.marker.z) + p.height * 0.58,
    );
    const cx = (innerWidth + this.side) / 2,
      cy = innerHeight / 2 - (this.side ? 45 : 25);
    Object.assign(this.view, {
      zoom,
      u: u - (cx - innerWidth / 2) / zoom,
      v: v - (cy - innerHeight / 2) / zoom,
    });
    this.dirty = true;
  }
  flip() {
    this.orbit(0, this.vertical ? -this.view.elevation : Math.PI / 2);
  }
  zoom(multiplier: number, x = (innerWidth + this.side) / 2, y = innerHeight / 2) {
    const after = clamp(this.view.zoom * multiplier, 0.025, 3.5);
    if (after === this.view.zoom) return;
    const shift = 1 / this.view.zoom - 1 / after;
    this.view.u += (x - innerWidth / 2) * shift;
    this.view.v += (y - innerHeight / 2) * shift;
    this.view.zoom = after;
    this.pan(0, 0);
  }
  pan(dx: number, dy: number) {
    this.moved = true;
    const { u: priorU, v: priorV, zoom } = this.view;
    const x = priorU - dx / zoom,
      y = priorV - dy / zoom;
    const p = this.axes.ground(x, y);
    const boundX = clamp(p.x, -1490, 1410),
      boundZ = clamp(p.z, -1420, 1190);
    if (p.x === boundX && p.z === boundZ) {
      this.view.u = x;
      this.view.v = y;
    } else [this.view.u, this.view.v] = this.axes.project(boundX, boundZ);
    // The inverse projection can leave a tiny round-off error at a limit.
    // A zero offset also commits changes made by zoom, restore and orbit.
    if ((dx || dy) && Math.hypot(this.view.u - priorU, this.view.v - priorV) < 1e-8) return false;
    this.dirty = true;
    return true;
  }
  writeView(params: URLSearchParams) {
    // String(number) preserves the camera, including true north, across reloads.
    for (const [key, n] of Object.entries(this.view)) params.set(key, String(n));
    if (this.selected) params.set("site", this.selected.code);
    if (this.area !== "campus") params.set("area", this.area);
    if (!this.showNames) params.set("labels", "0");
  }
  location(x: number, y: number) {
    const u = this.view.u + (x - innerWidth * 0.5) / this.view.zoom,
      v = this.view.v + (y - innerHeight * 0.5) / this.view.zoom;
    let q = this.axes.ground(u, v);
    for (let i = 0; i < 6; i++) {
      const next = this.axes.ground(u, v, support(q.x, q.z));
      if (distance(next, q) < 0.001) return next;
      q = next;
    }
    return q;
  }
  directions(guide: Guide, fit: boolean) {
    const target = (this.active = guide.target);
    const points = guide.path?.points;
    this.dirty = true;
    this.path = [];
    if (!target) return;
    if (!points) {
      if (fit && !guide.searching) this.focus(target.spawn, target);
      return;
    }
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!;
      const n = Math.max(1, Math.ceil(distance(a, b) / 4));
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const x = a.x + ((b.x - a.x) * j) / n,
          z = a.z + ((b.z - a.z) * j) / n;
        this.path.push([x, z, support(x, z)]);
      }
    }
    if (!fit) return;
    this.moved = true;
    const projected = this.path.map((p) => this.axes.project(...p));
    const xs = projected.map((p) => p[0]),
      ys = projected.map((p) => p[1]);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    // On short phones the toolbar uses two columns. Fit to the remaining
    // space even when reopening the route before the map is visible.
    const compact = matchMedia(
      "(pointer:coarse) and (max-width:590px) and (max-height:470px)",
    ).matches;
    const insetLeft = this.side + 78,
      insetRight = compact ? 142 : 78;
    // Reserve the second row of controls and the destination pin above
    // the route in portrait. Use the live inset when Safari shows a notch.
    const tabs = document.querySelector(".map-display")?.getBoundingClientRect();
    const insetTop = portraitOverview() ? Math.max(162, (tabs?.bottom ?? 0) + 54) : 107;
    const insetBottom = 123;
    const zoom = clamp(
      Math.min(
        (innerWidth - insetLeft - insetRight) / (right - left || 1),
        (innerHeight - insetTop - insetBottom) / (bottom - top || 1),
      ),
      0.065,
      2.25,
    );
    Object.assign(this.view, {
      zoom,
      u: (left + right) * 0.5 - ((insetLeft - insetRight) * 0.5) / zoom,
      v: (top + bottom) * 0.5 - ((insetTop - insetBottom) * 0.5) / zoom,
    });
  }
  layout() {
    // A resize while H is active clears the measurements. Hidden buttons
    // measure zero, so wait until the next visible layout to cache them.
    if (element("atlas").hidden) {
      this.dirty = false;
      return;
    }
    this.onLayout?.();
    this.layoutPins();
    this.dirty = false;
  }
  // The search sheet can change height independently of the WebGL frame.
  // Reposition labels without clearing a pending camera or route update.
  layoutPins() {
    const { zoom, u, v } = this.view;
    const xy = (p: XYZ) => {
      const [a, b] = this.axes.project(...p);
      return [
        Math.round((a - u) * zoom + innerWidth / 2),
        Math.round((b - v) * zoom + innerHeight / 2),
      ] as const;
    };
    const mode = element("plan-view");
    const label = this.vertical ? "切换到斜视" : "切换到俯视";
    if (mode.title !== label) {
      mode.title = label;
      mode.setAttribute("aria-label", label);
      mode.textContent = this.vertical ? "3D" : "2D";
    }
    const line = this.path.map(xy);
    const path = line.map((p, i) => (i ? "L" : "M") + p.join(",")).join("");
    for (const stroke of element("route-line").querySelectorAll("path"))
      if (stroke.getAttribute("d") !== path) stroke.setAttribute("d", path);
    const end = line.at(-1);
    const dot = element("route-end");
    dot.toggleAttribute("hidden", !end);
    if (end) {
      dot.setAttribute("cx", String(end[0]));
      dot.setAttribute("cy", String(end[1]));
    }
    const [a, b] = xy([this.player.x, this.player.z, this.player.feet]);
    const here = element("here");
    here.style.transform = `translate(${a - 15}px,${b - 15}px) rotate(${this.axes.heading(this.player.yaw)}rad)`;
    const used: [number, number, number, number][] = [[a, b, 19, 19]];
    // At overview scale a name can hide an entire roundabout, especially
    // the one beside the sports field on a phone in landscape.
    if (zoom < 0.32) {
      for (const { point, radius } of junctions) {
        const [x, y] = xy(point);
        used.push([x, y, radius * zoom, radius * zoom]);
      }
    }
    // Never cover a bend in the line with a nearby building name.
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1]!,
        [u, v] = line[i]!;
      used.push([(x + u) / 2, (y + v) / 2, Math.abs(x - u) / 2 + 4, Math.abs(y - v) / 2 + 4]);
    }
    if (!this.dims.size) {
      for (const pin of this.labels.values()) pin.hidden = false;
      for (const [place, pin] of this.labels)
        this.dims.set(place, [pin.offsetWidth / 2, pin.offsetHeight / 2]);
    }
    // A panned map can place the player behind any control. Keep the true
    // position rather than shifting it to a different building.
    let covered = false;
    for (const control of document.querySelectorAll<HTMLElement>(
      ".directory,.tools,.sky-actions,.map-tip,#itinerary,.map-display,.map-bearing,.map-navigation,#layers,#inspection,#retry-map,.map-credit",
    )) {
      const { x, y, width, height } = control.getBoundingClientRect();
      if (!width || !height) continue;
      used.push([x + width / 2, y + height / 2, width / 2, height / 2]);
      if (a > x - 22 && a < x + width + 22 && b > y - 22 && b < y + height + 22) covered = true;
    }
    if (here.hidden !== covered) here.hidden = covered;
    const side = this.side;
    const selected = this.selected ?? this.active;
    const rank = (p: Place) => (p === selected ? 2 : Number(areaOf(p) === this.area));
    const markers = Array.from(this.labels).sort(([a], [b]) => rank(b) - rank(a));
    for (const [p, pin] of markers) {
      const featured = selected === p;
      if (
        (!this.showNames && !(this.path.length && p === this.active)) ||
        (!featured &&
          (this.area === "blocks" && zoom < 0.205
            ? p.category !== "街区"
            : this.area === "buildings" && zoom < 0.205
              ? p.category !== "建筑"
              : p.category === "建筑"
                ? zoom < 0.059
                : p.category === "街区"
                  ? true
                  : p.category
                    ? zoom < (this.area === "life" ? 0.23 : 0.59)
                    : zoom < 0.32 && !overviewPlaces.has(p.code)))
      ) {
        if (!pin.hidden) pin.hidden = true;
        continue;
      }
      const goal =
        p === this.active && this.path.length
          ? this.path[this.path.length - 1]!
          : this.pinAt.get(p)!;
      const [rawX, base] = xy(goal);
      const [w, h] = this.dims.get(p)!;
      const x =
        featured && (this.path.length || p.category === "建筑") && rawX > side && rawX < innerWidth
          ? clamp(rawX, side + w + 7, innerWidth - w - 7)
          : rawX;
      const offset =
        featured && this.path.length
          ? 31
          : Math.abs(a - x) < w + 22 && Math.abs(b - base) < h + 23
            ? 41
            : 0;
      const positions = featured ? [base - offset, base + 40, base - 44] : [base - offset];
      const y = positions.find(
        (y) =>
          x - w >= side + 6 &&
          x + w <= innerWidth - 6 &&
          y >= h + 6 &&
          y <= innerHeight - h - 6 &&
          !used.some(([u, v, r, s]) => Math.abs(x - u) < r + w + 5 && Math.abs(y - v) < s + h + 5),
      );
      if (pin.hidden !== (y === undefined)) pin.hidden = y === undefined;
      if (y === undefined) continue;
      used.push([x, y, w, h]);
      pin.toggleAttribute("data-featured", featured);
      pin.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    }
  }
}
