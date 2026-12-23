import { gradeTiles } from "./grades";
import { waterLevels } from "./heightmap";
import { noise } from "./noise";
import * as T from "three";
import { map, span, type Outline, type Pair } from "./geography";
import type { Game } from "./game";

export function surface(p: Outline, holes: Outline[] = []) {
  const points = (ring: Outline) => ring.map(([x, z]) => new T.Vector2(x, -z));
  const shape = new T.Shape(points(p));
  for (const ring of holes) shape.holes.push(new T.Path(points(ring)));
  return new T.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}
export function walls(game: Game, outline: Outline, height: number) {
  game.obstacles.push({ ...span(outline), height, outline });
}
export function ground(scene: T.Scene, game: Game, roadMap: T.CanvasTexture, gate = false) {
  for (const _ of groundSections(scene, game, roadMap, gate)) {
    /* drain */
  }
}
export function* groundSections(
  scene: T.Scene,
  game: Game,
  roadMap: T.CanvasTexture,
  gate = false,
) {
  const add = (p: Outline, y: number, color: string, holes?: Outline[]) => {
    const mesh = new T.Mesh(surface(p, holes), terrainMaterial(color));
    mesh.userData.ground = true;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  // Continue the coast beyond the playable polygon so its survey cut line
  // does not become an artificial straight cliff in aerial views.
  const horizon: Outline = [
    [163, 856],
    [309, 997],
    [464, 1057],
    [667, 991],
    [849, 1021],
    [1128, 1188],
    [1481, 1168],
    [1717, 1036],
    [2081, 1081],
    [2850, 1322],
    [3850, 2170],
    [3850, -3500],
    [-3890, -3500],
    [-3890, -1909],
    [-2515, -985],
  ];
  const shoreline = [...map.land.slice(0, -4), ...horizon];
  const land = new T.Shape(shoreline.map(([x, z]) => new T.Vector2(x, -z)));
  const grass = terrainMaterial("#839b52");
  const plain = new T.Mesh(
    new T.ShapeGeometry(land).rotateX(-Math.PI / 2),
    terrainMaterial("#839b52"),
  );
  plain.position.y = -0.11;
  plain.receiveShadow = plain.userData.ground = true;
  scene.add(plain);
  yield* gradeTiles(scene, grass, roadMap, gate);
  for (const [id, p] of map.water) {
    const islands = map.waterHoles[id] ?? [];
    if (id !== 177695044 && id !== 152570681) add(p, waterLevels[id]! + 0.032, "#378481", islands);
    for (const island of islands) add(island, waterLevels[id]! + 0.025, "#839b52");
    walls(game, p, 0.01);
  }
}
export function segments(
  p: Outline,
  callback: (x: number, z: number, len: number, angle: number, a: Pair, b: Pair) => void,
) {
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!,
      b = p[i]!,
      dx = b[0] - a[0],
      dz = b[1] - a[1];
    callback((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(dx, dz), Math.atan2(-dz, dx), a, b);
  }
}
// The terrain and lakes share a low-resolution contact and shoreline map.
// The canopy loader supplies it only after the player leaves street level.
export const overviewShade = {
  siteMap: { value: null as T.Texture | null },
  siteWeight: { value: 0 },
};

// Grain and mowing bands break up large stretches of lawn and the athletics pitch.
function terrainMaterial(color: string) {
  const mat = new T.MeshLambertMaterial({ color });
  mat.userData.surface = color === "#839b52" ? "grass" : color === "#cfb487" ? "sand" : "";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    Object.assign(shader.uniforms, overviewShade);
    shader.vertexShader =
      "varying vec3 lawnWorld; varying vec2 lawn;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 lawnWorld=position; lawn=position.xz+position.y*vec2(.18,.27);
 `,
      );
    shader.fragmentShader =
      "varying vec3 lawnWorld; varying vec2 lawn; uniform sampler2D grain, siteMap; uniform float siteWeight;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 // The elevation grid carries the road paint too. Classify the
 // unlit pigment, before adding damp spots, shadows or weathering.
 vec3 groundInk=diffuseColor.rgb;
 bool vegetation=groundInk.g>1.23*groundInk.r;
 bool tar=groundInk.r<.235 && groundInk.b>groundInk.r*.91 && !vegetation;
 bool beach=groundInk.r>.55 && groundInk.b<groundInk.r*.431 && groundInk.b>.167;
 bool pavingStone=!vegetation && !tar && !beach && groundInk.r>1.12*groundInk.g && groundInk.r>.285 && groundInk.r<.82 && groundInk.b<groundInk.r;
 float campusFinish=vegetation?1.:tar?0.:beach?2.:pavingStone?5.:-1.;
 float slope=1.-abs(normalize(cross(dFdx(lawnWorld),dFdy(lawnWorld))).y);
 float shade=texture2D(grain,lawn*.00065).r;
 float blades=texture2D(grain,lawn*.17).r;
 float variation=texture2D(grain,lawn*.006).r;
 float loam=texture2D(grain,lawn*.00023).r;
 float dry=smoothstep(.53,.85,loam*.37+shade*.26+variation*.37);
 float wear=texture2D(grain,lawnWorld.xz*.041).r;
 float aggregate=texture2D(grain,lawnWorld.xz*.46).r;
 float turfLight=.27+.47*shade+.46*blades+.36*variation;
 float mineralLight=.94+.22*(wear-.5)+.18*shade+.39*(aggregate-.5)+.13*(variation-.5);
 diffuseColor.rgb*=vegetation?turfLight:mineralLight;
 if(tar) diffuseColor.rgb*=vec3(1.017,.98,.911)*(.9+.14*loam+.14*blades);
 if(beach) diffuseColor.rgb*=.974+.058*sin(lawn.x*14.+lawn.y*3.18+wear+variation*4.2);
 if(diffuseColor.g>1.23*diffuseColor.r)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.174,.123)*(.6+.65*variation+.28*blades),smoothstep(.12,.47,slope));
 if(diffuseColor.g>1.23*diffuseColor.r)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.196,.083),dry*.68);
 if(diffuseColor.g>1.8*diffuseColor.r)diffuseColor.rgb*=.9+.1*step(0.,cos((lawn.x*.981+lawn.y*.193)*.58));
 #ifdef USE_MAP
 if(siteWeight>.001){
  float ao=texture2D(siteMap,vMapUv).r;
  if (diffuseColor.g>1.18*diffuseColor.r) {
   float wet=smoothstep(.24,.74,loam*.62+variation*.38);
   vec3 turf=mix(vec3(.073,.177,.059),vec3(.164,.293,.074),wet)*(.72+.5*variation);
   diffuseColor.rgb=mix(diffuseColor.rgb,turf,.79*siteWeight);
  }
  diffuseColor.rgb*=mix(vec3(1.),vec3(.96,1.,1.04)*ao,siteWeight);
 }
 #endif
 `,
      );
  };
  return mat;
}
