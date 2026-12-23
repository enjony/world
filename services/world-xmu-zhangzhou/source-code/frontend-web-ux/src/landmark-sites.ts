// Both the original Sculta kit and the refined meshes use 1-based wing IDs.
import survey from "../../../data/survey/landmarks.json";
import { toLocal, wings, type Point } from "./survey";

export const sites = survey.map(({ id, anchor, wings: names, name, reason }) => {
  const owners = names.map((key) => wings.findIndex((w) => w.id === key) + 1);
  const parts = owners.map((owner) => wings[owner - 1]!);
  const main = parts.find((w) => w.id === anchor)!;
  return { id, main, name, owners, parts, reason };
});
export type Site = (typeof sites)[number];
export const siteOf = new Map(sites.flatMap((s) => s.owners.map((owner) => [owner, s] as const)));

// Distances are measured from the footprint, not the pin of a potentially
// long courtyard. Prefer an explicit selection if the camera still frames it.
export function distanceToSite(site: Site, eye: Point) {
  let distance = Infinity;
  for (const wing of site.parts) {
    const p = toLocal(wing, eye);
    const dx = Math.max(0, Math.abs(p.x) - wing.w * 0.5);
    const dz = Math.max(0, Math.abs(p.z) - wing.d * 0.5);
    distance = Math.min(distance, dx * dx + dz * dz);
  }
  return Math.sqrt(distance);
}

export function aerialSite(f: Point & { scale: number }, owner: number, width: number) {
  const active = siteOf.get(owner);
  if (
    active &&
    distanceToSite(active, f) * f.scale < width * 0.56 &&
    f.scale >= Math.min(0.5, width / 600)
  )
    return active;
  if (f.scale < Math.min(3, width / 165)) return;
  let nearest: Site | undefined,
    best = Math.min(60, (width * 0.3) / f.scale);
  for (const site of sites) {
    const d = distanceToSite(site, f);
    if (d < best) {
      nearest = site;
      best = d;
    }
  }
  return nearest;
}

// Keep the present model slightly past the load distance. Moving around a
// corner or standing on the boundary shouldn't continuously swap buildings.
export function groundSite(eye: Point & { y: number; yaw: number }, previous?: Site) {
  if (eye.y > 120) return;
  const right = Math.cos(eye.yaw),
    forward = Math.sin(eye.yaw);
  let nearest: Site | undefined,
    best = Infinity;
  for (const site of sites) {
    const d = distanceToSite(site, eye);
    const held = previous === site;
    if (d > (held ? 105 : 80)) continue;
    // Minimise the distance to the visible face rather than an invisible
    // flank. Looking at the science hall from the lake has a closer wing of
    // the economics building to the right, outside the field of view.
    let offset = Infinity;
    for (const p of site.parts) {
      const dx = p.x - eye.x,
        dz = p.z - eye.z;
      const depth = dx * forward - dz * right;
      const across = Math.abs(dx * right + dz * forward);
      const delta = p.yaw + eye.yaw;
      const half = (Math.abs(Math.cos(delta)) * p.w + Math.abs(Math.sin(delta)) * p.d) / 2;
      const lateral = Math.max(0, across - half);
      offset = Math.min(offset, lateral + Math.max(0, -depth));
    }
    if (offset > d * 0.85 + 14 && d > (held ? 35 : 12)) continue;
    const score = d + offset * 0.84 - (held ? 9 : 0);
    if (score < best) {
      nearest = site;
      best = score;
    }
  }
  return nearest;
}
