import { clamp, dongbei, entryWay, places, worldBounds, type Place, type Point } from "./geography";
import { museumBuildings } from "./museum-plan";

export type District = "street" | "park" | "museum";
const museumPoints = museumBuildings.flatMap(([, points]) => points);
const museumWest = Math.min(...museumPoints.map(([x]) => x));
const museumEast = Math.max(...museumPoints.map(([x]) => x));
const museumNorth = Math.min(...museumPoints.map(([, z]) => z));
const museumSouth = Math.max(...museumPoints.map(([, z]) => z));
export const districtOf = (x: number, z: number): District =>
  x <= museumEast && z >= museumNorth && z <= museumSouth + 15
    ? "museum"
    : x < -300 && z < -1100
      ? "park"
      : "street";

export function destinations(area: District) {
  return places.filter((place) => districtOf(place.x, place.z) === area);
}

type Position = { x: number; z: number };
const arrivalRadius = 1;
export function currentStop(p: Position) {
  return places.find((place) => Math.hypot(p.x - place.x, p.z - place.z) < arrivalRadius);
}

export function distanceLabel(p: Position, place: Place) {
  const distance = Math.hypot(p.x - place.x, p.z - place.z);
  if (distance < arrivalRadius) return "当前位置";
  return distance < 1000 ? Math.round(distance) + " m" : (distance / 1000).toFixed(2) + " km";
}

// The game uses metres, with positive X pointing east and positive Z south.
// Use a single pixels/metre scale even on a narrow phone or after rotation.
export class MapView {
  x = 0;
  z = 0;
  scale = 1;
  width = 0;
  height = 0;
  minScale = 1;
  readonly maxScale = 12;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.minScale = Math.min(0.7, Math.max(0.1, (height - 96) / 300));
    this.scale = Math.max(this.minScale, this.scale);
  }

  focus(area: District) {
    // The museum has a single street stop. Fit the surveyed buildings north
    // of it and leave the lower strip free for the ruler and attribution.
    if (area === "museum") {
      this.scale = clamp(
        Math.min(
          (this.width - 96) / (museumEast - museumWest),
          (this.height - 112) / (museumSouth - museumNorth),
        ),
        this.minScale,
        5,
      );
      this.x = (museumWest + museumEast) / 2;
      this.z = (museumNorth + museumSouth) / 2 + 38 / this.scale;
      return;
    }
    const stops = destinations(area);
    const xs = stops.map((p) => p.x),
      zs = stops.map((p) => p.z);
    const left = Math.min(...xs),
      top = Math.min(...zs);
    const spanX = Math.max(...xs) - left,
      spanZ = Math.max(...zs) - top;
    this.x = left + spanX / 2;
    this.z = top + spanZ / 2;
    this.scale = clamp(
      Math.min((this.width - 132) / spanX, (this.height - 112) / spanZ),
      this.minScale,
      area === "park" ? 5 : 2.3,
    );
  }

  locate(p: Position) {
    this.x = p.x;
    this.z = p.z;
    this.scale = districtOf(p.x, p.z) === "park" ? 4 : 2;
    // At the bend, keep both the Pingjiang junction and the garden entrance
    // in sight, including on a portrait phone. Keep the walker at the centre.
    const ends = [dongbei.at(-1)!, entryWay[0]!];
    if (ends.every(([x, z]) => Math.hypot(x - p.x, z - p.z) < 180)) {
      for (const [x, z] of ends) {
        this.scale = Math.min(
          this.scale,
          (this.width / 2 - 38) / Math.max(1, Math.abs(x - p.x)),
          (this.height / 2 - 48) / Math.max(1, Math.abs(z - p.z)),
        );
      }
      this.scale = Math.max(this.minScale, this.scale);
    }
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
    const scale = clamp(this.scale * factor, this.minScale, this.maxScale);
    const delta = scale / this.scale - 1;
    this.scale = scale;
    this.move(-(x - this.width / 2) * delta, -(y - this.height / 2) * delta);
  }
  ruler() {
    const metres =
      [200, 100, 50, 25, 20, 10, 5, 2, 1].find(
        (m) => m * this.scale <= (this.width < 540 ? 62 : 84),
      ) ?? 1;
    return { metres, length: metres * this.scale };
  }
}
