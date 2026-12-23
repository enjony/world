import { expect, test } from "bun:test";
import * as T from "three";
import { galleries } from "../src/gallery";
import { mainHall } from "../src/academic";
import { Finish, Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { hallLetters } from "../src/inscription";
import type { Light } from "../src/light";
import { library, gallery, foyer } from "../src/survey";

const model = new Model();
mainHall(model);
const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const parts = await readComponents(bytes);
const hall = model.build(parts, new T.MeshBasicMaterial({ side: T.FrontSide }));
const nav = navigation();

test("A3 has seven arched lights over the roundel, with a wider centre", () => {
  // Count recessed spans just below the arch crowns, in front of the glazing bars.
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 3.6);
  const openings: number[] = [];
  let run = 0;
  for (let i = -89; i <= 89; i++) {
    ray.ray.origin.set(i / 10, 37.91, 1);
    if (!ray.intersectObject(hall.root, true).length) run++;
    else if (run) {
      openings.push(run);
      run = 0;
    }
  }
  expect(openings).toHaveLength(7);
  expect(openings[3]!).toBeGreaterThan(
    1.4 * Math.max(...openings.slice(0, 3), ...openings.slice(4)),
  );
});

test("the eight A3 lights have square panes behind the projecting caps and rails", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1));
  function surface(x: number, y: number) {
    ray.ray.origin.set(x, y, 1);
    const hit = ray.intersectObject(hall.root, true)[0]!;
    const mesh = hit.object as T.InstancedMesh;
    return {
      kind: mesh.geometry.getAttribute("illustration").getW(hit.instanceId!),
      z: hit.point.z,
    };
  }
  const pitch = 1.1575;
  for (let i = -4; i < 4; i++) {
    const x = (i + 0.5) * pitch;
    for (let j = 0; j <= 4; j++) {
      const y = 22.455 + j * pitch;
      const light = surface(x, y + pitch / 2);
      const rail = surface(x, y);
      expect(light.kind).toBe(Finish.AtriumGlass);
      expect(light.z).toBeCloseTo(-4.39, 4);
      expect(rail.kind).toBe(Finish.Steel);
      expect(rail.z).toBeGreaterThan(light.z);
      if (i > -4) {
        const cap = surface(i * pitch, y);
        expect(cap.kind).toBe(Finish.Steel);
        expect(cap.z).toBeGreaterThan(rail.z);
      }
    }
  }
});

test("each A3 corner gallery opens through to the next wall", () => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0.81 * x, 0, -z).normalize());
      for (const y of [11.5, 16.8, 21.6, 26.2]) {
        ray.ray.origin.set(29 * x, y, library.z + 31.9 * z);
        expect(ray.intersectObject(hall.root, true)).toHaveLength(0);
      }
      ray.ray.origin.y = 23.5;
      expect(ray.intersectObject(hall.root, true).length).toBeGreaterThan(0);
    }
});

test("A3 preserves the public arcade and clears the existing flight boundary", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1));
  for (const sign of [-1, 1])
    for (let j = 2; j <= 6; j++) {
      const x = sign * j * 4.44;
      ray.ray.origin.set(x, 1.69, 1);
      const hit = ray.intersectObject(hall.root, true)[0]!;
      expect(nav.walk(x, -1.94)).toBe(true);
      if (j >= 5) {
        // The two outer arches on each side now join the side arcade.
        // The first room wall is two side bays behind the frontage.
        expect(hit.point.z).toBeCloseTo((-2 * 61.8) / 14, 4);
        for (let z = -2; z > -8.4; z -= 0.1) expect(nav.walk(x, z)).toBe(true);
        expect(nav.walk(x, -8.65)).toBe(false);
        continue;
      }
      // The reflection shader relies on the depth and pitch of the
      // three glazed inner bays flanking each side of the doors.
      expect(hit.object.name).toBe("A3 shell");
      const glass = hit.point,
        mesh = hit.object as T.InstancedMesh;
      const matrix = new T.Matrix4();
      mesh.getMatrixAt(hit.instanceId!, matrix);
      expect(mesh.geometry.getAttribute("illustration").getW(hit.instanceId!)).toBe(
        Finish.RecessedGlass,
      );
      expect(new T.Vector3().setFromMatrixScale(matrix).x).toBeCloseTo(4.44, 4);
      expect(glass.z).toBeCloseTo(-3.19, 4);
      expect(nav.walk(x, glass.z)).toBe(false);
    }
  const peak = new T.Box3().setFromObject(hall.root).max.y;
  expect(nav.air(0, library.z, peak)).toBe(false);
  expect(nav.air(0, library.z, peak + 0.5)).toBe(true);
});

test("both galleries look through to the outside but end at a solid sill", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(1, 0, 0), 0, 34);
  for (const sign of [-1, 1]) {
    ray.ray.direction.x = sign;
    for (const z of [-7.58, -6.62, -5.74]) {
      ray.ray.origin.set(0, 1.69, z);
      expect(ray.intersectObject(hall.root, true)).toHaveLength(0);
      for (const y of [0.18, 0.88, 3.72]) {
        ray.ray.origin.y = y;
        expect(ray.intersectObject(hall.root, true)[0]!.distance).toBeCloseTo(19.75, 3);
      }
      for (let x = 0; x <= 33.4; x += 0.075) {
        const insideEnd = Math.abs(x - gallery.end) < gallery.jamb / 2 + 0.34;
        expect(nav.walk(x * sign, z)).toBe(!insideEnd);
      }
    }
  }
});

test("the A3 gallery ceiling hides the backing above both rows of windows", () => {
  const inside = new Model();
  galleries(inside);
  const lining = inside.build(parts, new T.MeshBasicMaterial({ side: T.FrontSide }));
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0), 0, 3.1);
  for (const sign of [-1, 1]) {
    for (const x of [8.96, 13.39, 17.83]) {
      for (const z of [-3.35, -3.55, -3.77]) {
        ray.ray.origin.set(sign * x, 1.69, z);
        const face = ray.intersectObject(lining.root, true)[0]!.point.y;
        const backing = ray.intersectObject(hall.root, true)[0]!.point.y;
        expect(face).toBeCloseTo(foyer.ceiling, 4);
        expect(backing - face).toBeGreaterThan(0.03);
        expect(backing - face).toBeLessThan(0.18);
      }
    }
  }
});

test("the recessed side window backing ends behind both stone returns", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 3);
  for (const sign of [-1, 1]) {
    for (const x of [29.57, 29.84]) {
      ray.ray.origin.set(x * sign, 1.72, gallery.back + 2);
      const hits = ray.intersectObject(hall.root, true);
      expect(hits[0]?.distance).toBeCloseTo(2, 4);
      expect(hits[1]!.distance).toBeGreaterThan(2.08);
    }
  }
});

test("A3 lantern beams stay under the tiles and the skylight remains uncovered", () => {
  const down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  function surface(x: number, z: number) {
    down.ray.origin.set(x, 70, z);
    const hit = down.intersectObject(hall.root, true)[0]!;
    const mesh = hit.object as T.Mesh;
    return mesh.geometry.getAttribute("illustration").getW(hit.instanceId ?? hit.face!.a);
  }
  // Probe both edges of the headers beneath each eave, including the hips.
  for (const z of [-2.18, -2.52, -6.48, -6.78]) {
    for (const x of [0.38, 12.82, 22.5]) expect(surface(x, z)).toBe(Finish.Tile);
  }
  expect(surface(0.65, library.z + 0.65)).toBe(Finish.Glass);
  expect(surface(8.1, library.z + 0.65)).toBe(Finish.Steel);
});

test("the lifted lantern corners meet the glazing when viewed from below", () => {
  for (const s of [-1, 1]) {
    const start = new T.Vector3(s * 39, 44, 7);
    const direction = new T.Vector3(s * 23.75, 52.88, -7.75).sub(start).normalize();
    const ray = new T.Raycaster(start, direction, 0, 24);
    expect(ray.intersectObject(hall.root, true).length).toBeGreaterThan(0);
  }
});

test("both A3 lanterns have a supporting ledge under the full width of each post", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  const mat = new T.Matrix4(),
    centre = new T.Vector3();
  const levels = new Set<number>();
  const ledges = hall.root.children.filter((mesh) => !mesh.name.startsWith("pole/"));
  for (const mesh of hall.root.children) {
    if (!(mesh instanceof T.InstancedMesh) || !mesh.name.startsWith("pole/")) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mat);
      centre.setFromMatrixPosition(mat);
      const width = Math.hypot(mat.elements[0], mat.elements[2]);
      if (centre.y < 39.5 || width < 0.405) continue;
      const base = centre.y - mat.elements[5] / 2;
      levels.add(Math.round(base * 100));
      for (const [dx, dz] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        ray.ray.origin.set(centre.x + dx * width * 0.48, base + 0.75, centre.z + dz * width * 0.48);
        const hit = ray.intersectObjects(ledges, false)[0];
        if (!hit || hit.point.y < base - 0.05)
          throw Error("Unsupported lantern post at " + centre.toArray());
      }
    }
  }
  expect(levels.size).toBe(2);
});

test("the four A3 characters sit on the front stones and leave openings through to them", () => {
  const letters = hallLetters({ uniforms: {} } as Light);
  letters.updateMatrixWorld();
  const elevation = new T.Box3().setFromObject(letters);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 2);
  // Local outline coordinates in the centre of a stroke and in each counter.
  function probe(index: number, u: number, v: number, solid: boolean) {
    const x = (index - 1.5) * 1.19 + (u - 50) * 0.0074;
    const y = 9.58 + (50 - v) * 0.0072;
    ray.ray.origin.set(x, y, 2);
    const joint = ray.intersectObject(hall.root, true)[0]!.point.z;
    expect(joint).toBeCloseTo(0.732, 4);
    expect(elevation.min.z).toBeLessThan(joint);
    const face = ray.intersectObject(letters)[0];
    if (solid) expect(face!.point.z - joint).toBeCloseTo(0.086, 4);
    else expect(face).toBeUndefined();
  }
  probe(0, 25, 52, true);
  probe(1, 68, 45, true);
  probe(2, 50, 29, true);
  probe(3, 21, 38, true);
  probe(0, 49, 48, false);
  probe(0, 49, 73, false);
  probe(1, 24, 51, false);
  probe(3, 64, 71, false);
});

test("A3's single-sided lettering has closed returns and no slivers at the mitres", () => {
  const mesh = hallLetters({ uniforms: {} } as Light);
  const pos = mesh.geometry.getAttribute("position");
  const edges = new Set<string>();
  const tri = new T.Triangle();
  let smallest = Infinity;
  for (let i = 0; i < pos.count; i += 3) {
    tri.setFromAttributeAndIndices(pos, i, i + 1, i + 2);
    smallest = Math.min(smallest, tri.getArea());
    const corners = [tri.a, tri.b, tri.c].map((p) => p.toArray().join(","));
    for (let j = 0; j < 3; j++) edges.add(corners[j] + "|" + corners[(j + 1) % 3]);
  }
  expect(smallest).toBeGreaterThan(0.000001);
  expect(edges.size).toBe(pos.count);
  for (const edge of edges) {
    const [a, b] = edge.split("|");
    if (!edges.has(b + "|" + a)) throw Error("Open edge at " + edge);
  }
});
