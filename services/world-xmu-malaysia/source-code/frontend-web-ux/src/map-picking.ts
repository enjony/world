import * as T from "three";
import { support } from "./landform";
import type { createWorld } from "./world";
import { findPlace, type Place } from "./places";

type World = Awaited<ReturnType<typeof createWorld>>;

// Intersect only when a tap ends. Real faces keep a low wing from winning
// over a taller tower and leave the space between two wings unselected.
export function pickBuilding(game: World, x: number, y: number) {
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), game.ortho);
  const solids = game.buildings.root.children.filter((item) => item.visible);
  if (game.atlas.casting) solids.push(game.atlas.casting);
  solids.push(...game.atlas.neighbouring);
  const hit = ray.intersectObjects(solids, true)[0];
  if (!(hit?.object instanceof T.Mesh) || hit.faceIndex == null) return;
  const index = hit.instanceId ?? hit.faceIndex * 3;
  const id = hit.object.geometry.getAttribute("siteIndex")?.getX(index);
  if (!id) return;
  // A roof behind the hill must not be selected through the ground.
  ray.far = hit.distance - 0.04;
  if (ray.intersectObject(game.land.mesh, false).length) return;
  return findPlace(game.atlas.codes[id] ?? null);
}

// Estimate the visible model's height above its site, including the roof.
// Sculta parts are normalized into unit boxes by the model kit. Use the
// transformed box for instances and the actual peaks of custom roof faces.
export function modelHeight(game: World, place: Place) {
  if (place.category === "建筑") return Math.round(place.height);
  const id = game.atlas.codes.indexOf(place.code);
  if (id < 1) return;
  let top = -Infinity;
  for (const mesh of game.buildings.root.children) {
    if (!(mesh instanceof T.Mesh) || !mesh.visible) continue;
    const site = mesh.geometry.getAttribute("siteIndex");
    if (!site) continue;
    if (mesh instanceof T.InstancedMesh) {
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++)
        if (site.getX(i) === id) {
          const j = i * 16;
          top = Math.max(
            top,
            m[j + 13]! + 0.5 * (Math.abs(m[j + 1]!) + Math.abs(m[j + 5]!) + Math.abs(m[j + 9]!)),
          );
        }
    } else {
      const position = mesh.geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++)
        if (site.getX(i) === id) top = Math.max(top, position.getY(i));
    }
  }
  // Landscaped sites include flagpoles, light towers and seating.
  // Restrict height estimates to buildings with an identifiable roof.
  if (!Number.isFinite(top) || !place.id || place.code === "field" || place.code === "island")
    return;
  return Math.round(top - support(place.target.x, place.target.z));
}
