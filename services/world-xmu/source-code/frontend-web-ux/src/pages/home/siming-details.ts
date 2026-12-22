import * as T from "three";
import { arcadeBays, furongHouses } from "./furong-plan";
import { masonry } from "./atmosphere";
import { detailDistances, detailHysteresis, hallBase } from "./siming-range";
import { terrainHeight } from "./relief";
import { hall } from "./shangxian";

// Right, up, out in the local frame of the existing façade. A part may
// repeat hundreds of times without expanding the vertex or colour buffer.
type Fit = [x: number, y: number, z: number, w?: number, h?: number, d?: number, yaw?: number];
type Parts = Record<string, Fit[]>;

function attach(
  model: T.Group,
  materials: { paint: T.Material; glass: T.Material },
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  yaw: number,
  distance: number,
  parts: Parts,
) {
  const near = new T.Group();
  const matrix = new T.Matrix4();
  const scale = new T.Vector3();
  for (const [name, instances] of Object.entries(parts)) {
    const source = model.getObjectByName(name);
    if (!(source instanceof T.Mesh) || !source.geometry.hasAttribute("color"))
      throw new Error("Missing architectural detail " + name);
    const surface =
      name === "Casement" || name === "Sash" || name === "Curtain"
        ? materials.glass
        : materials.paint;
    const mesh = new T.InstancedMesh(source.geometry, surface, instances.length);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = name === "Pendant" || name === "Corbel";
    for (const [i, [u, v, w, sx = 1, sy = 1, sz = 1, angle = 0]] of instances.entries()) {
      matrix
        .makeRotationY(angle)
        .scale(scale.set(sx, sy, sz))
        .setPosition(u, v, w);
      mesh.setMatrixAt(i, matrix);
    }
    near.add(mesh);
  }
  const lod = new T.LOD();
  lod.position.set(x, y, z);
  lod.rotation.y = yaw;
  lod.addLevel(near, 0);
  // The normal campus meshes remain available at every distance.
  lod.addLevel(new T.Group(), distance, detailHysteresis);
  parent.add(lod);
}

function eaves() {
  const Pendant: Fit[] = [],
    Tile: Fit[] = [],
    Beam: Fit[] = [];
  // Same sixth-power corner lift and inset gallery as jiannan.ts.
  // The gallery has four decorated column heads. The side roofs
  // use them only at the projecting corners (建南大会堂/01 and 02).
  for (const [y, width, front, gap, columns] of [
    [18.26, 45.25, 2.005, 13, [20.4]],
    [22.11, 28.96, 2.595, 7.24, [12.6]],
    [23.88, 15.2, 3.08, 0, [2.2, 6.06]],
  ] as const) {
    for (const side of [-1, 1]) {
      const half = width / 2;
      const rise = (x: number) => y + 1.02 * (x / half) ** 6;
      for (const x of columns) Pendant.push([side * x, rise(x) - 0.3, front - 0.22, 1, 0.85, 0.61]);
      const tiles = Math.round((half - gap) / 0.308);
      for (let i = 0; i < tiles; i++) {
        const x = gap + ((i + 0.5) * (half - gap)) / tiles;
        Tile.push([side * x, rise(x) + 0.015, front + 0.117, 1.15, 1.14, 1.12]);
      }
    }
  }
  // Two brackets hang from the outside gallery posts below the upper row.
  for (const side of [-1, 1]) Pendant.push([side * 6.06, 21.93, 1.66, 0.9, 0.8, 0.59]);
  Beam.push([0, 23.55, 1.49, 0.51, 1.1, 1.19]);
  return { Pendant, Tile, Beam };
}

function stonework() {
  const Roundel: Fit[] = [
    [-9.13, 12.13, 0.176],
    [9.13, 12.13, 0.176],
  ];
  const Corbel: Fit[] = [];
  // The six lower brackets follow the three openings. The four upper
  // brackets support the red gallery (群贤楼群/01 and 03).
  for (const [y, width, front, rise, columns] of [
    [14.87, 24.23, 1.52, 3.49, [2.25, 6.75, 10.25]],
    [17.23, 17.11, 0.355, 3.58, [2.2, 6.5]],
  ] as const) {
    for (const x of columns) {
      const v = y - 0.014 + rise * 0.35 * ((2 * x) / width) ** 6;
      for (const side of [-1, 1]) Corbel.push([side * x, v, front - 0.12, 0.955, 0.69, 0.69]);
    }
  }
  return { Roundel, Corbel, Ridge: [[0, 21.16, -7.41]] as Fit[] };
}

function arcade(width: number, depth: number) {
  const Pier: Fit[] = [],
    Casement: Fit[] = [],
    Celadon: Fit[] = [];
  const { count, bay } = arcadeBays(width);
  const front = depth / 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const x = side * (5.5 + (i + 0.5) * bay);
      for (let j = 0; j < 3; j++) {
        const y = 0.41 + 3.89 * j;
        if (i + 1 < count)
          Pier.push([x + (side * bay) / 2, y + 0.086, front - 0.26, 1, j === 2 ? 0.55 : 1.01, 1]);
        Casement.push([x, y + 1.942, front - 2.36, 1.015, j === 2 ? 0.89 : 1, 1]);
        if (j === 0) continue;
        for (let k = -3; k <= 3; k++) Celadon.push([x + (k * bay) / 8, y + 0.091, front - 0.22]);
      }
    }
  }
  return { Pier, Casement, Celadon };
}

function tower() {
  const Sash: Fit[] = [],
    Curtain: Fit[] = [],
    Rosette: Fit[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a);
    for (const side of [-1, 1]) {
      const u = side * 12.13;
      Rosette.push([c * u + s * 15.454, 66.91, c * 15.454 - s * u, 1, 1, 1, a]);
    }
    // See 颂恩楼/02 and 03. Eight four-light windows between the white
    // ledges, then continuous teal glazing up to the arched lintel.
    for (let j = 0; j < 8; j++) {
      Sash.push([s * 14.982, 16.62 + j * 3.86, c * 14.982, 1, 1, 1, a]);
      Curtain.push([s * 14.965, 47.235 + j * 1.91, c * 14.965, 1, 1, 1, a]);
    }
  }
  return { Sash, Curtain, Rosette };
}

export function simingDetails(model: T.Group, name: string) {
  const group = new T.Group();
  group.name = name;
  const paint = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // Use the campus sky and night lighting for the real window panes. The
  // plaster variant leaves the model's mullions and sills intact.
  const glass = masonry();
  glass.userData.surface = "plaster";
  glass.vertexColors = true;
  const materials = { paint, glass };
  if (name === "jiannan-eaves")
    attach(
      model,
      materials,
      group,
      hall.x,
      hallBase,
      hall.z,
      hall.yaw,
      detailDistances[name],
      eaves(),
    );
  else if (name === "qunxian-carvings")
    attach(
      model,
      materials,
      group,
      -977,
      terrainHeight(-977, -250),
      -250,
      -0.437,
      detailDistances[name],
      stonework(),
    );
  else if (name === "songen-bays")
    attach(
      model,
      materials,
      group,
      -757,
      terrainHeight(-757, -337),
      -337,
      1.16,
      detailDistances[name],
      tower(),
    );
  else if (name === "furong-arcade") {
    for (const [x, z, a, w, d] of furongHouses.slice(0, 3))
      attach(
        model,
        materials,
        group,
        x,
        terrainHeight(x, z),
        z,
        a,
        detailDistances[name],
        arcade(w, d),
      );
  } else throw new Error("Unknown Siming detail " + name);
  return group;
}
