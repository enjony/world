// The visible ridges in the university's aerial tours 0, 1 and 4 sit on
// the sports side. Their heights and the off-campus field boundaries
// below are estimates. All distances are local metres.
import * as T from "three";
import { common } from "./light";
import { land } from "./landform";
import { smooth } from "./survey";

const east = 1500,
  west = -1500,
  north = -1500,
  south = 1500;
const apron = 2.55;

// A broken, wooded escarpment along the highway, then lower spurs and
// saddles beyond the residential area. Keep level benches under the streets.
function elevation(x: number, z: number, r: number) {
  if (r < 48) return land(x, z) - 0.2 + 0.1 * r;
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
    let r = -20;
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
    gl_FragColor=vec4(rgb,max(blend,grazing));
   }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "Sepang lowlands";
  return mesh;
}
