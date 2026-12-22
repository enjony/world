import { clamp, places, worldBounds, type Place, type Point } from "./geography";

export const districts = {
  river: { title: "江阁", heading: "湘江东岸", ids: ["jiangge", "gallery", "pavilion"] },
  street: { title: "老街", heading: "天心老街", ids: ["pozi", "taiping"] },
  bridge: { title: "橘子洲", heading: "橘子洲与大桥", ids: ["bridge", "island"] },
} as const;
export type District = keyof typeof districts;
export type Area = District | "all";
export const areas = Object.keys(districts) as District[];

export function districtOf(place: Place) {
  return areas.find((a) => districts[a].ids.some((id) => id === place.id))!;
}

type Position = { x: number; z: number };
const distance = (p: Position, q: Position) => Math.hypot(p.x - q.x, p.z - q.z);
export const currentStop = (p: Position) => places.find((q) => distance(p, q) < 1);
export function distanceLabel(p: Position, q: Position) {
  const d = distance(p, q);
  if (d < 1) return "当前位置";
  return d < 1000 ? Math.round(d) + " m" : (d / 1000).toFixed(2) + " km";
}

// Extents in metres include each landing, its approach and the nearby shore.
const bounds: Record<Area, [number, number, number, number]> = {
  river: [-50, -84, 84, 82],
  street: [-21, -1153, 374, -599],
  bridge: [-1220, -1270, 181, -798],
  all: [-1235, -1270, 410, 118],
};

export class MapView {
  width = 0;
  height = 0;
  x = 0;
  z = 0;
  scale = 1;
  minScale = 0.1;
  readonly maxScale = 12;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.minScale = this.fit("all");
    this.scale = Math.max(this.minScale, this.scale);
  }
  private fit(area: Area) {
    const [left, top, right, bottom] = bounds[area];
    return Math.max(
      0.06,
      Math.min((this.width - 74) / (right - left), (this.height - 106) / (bottom - top)),
    );
  }
  focus(area: Area) {
    const [left, top, right, bottom] = bounds[area];
    this.x = (left + right) / 2;
    this.z = (top + bottom) / 2;
    this.scale = this.fit(area);
  }
  locate(p: Position) {
    this.x = p.x;
    this.z = p.z;
    this.scale = Math.max(this.minScale, Math.hypot(p.x, p.z) < 100 ? 3 : 1.1);
  }
  pixel(x: number, z: number): Point {
    return [
      (x - this.x) * this.scale + this.width / 2,
      (z - this.z) * this.scale + this.height / 2,
    ];
  }
  move(dx: number, dy: number) {
    this.x = clamp(this.x - dx / this.scale, worldBounds.minX, worldBounds.maxX);
    this.z = clamp(this.z - dy / this.scale, worldBounds.minZ, worldBounds.maxZ);
  }
  zoom(factor: number, x = this.width / 2, y = this.height / 2) {
    const next = clamp(this.scale * factor, this.minScale, this.maxScale);
    const delta = next / this.scale - 1;
    this.scale = next;
    this.move(-(x - this.width / 2) * delta, -(y - this.height / 2) * delta);
  }
  ruler() {
    const width = this.width < 500 ? 62 : 90;
    const metres =
      [1000, 500, 250, 100, 50, 25, 20, 10, 5, 2, 1].find((m) => m * this.scale <= width) ?? 1;
    return { length: metres * this.scale, metres };
  }
}

export type Box = { left: number; top: number; width: number; height: number };
export function overlaps(a: Box, b: Box) {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

// Place labels next to their true landing points. A numbered pin needs
// less space than its name, especially around the three neighbouring roofs.
export function pinLayout(view: MapView, p: Position) {
  const { width, height } = view;
  const [mx, my] = view.pixel(p.x, p.z);
  const taken: Box[] = [
    { left: 0, top: 0, width: 51, height: 73 },
    { left: width - 66, top: height - 164, width: 66, height: 164 },
    { left: 0, top: height - 76, width: 151, height: 76 },
    { left: mx - 21, top: my - 21, width: 42, height: 42 },
  ];
  if (!currentStop(p) && mx >= 0 && my >= 0 && mx <= width && my <= height) {
    taken.push({ left: width / 2 - 92, top: 0, width: 184, height: 46 });
  }
  const labels = new Map<Place, Box & { compact: boolean }>();
  const visible = places
    .map((place) => ({ place, pt: view.pixel(place.x, place.z) }))
    .filter(({ pt: [x, y] }) => x >= 0 && x <= width && y >= 0 && y <= height);
  const dense = visible.length > 4 && width * height < 140000;
  for (const {
    place,
    pt: [x, y],
  } of visible) {
    const west = place.id === "gallery" || place.id === "pozi" || place.id === "island";
    // Look on both sides of the anchor, then along the edges of the
    // existing controls. Keep the leader short and its endpoint visible.
    for (const compact of dense ? [true] : [false, true]) {
      const w = compact ? 44 : 42 + place.name.length * 15;
      const right = x + 24,
        left = x - w - 24;
      const xs = west ? [left, right] : [right, left];
      const ys = [y - 22, y - 65, y + 21];
      if (compact) {
        xs.push(x - 22);
        for (const b of taken) {
          xs.push(b.left - w - 1, b.left + b.width + 1);
          ys.push(b.top - 45, b.top + b.height + 1);
        }
      }
      let best: Box | undefined,
        cost = Infinity;
      for (const a of xs)
        for (const b of ys) {
          const left = clamp(a, 6, width - w - 6),
            top = clamp(b, 6, height - 50);
          const next = (left + w / 2 - x) ** 2 + (top + 22 - y) ** 2;
          if (next >= cost) continue;
          const box = { left, top, width: w, height: 44 };
          if (taken.some((other) => overlaps(other, box))) continue;
          if (overlaps(box, { left: x - 10, top: y - 10, width: 20, height: 20 })) continue;
          best = box;
          cost = next;
        }
      if (!best) continue;
      const label = { ...best, compact };
      taken.push(label);
      labels.set(place, label);
      break;
    }
  }
  return { labels, taken };
}
