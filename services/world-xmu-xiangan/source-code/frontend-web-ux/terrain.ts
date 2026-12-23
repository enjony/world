import { hillPaths } from "./hill";
import { southAxis } from "./south-axis";
import * as T from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { elevation } from "./elevation";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Centre lines for the library frontage and the three college avenues.
export const collegeRoads = [
  [
    [-345, 282],
    [-225, 227],
    [-131, 178],
    [-67, 158],
    [1, 158],
    [114, 166],
    [228, 175],
    [260, 150],
  ],
  [
    [1, 158],
    [0, -10],
  ],
  [
    [114, 166],
    [130, -3],
  ],
  [
    [228, 175],
    [243, 2],
  ],
  [
    [-345, 282],
    [-394, 278],
  ],
  [
    [-225, 227],
    [-145, 270],
  ],
];
// Project each estimated doorway axis onto its adjoining road centreline.
const approaches = [
  { x: -67, z: 147, angle: 0, width: 32, path: 0, segment: 3 },
  { x: -262.51, z: 231.67, angle: 0.43, width: 12, path: 0, segment: 0 },
  { x: -174.69, z: 181.58, angle: 0.36, width: 12, path: 0, segment: 1, steps: true },
  { x: 27.23, z: 77.6, angle: -Math.PI / 2 - 0.105, width: 10, path: 1, segment: 0 },
  { x: 132.25, z: 86.28, angle: -Math.PI / 2 - 0.105, width: 9, path: 2, segment: 0 },
  { x: 62.29, z: 145.65, angle: -0.105, width: 11, path: 0, segment: 4 },
  { x: 170.29, z: 154.65, angle: -0.105, width: 11, path: 0, segment: 5 },
].map((a) => {
  const [p, q] = collegeRoads[a.path].slice(a.segment, a.segment + 2);
  const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
  const road =
    ((p[0] - a.x) * Math.cos(yaw) - (p[1] - a.z) * Math.sin(yaw)) / Math.sin(a.angle - yaw);
  return { ...a, yaw, road };
});

export function nearCollegeRoad(x: number, z: number) {
  if (x < -407 || x > 272 || z < -21 || z > 295) return false;
  // The relocated western classrooms occupy part of the old plaza grove.
  const westX = x + 294,
    westZ = z - 163;
  if (
    Math.abs(westX * Math.cos(0.43) - westZ * Math.sin(0.43)) < 47 &&
    Math.abs(westX * Math.sin(0.43) + westZ * Math.cos(0.43)) < 79
  )
    return true;
  for (const a of approaches) {
    const dx = x - a.x,
      dz = z - a.z;
    const along = dx * Math.sin(a.angle) + dz * Math.cos(a.angle);
    if (
      along >= -3 &&
      along <= a.road &&
      Math.abs(dx * Math.cos(a.angle) - dz * Math.sin(a.angle)) < a.width / 2 + 2
    )
      return true;
  }
  return collegeRoads.some((path) =>
    path.slice(1).some(([u, v], i) => {
      const [a, b] = path[i],
        dx = u - a,
        dz = v - b;
      const t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - a - t * dx, z - b - t * dz) < 11;
    }),
  );
}

function collegePaving(model: T.Group) {
  const stone: T.BufferGeometry[] = [];
  const paint: T.BufferGeometry[] = [];
  for (const a of approaches) {
    const { yaw } = a;
    const dx = Math.sin(a.angle),
      dz = Math.cos(a.angle);
    const length = a.road - 5.1;
    const slab = new T.BoxGeometry(a.width, 0.48, length, 8, 1, Math.ceil(length))
      .rotateY(a.angle)
      .translate(a.x + (dx * length) / 2, 0.14, a.z + (dz * length) / 2);
    stone.push(drape(slab));
    // The Wenxuan foundation sits about a metre above the sloping verge.
    if (a.steps) {
      const top = elevation(-199, 117);
      for (let i = 0; i < 5; i++) {
        const t = 0.3 + 0.6 * i;
        stone.push(
          new T.BoxGeometry(9, 1.5, 0.6)
            .rotateY(a.angle)
            .translate(a.x + dx * t, top - 0.75 - i * 0.14, a.z + dz * t),
        );
      }
    }
    const x = a.x + dx * a.road,
      z = a.z + dz * a.road;
    for (let i = -5; i <= 5; i++) {
      const t = i * 0.84;
      paint.push(
        drape(
          new T.BoxGeometry(0.43, 0.025, 4, 1, 1, 4)
            .rotateY(yaw)
            .translate(x + t * Math.cos(yaw), 0.57, z - t * Math.sin(yaw)),
        ),
      );
    }
  }
  for (const [name, parts, color] of [
    ["CollegeFootways", stone, 0xd4cfbf],
    ["CollegeCrossings", paint, 0xf7f4e7],
  ] as const) {
    const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ color }));
    mesh.name = name;
    mesh.userData.visualProxy = name === "CollegeCrossings";
    mesh.receiveShadow = true;
    model.add(mesh);
  }
}
function routeCollegeRoads(mesh: T.Mesh) {
  if (
    /^Roads/.test(mesh.name) &&
    !Array.isArray(mesh.material) &&
    ["73583e", "679751", "407b63", "91b55b", "347361"].includes(mesh.material.name)
  ) {
    const g = mesh.geometry,
      p = g.attributes.position;
    const keep: number[] = [];
    for (let i = 0; i < g.index!.count; i += 3) {
      const face = [0, 1, 2].map((j) => g.index!.getX(i + j));
      if (face.some((j) => nearCollegeRoad(p.getX(j), p.getZ(j)))) continue;
      keep.push(...face);
    }
    g.setIndex(keep);
  }
  const layer = ["Roads", "Roads001", "Roads002"].indexOf(mesh.name);
  if (layer < 0) return;
  const g = mesh.geometry,
    p = g.attributes.position;
  // The source contains 22 independent rectangular segments per layer.
  if (p.count !== 528 || g.index?.count !== 792) throw Error("Review changed GLB road layout");
  const keep: number[] = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const segment = Math.floor(g.index.getX(i) / 24);
    if ([0, 1, 2, 3, 10, 11, 12].includes(segment)) continue;
    keep.push(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2));
  }
  g.setIndex(keep);
  const pieces: T.BufferGeometry[] = [];
  for (const path of collegeRoads)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i];
      const length = Math.hypot(u - x, v - z);
      if (layer === 2) {
        const angle = Math.atan2(u - x, v - z);
        for (let t = 5; t < length - 2; t += 9) {
          const px = x + t * Math.sin(angle),
            pz = z + t * Math.cos(angle);
          if (
            approaches.some(
              (a) =>
                Math.hypot(
                  px - a.x - a.road * Math.sin(a.angle),
                  pz - a.z - a.road * Math.cos(a.angle),
                ) < 5,
            )
          )
            continue;
          if (collegeRoads.some((line) => line.some(([a, b]) => Math.hypot(px - a, pz - b) < 8)))
            continue;
          pieces.push(
            new T.BoxGeometry(0.16, 0.025, 3.6, 1, 1, 4).rotateY(angle).translate(px, 0.57, pz),
          );
        }
        continue;
      }
      const width = [14, 10][layer];
      const y = [0.315, 0.475][layer];
      pieces.push(
        new T.BoxGeometry(width, 0.15, length + 1, 5, 1, Math.ceil(length / 2))
          .rotateY(Math.atan2(u - x, v - z))
          .translate((x + u) / 2, y, (z + v) / 2),
      );
      // Cover the outside wedge where the western approach changes bearing.
      if (x === -345 && z === 282 && u > x)
        pieces.push(new T.BoxGeometry(width, 0.15, width, 7, 1, 7).translate(x, y + 0.01, z));
    }
  const replacement = new T.Mesh(drape(mergeGeometries(pieces)), mesh.material);
  // Match the lower extension road at the west junction by gradually
  // reducing the height of all three layers over the last 30 metres.
  const vertices = replacement.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const blend = T.MathUtils.clamp((-vertices.getX(i) - 360) / 30, 0, 1);
    vertices.setY(i, vertices.getY(i) - blend * [0.24, 0.33, 0.33][layer]);
  }
  replacement.geometry.computeVertexNormals();
  replacement.geometry.computeBoundingBox();
  replacement.geometry.computeBoundingSphere();
  replacement.name = "College" + mesh.name;
  replacement.receiveShadow = true;
  mesh.parent!.add(replacement);
}

export function drape(g: T.BufferGeometry) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + elevation(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
export function gradeCampus(model: T.Group) {
  model.userData.elevation = elevation;
  const plaza = new TessellateModifier(2, 16);
  const subdivide = new TessellateModifier(9, 13);
  for (const mesh of [...model.children] as T.Mesh[]) {
    if (!mesh.isMesh) continue;
    routeCollegeRoads(mesh);
    if (mesh.name.startsWith("XA06_Lin_Jican_")) {
      mesh.position.y += elevation(358, -311);
      continue;
    }
    if (mesh.name.startsWith("Terrain")) {
      model.remove(mesh);
      continue;
    }
    if (mesh.name.startsWith("XA03") || mesh.name.startsWith("BridgeRail")) {
      mesh.position.y += elevation(-100, -95);
      continue;
    }
    const g = mesh.geometry;
    g.computeBoundingBox();
    const bounds = g.boundingBox!,
      c = bounds.getCenter(new T.Vector3());
    if (
      bounds.max.y < 2 &&
      Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) > 32
    ) {
      mesh.geometry = drape((mesh.name === "Roads003" ? plaza : subdivide).modify(g));
      g.dispose();
    } else if (/^(Roads|XA05|XA16)/.test(mesh.name) && bounds.max.x - bounds.min.x > 200) {
      drape(g);
    } else {
      mesh.position.y += elevation(c.x, c.z);
    }
  }
  southAxis(model);
  collegePaving(model);
  hillPaths(model);
  const geometry = new T.PlaneGeometry(2070, 1820, 414, 364)
    .rotateX(-Math.PI / 2)
    .translate(-210, -0.08, -385);
  drape(geometry);
  const terrain = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color: 0xbfd593, roughness: 1 }),
  );
  terrain.name = "CampusTerrain";
  terrain.receiveShadow = true;
  model.add(terrain);
  const contourMaterial = new T.ShaderMaterial({
    vertexShader: `
      varying float height;
      void main(){
        height=position.y+0.08;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader: `
      varying float height;
      void main(){
        float band=height/5.0;
        float width=fwidth(band);
        float delta=abs(fract(band+0.5)-0.5);
        float line=width<0.0001?0.0:1.0-smoothstep(0.0,width*1.2,delta);
        vec3 meadow=mix(vec3(.14,.42,.31),vec3(.74,.72,.28),smoothstep(5.,32.,height));
        vec3 tint=mix(meadow,vec3(.56,.20,.08),smoothstep(32.,70.,height));
        gl_FragColor=vec4(mix(tint,vec3(.04,.095,.05),line*.78),1.);
        #include <colorspace_fragment>
      }`,
  });
  const natural = terrain.material;
  return (enabled: boolean) => {
    (terrain as T.Mesh).material = enabled ? contourMaterial : natural;
  };
}
