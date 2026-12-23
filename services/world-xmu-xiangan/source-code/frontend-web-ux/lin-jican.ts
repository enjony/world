import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Adjust source-space road endpoints before gradeCampus subdivides the GLB.
export function linJican(model: T.Group) {
  for (const mesh of [...model.children] as T.Mesh[]) {
    if (mesh.name.startsWith("XA06_Lin_Jican")) model.remove(mesh);
    if (!/^XA05_East_roads(00[12])?$/.test(mesh.name)) continue;
    const g = mesh.geometry,
      p = g.attributes.position;
    // The new avenue at x=415 replaces the entire old northbound leg.
    const indices: number[] = [];
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const face = [i, i + 1, i + 2].map((j) => g.index?.getX(j) ?? j);
      if (face.every((j) => Math.abs(p.getX(j) - 350) < 8 && [-301, -383].includes(p.getZ(j))))
        continue;
      if (
        face.every((j) => p.getX(j) >= 329.5 && p.getX(j) <= 416 && Math.abs(p.getZ(j) + 301.5) < 8)
      )
        continue;
      indices.push(...face);
    }
    g.setIndex(indices);
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
  const parts = new Map<string, T.BufferGeometry[]>();
  function add(c: string, g: T.BufferGeometry) {
    if (!parts.has(c)) parts.set(c, []);
    parts.get(c)!.push(g);
  }
  function box(c: string, x: number, z: number, w: number, d: number, y: number, h: number) {
    add(c, new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
  }
  const stone = "e2d2b5",
    brick = "b46047",
    glass = "486578";
  // The east and west wings frame a low central terrace.
  box("dedbd1", 358, -311, 39, 102, 0, 0.38);
  box("cbc9c0", 358, -324, 19, 74, 0.38, 10);
  for (const side of [-1, 1]) {
    const x = 358 + side * 14;
    for (const z of [-347, -311]) {
      box(brick, x, z, 11, 29, 0.38, 13);
      box(stone, x, z, 12, 30, 13.38, 0.6);
      for (const s of [-1, 1]) {
        add(
          "ab482f",
          new T.BoxGeometry(7.4, 0.34, 31).rotateZ(-s * 0.48).translate(x + s * 3.2, 15.56, z),
        );
        for (let j = -3; j <= 3; j++) {
          box(stone, x + s * 5.6, z + j * 4, 0.46, 0.52, 0.38, 13);
          for (let floor = 0; floor < 3; floor++)
            box(glass, x + s * 5.51, z + j * 4 + 1.5, 0.1, 2.2, 1.53 + floor * 4.2, 2.25);
        }
      }
      box("e9c3a8", x, z, 0.55, 31, 17.25, 0.35);
      for (const end of [-1, 1]) {
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute([-6, 0, 0, 6, 0, 0, 0, 3.4, 0], 3));
        g.setIndex(end === 1 ? [0, 1, 2] : [2, 1, 0]);
        g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
        g.computeVertexNormals();
        add(brick, g.translate(x, 13.96, z + end * 14.5));
      }
    }
    box(glass, x, -329, 9, 7, 0.38, 10);
    box(stone, x, -329, 10, 7, 10.38, 0.5);
  }
  for (const z of [-346, -331, -316, -301]) {
    add(stone, new T.CylinderGeometry(2.4, 2.4, 0.6, 20).translate(358, 10.68, z));
    add("99bec6", new T.CylinderGeometry(2, 2, 0.15, 20).translate(358, 11.05, z));
  }
  // Rounded south hall and projecting entrance canopy.
  for (const [c, r, y, h] of [
    [stone, 18, 0.38, 1],
    [brick, 17, 1.38, 10],
    [stone, 18, 11.38, 0.6],
    ["ab482f", 17.5, 11.98, 1],
  ] as const)
    add(c, new T.CylinderGeometry(r, r, h, 48).scale(1, 1, 0.77).translate(358, y + h / 2, -278));
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.19;
    for (let j = 0; j < 2; j++)
      add(
        glass,
        new T.BoxGeometry(2.1, 2.6, 0.38)
          .rotateY(a)
          .translate(358 + 17 * Math.sin(a), 3.5 + j * 4, -278 + 13.1 * Math.cos(a)),
      );
  }
  box("f4ebdc", 358, -263, 14, 7, 5.5, 0.55);
  box(glass, 358, -264.8, 5, 0.25, 0.38, 3.6);
  for (const x of [355.5, 358, 360.5]) box(stone, x, -264.6, 0.1, 0.15, 0.38, 3.6);
  for (const x of [352, 364]) box(stone, x, -261, 0.65, 0.65, 0, 5.5);
  for (const [c, geos] of parts) {
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color: "#" + c, name: c }),
    );
    mesh.name = "XA06_Lin_Jican_" + c;
    mesh.userData.visualProxy = c === "f4ebdc";
    mesh.castShadow = mesh.receiveShadow = true;
    model.add(mesh);
  }
}
