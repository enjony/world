// The visible ridges in the university's aerial tours 0, 1 and 4 sit on
// the sports side. Their heights and the off-campus field boundaries
// below are estimates. All distances are local metres.
import * as T from "three";
import { common } from "./light";
import { Finish as F, type Model, pane } from "./kit";
import { along, distance, ground, local, pose, random, smooth, type Point } from "./survey";

const east = 470,
  west = -610,
  north = -625,
  south = 304;
const apron = 2.55;

// A broken, wooded escarpment along the highway, then lower spurs and
// saddles beyond the residential area. Keep level benches under the streets.
function elevation(x: number, z: number, r: number) {
  if (r < 48) return apron - 9 * (1 - smooth(0, 48, r));
  const broad = Math.sin(0.0037 * x + 0.0022 * z) + 0.64 * Math.sin(0.0061 * z - 0.0023 * x);
  const spur = Math.sin(0.0167 * x + 0.0083 * z + 1.27 * broad);
  const fold = Math.sin(0.017 * z - 0.009 * x + spur) + 0.32 * Math.cos(0.036 * z + 0.045 * x);
  const high = smooth(772, 1080, x) * (1 - smooth(200, 895, z));
  const valley = smooth(346, 760, r);
  const ridge = x - 0.26 * z + 48 * fold + 23 * spur;
  const gap = Math.abs(Math.sin(ridge * 0.0054 + 1.05));
  const gully = Math.abs(Math.cos(z * 0.047 - x * 0.016 + fold * 1.4));
  const foothills = valley * (24 + 8 * broad + 4 * fold + 5 * spur + 4 * gully);
  const crests =
    high * (0.71 + 0.13 * broad) * (24 + 57 * gap + 12 * fold + 11 * spur - 10 * gully);
  return apron + foothills + crests;
}

// The first row dives beneath the campus mesh. The last extends past the
// 2.5 km camera clip plane even from the outer corner of the ring road.
// Angular spacing grows with distance, retaining the folds on the skyline.
export function lowlands(uniforms: T.ShaderMaterial["uniforms"], small: boolean) {
  const positions: number[] = [],
    indices: number[] = [];
  const segments = small ? 56 : 76;
  const width = segments * 4;
  // The shelf is level from 48 to 292 metres. No cross rows are needed there.
  for (
    let r = 0;
    r <= 2880;
    r +=
      r < 48
        ? 16
        : r < 290
          ? 244
          : r < 1150
            ? small
              ? 51
              : 36
            : r < 1860
              ? 49
              : r < 2250
                ? 96
                : 310
  ) {
    const xmin = west - r,
      xmax = east + r,
      zmin = north - r,
      zmax = south + r;
    const row = positions.length / 3;
    function append(x: number, z: number) {
      const i = positions.length / 3;
      positions.push(x, elevation(x, z, r), z);
      if (row) {
        const j = i === row + width - 1 ? row : i + 1;
        indices.push(i - width, j - width, i, i, j - width, j);
      }
    }
    for (let i = 0; i < segments; i++) append(xmin + ((xmax - xmin) * i) / segments, zmin);
    for (let i = 0; i < segments; i++) append(xmax, zmin + ((zmax - zmin) * i) / segments);
    for (let i = 0; i < segments; i++) append(xmax - ((xmax - xmin) * i) / segments, zmax);
    for (let i = 0; i < segments; i++) append(xmin, zmax - ((zmax - zmin) * i) / segments);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.ShaderMaterial({
    // This fringe blends into the campus relief. Let the trees and
    // buildings shade both surfaces without throwing a second ground shadow.
    transparent: true,
    uniforms,
    vertexShader: `
   uniform float uDepthOnly;
   varying vec3 p,n;
   void main(){
    if(uDepthOnly>.5){gl_Position=vec4(2.,0.,0.,1.);return;}
    p=position;n=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader:
      common +
      `
   varying vec3 p,n;
   void main(){
    vec3 ray=p-cameraPosition;
    float d=length(ray);
    vec2 tract=mat2(.964,-.265,.265,.964)*p.xz;
    float cell=noise(tract*.006);
    float edge=noise(tract*.028);
    vec3 leaf=texture2D(uGrass,tract*.015+edge*.37).rgb;
    float woodland=smoothstep(.32,.62,cell+.24*(edge-.5)+.38*smoothstep(8.,36.,p.y));
    float orchard=grain(floor((tract+edge*4.)/vec2(113.,84.)));
    vec3 soil=mix(vec3(.236,.309,.156),vec3(.462,.411,.261),orchard);
    vec3 canopy=mix(vec3(.067,.146,.113),vec3(.21,.315,.136),edge);
    vec3 colour=mix(soil,canopy,woodland);
    // At a distance only the furrow rhythm survives. Break up the rows
    // under natural forest and filter them as the field recedes.
    float detail=noise(tract*.174+vec2(2.*edge,cell*7.));
    float furrow=tract.y*.89+edge*1.86+detail;
    float rows=(1.-smoothstep(.47,2.91,fwidth(furrow)))*sin(furrow);
    colour*=.1+.38*edge+1.17*leaf.g+.67*detail+(.1-.075*woodland)*rows;
    colour*=mix(vec3(.96,1.,.86),vec3(.72,.914,1.18),woodland);
    // The divided road crosses a broad shelf in front of the hills.
    float verge=abs(p.x-702.-.119*p.z-40.*sin(.004*p.z));
    float aa=max(.4,fwidth(verge)*.67);
    float tarmac=(1.-smoothstep(14.-aa,14.+aa,verge))*smoothstep(1.6-aa,1.6+aa,verge);
    // Extend the five outward arms of the perimeter roundabouts.
    vec2 se=p.xz-vec2(391.88,205.86);
    float side=min(abs(se.y-se.x*.2096),abs(se.x+se.y*.0146));
    float feeder=max(side-8.,-min(se.x+8.,se.y+12.));
    vec2 west=p.xz+vec2(573.19,103.61);
    vec2 north=p.xz+vec2(417.16,596.59);
    vec2 east=p.xz-vec2(455.30,-488.49);
    feeder=min(feeder,max(abs(west.y-west.x*.1427)-6.,west.x));
    feeder=min(feeder,max(abs(north.x-north.y*.1088)-6.,north.y));
    feeder=min(feeder,max(abs(east.x+east.y*.316)-8.,east.y));
    float width=max(.36,fwidth(feeder)*.74);
    float link=1.-smoothstep(-width,width,feeder);
    tarmac*=1.-smoothstep(700.,1420.,abs(p.z));
    float center=(1.-smoothstep(1.26-width,1.26+width,side))*smoothstep(-6.,16.,min(se.x+8.,se.y+12.));
    float lane=1.-smoothstep(0.,aa,abs(verge-7.8));
    vec3 asphalt=vec3(.25,.28,.32)*(.89+.21*detail);
    colour=mix(colour,mix(asphalt,vec3(.32,.41,.19),center),link*(1.-smoothstep(13.,46.,p.y)));
    colour=mix(colour,asphalt+.13+.15*lane/max(1.,aa),tarmac);
    vec3 normal=normalize(n);
    vec3 rgb=finishLight(colour,p,normal,.77,shadow(p,normal),.0,0.);
    if(uLayer==0||uLayer==5||uLayer==7){
      vec3 sky=skyColor(ray/d);
      rgb=mix(rgb,sky,smoothstep(1390.,2300.,d));
    }
    vec2 margin=max(p.xz-vec2(${east}.,${south}.),vec2(${west}.,${north}.)-p.xz);
    float blend=smoothstep(24.,128.,max(margin.x,margin.y)+32.*(edge-.5));
    // Horizontal rays at road height have no underlying ground to blend
    // with. Cover the sky there, even when the gate is below the datum.
    float grazing=smoothstep(-.076,-.004,ray.y/d);
    gl_FragColor=vec4(rgb,max(max(blend,link),grazing)*smoothstep(-3.,-1.55,p.y));
   }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "Sepang lowlands";
  return mesh;
}

export type OutlyingTree = { p: Point; w: number; h: number; y?: number };

// Keep the two southern exits and the other three approaches clear of
// both the near verge trees and the taller trees growing on the shelf.
export function onExit({ x, z }: Point) {
  return (
    (x > 400 && Math.abs(z - 205.86 - (x - 391.88) * 0.2096) < 16) ||
    (z > 211 && Math.abs(x - 391.88 + (z - 205.86) * 0.0146) < 16) ||
    (z < -495 && Math.abs(x - 455.3 + (z + 488.49) * 0.316) < 16) ||
    (x < -580 && Math.abs(z + 103.61 - (x + 573.19) * 0.1427) < 16) ||
    (z < -603 && Math.abs(x + 417.16 - (z + 596.59) * 0.1088) < 16)
  );
}

export function housing(m: Model, small: boolean) {
  const rand = random(1219),
    leaves = random(783);
  const woods: OutlyingTree[][] = [];
  // Two of the short exit roads end before reaching the first raised
  // terrace. Join them to the continuation in the outlying fields.
  for (const [u, v, a, b] of [
    [4510, 1574, 4827, 1453],
    [2565, 2728, 2263, 2937],
  ] as const) {
    const start = ground(u, v),
      end = ground(a, b),
      length = distance(start, end);
    m.frame(along(start, end));
    m.box(length * 0.5 + 39, -0.29, 0, 98, 0.91, 16.2, 0x454859, F.Slate);
    if (u === 2565) m.box(length * 0.5 + 39, 0.183, 0, 98, 0.09, 2.43, 0x55683d, F.Turf);
  }
  // Short rows of tiled houses back onto planted lanes parallel to the
  // ridge. Keep the through streets continuous across the short ones.
  function estate(x: number, z: number, yaw: number, rows: number, columns: number, grey = false) {
    const frame = pose(x, z, yaw);
    m.frame(frame);
    const trees: OutlyingTree[] = [];
    woods.push(trees);
    for (const sign of [-1, 1])
      m.box(
        sign * (columns * 32 + 1),
        apron - 0.31,
        0,
        7.6,
        1.19,
        rows * 32 + 3.3,
        0x56565a,
        F.Slate,
      );
    m.box(0, apron - 0.48, -rows * 16 - 1, columns * 64 - 5.64, 1.39, 5.3, 0x58555a, F.Slate);
    for (let j = 0; j < rows; j++) {
      const d = (j - 0.5 * (rows - 1)) * 32;
      m.box(0, apron - 0.48, d + 13, columns * 64 - 5.64, 1.39, 8.9, 0x58555a, F.Slate);
      for (let i = 0; i < columns; i++) {
        const at = (i - 0.5 * (columns - 1)) * 64;
        const wall = rand() < 0.53 ? 0xd9c3ac : 0xc5b6a7;
        const tile = grey
          ? rand() < 0.56
            ? 0x69646a
            : 0x655c56
          : rand() < 0.51
            ? 0xa76555
            : 0x9e5045;
        const h = 6.36 + rand() * 1.07,
          w = 44 + rand() * 10;
        if (rand() > 0.08) {
          m.box(at, apron + 0.5 * h - 0.41, d, w, h + 0.82, 14.2, wall);
          m.box(at, apron + h * 0.74, d - 7.18, w - 0.86, 1.92, 0.37, pane, F.Glass);
          for (const s of [-1, 1]) {
            m.box(
              at,
              apron + h + 1.29,
              d + s * 3.98,
              w + 1.26,
              0.39,
              8.42,
              tile,
              F.Tile,
              0,
              s * 0.312,
            );
            m.box(at + s * 0.276 * w, apron + h * 0.7, d - 7.21, 0.81, h * 0.6, 0.79, wall);
          }
        }
        for (let k = 0; k < (small ? 2 : 3); k++) {
          const p = local(frame, at + (k - 0.91) * 17 + leaves() * 6, d - 11.64 + leaves() * 0.37);
          trees.push({ p, w: 2.77 + leaves() * 1.45, h: 6.04 + leaves() * 6.18, y: apron });
        }
      }
    }
    return [local(frame, -columns * 32 - 1, 0), local(frame, columns * 32 + 1, 0)] as const;
  }
  function lane(a: Point, b: Point) {
    m.frame(along(a, b));
    m.box(0, apron - 0.33, 0, distance(a, b) + 0.36, 1.29, 7.13, 0x54565b, F.Slate);
  }
  const sw = estate(-305, 470, -0.089, 6, 6);
  const se = estate(117, 504, 0.171, 6, 6);
  estate(-774, -354, -1.72, 5, 5, true);
  const nw = estate(-79, -769, 3.068, 4, 5, true);
  const ne = estate(258, -765, 2.986, 4, 4, true);
  lane(sw[1], se[0]);
  lane(se[1], { x: 383, z: se[1].z });
  lane(nw[0], ne[1]);
  lane(nw[1], { x: -430, z: nw[1].z });
  // The palm reserve in the eastern valley is interrupted by the highway
  // and the two roundabout exits. Plant clumps of varying ages on the
  // level shelf first, then the narrower belts bordering the houses.
  function copse(x: number, z: number, width: number, depth: number, amount: number, y?: number) {
    const group: OutlyingTree[] = [];
    for (let j = 0; j < (small ? amount * 0.68 : amount); j++) {
      const p = { x: x + (leaves() - 0.5) * width, z: z + (leaves() - 0.5) * depth };
      if (p.x > 470 && Math.abs(p.x - 702 - 0.119 * p.z - 40 * Math.sin(0.004 * p.z)) < 29)
        continue;
      if (onExit(p)) continue;
      if (leaves() > 0.83 + 0.22 * Math.sin(p.x * 0.024 + p.z * 0.04)) continue;
      group.push({ p, y, w: 6 + leaves() * 8.1, h: 8.12 + leaves() * 13 });
    }
    woods.push(group);
  }
  copse(577, -188, 113, 910, 221, apron);
  copse(479, -144, 30, 607, 102);
  copse(-720, 59, 118, 360, 94, apron);
  copse(-211, -680, 635, 12, 76, apron);
  copse(-132, 308, 575, 9, 59);
  copse(-408, 209, 250, 132, 93);
  copse(-172, 237, 91, 94, 53);
  copse(240, 361, 246, 11, 39, apron);
  // Apartment galleries with recessed glazing, exposed floor slabs
  // and projecting stair cores. The wider slab faces the sports field.
  function flats(
    x: number,
    z: number,
    yaw: number,
    floor: number,
    w: number,
    levels: number,
    blue = false,
  ) {
    m.frame(pose(x, z, yaw));
    const h = levels * 3.1;
    m.box(0, floor + 1.64, 0, w + 9.4, 4.71, 26.8, 0x886859, F.Brick);
    m.box(0, floor + 4 + h * 0.5, 0, w, h, 15.71, 0xcfc8bd);
    m.box(0, floor + 4.04 + h, 0, w + 0.94, 0.64, 17.41, 0x706d6b, F.Slate);
    const side = z > 0 ? -1 : 1;
    if (floor === 0) {
      // The near blocks stand on a recessed arcade with a teal canopy,
      // narrow shop bays, concrete returns and a paved drop-off lane.
      m.box(0, 0.02, -9, w + 14, 0.27, 47, 0xb8afa2, F.Granite);
      m.box(0, 0.16, -25.6, w + 10, 0.16, 7.95, 0x666367, F.Slate);
      m.box(0, 1.92, -13.52, w + 8.76, 3.54, 0.31, pane, F.Glass);
      m.box(0, 3.73, -15.5, w + 10, 0.49, 4.7, 0x246574, F.Steel);
      for (let i = 0; i <= 12; i++)
        m.box((i / 12 - 0.5) * (w + 9), 1.84, -16.85, 0.53, 3.46, 0.59, 0xd2bba8, F.Granite);
      for (const s of [-1, 1]) {
        const approach = blue ? 41 : 21;
        m.box(
          s * (w * 0.5 + 1),
          0.074,
          -25.6 - approach * 0.5,
          5.83,
          0.26,
          approach,
          0x666367,
          F.Slate,
        );
        m.box(s * (w * 0.5 + 0.05), 4 + h * 0.5, -0.53, 0.26, h - 0.4, 5.1, pane, F.Glass);
        m.box(s * (w * 0.5 + 0.14), 4 + h * 0.5, 2.72, 0.44, h + 0.52, 1.32, 0x998e86);
      }
    } else {
      m.box(0, floor + 0.04, side * 5, w + 12, 0.47, 38, 0x98928a, F.Granite);
      m.box(0, floor + 1.97, side * 13.5, w + 6.85, 3.26, 0.29, pane, F.Glass);
      m.box(0, floor + 0.17, side * 19.28, w + 12.4, 0.33, 6.54, 0x5e5d60, F.Slate);
    }
    m.box(0, floor + 3.9 + h * 0.5, side * 7.91, w - 1.87, h - 0.24, 0.74, pane, F.Glass);
    const bays = Math.round(w / 6.3);
    for (let i = 0; i <= bays; i++) {
      const core = i === Math.floor(bays * 0.5);
      m.box(
        w * (i / bays - 0.5),
        floor + 4.18 + h * 0.5,
        side * (core ? 9.14 : 8.51),
        core ? 5.76 : 1.34,
        h + (core ? 2.1 : 0.78),
        core ? 3.76 : 1.51,
        blue && core ? 0x3e73a3 : 0xe7e0d6,
      );
    }
    if (blue)
      for (const s of [-1, 1])
        for (const t of [1, 2])
          m.box(s * t * 6.4, 4 + h * 0.5, -9.61, 4.07, h - 0.19, 2.02, 0x377ab9, F.Steel);
    for (let i = 1; i < levels; i++) {
      const y = floor + 4 + 3.1 * i;
      m.box(0, y, side * 8.26, w + 0.26, 0.51, 1.87, 0xccbdb3);
      if (floor === 0 && !blue)
        for (const s of [-1, 1]) {
          m.box(s * w * 0.287, y, -9.31, 12.26, 0.33, 3.11, 0xe6dbcf);
          m.box(s * w * 0.287, y + 0.74, -10.66, 12.14, 0.86, 0.23, 0x8a9b9f, F.Steel);
        }
    }
    for (const s of [-1, 1]) m.box(w * 0.297 * s, floor + h + 5.38, 1, 7.4, 2.82, 9.76, 0xd4cdbf);
  }
  // Low, red-roofed apartments behind the strip of shops.
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < (j ? 7 : 4); i++) {
      const x = 180 + i * 25.9,
        z = 253 + j * 36 + (x - 180) * 0.158;
      m.frame(pose(x, z, 1.414));
      m.box(0, 4.5, 0, 29.1, 13.03, 12.52, 0xe0cfc4);
      m.box(0, -0.23, 12.32, 36, 0.74, 5.72, 0x696462, F.Slate);
      for (const s of [-1, 1]) {
        m.box(0, 11.85, s * 3.49, 30.27, 0.38, 7.38, 0xa25a48, F.Tile, 0, s * 0.281);
        m.box(s * 14.62, 5.57, 0, 0.48, 11.14, 3.21, 0xb98b80);
        for (let k = 0; k < 3; k++)
          m.box(s * 14.89, 2.1 + 3.45 * k, 0, 0.14, 1.39, 1.85, pane, F.Glass);
        for (let k = 0; k < 3; k++)
          m.box(0, 2.12 + 3.45 * k, s * 6.31, 28.69, 1.51, 0.16, pane, F.Glass);
        for (let k = -1; k <= 1; k++) m.box(k * 9.7, 5.58, s * 6.52, 0.88, 11.14, 1.17, 0xcda99e);
      }
    }
  }
  flats(307, 246, -0.146, 0, 66, 10);
  flats(-239, 173, -0.243, 0, 51, 6, true);
  for (let j = 0; j < 4; j++)
    flats(-372 + j * 47, -832 - j * 21, -0.09, apron, 34, [24, 29, 22, 20][j]!);
  for (let j = 0; j < 3; j++) flats(-455 + j * 49, 585 + j * 8, -0.109, apron, 37, 17 - j * 2);
  return woods;
}
