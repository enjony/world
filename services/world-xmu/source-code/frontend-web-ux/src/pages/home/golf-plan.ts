import recreation from "../../../../../data/osm/recreation.json" with { type: "json" };
import { edgeDistance, inside, span, type Outline } from "./geography";
import { gallery } from "./golf-grade";

export const rangeOutline = recreation.golf_course.w152570613.outer[0] as Outline;
const bounds = span(rangeOutline);
export function onRange(x: number, z: number, margin = 5) {
  return (
    Math.abs(x - bounds.x) < bounds.w / 2 + margin &&
    Math.abs(z - bounds.z) < bounds.d / 2 + margin &&
    (inside(rangeOutline, x, z) || edgeDistance(rangeOutline, x, z) < margin)
  );
}
export function galleryPoint(a: number, r = gallery.radius): [number, number] {
  return [gallery.x + Math.sin(a) * r, gallery.z + Math.cos(a) * r];
}
