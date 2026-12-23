import * as T from "three";
import { bridge, bridgeLength, island, islandRails, spanHeight } from "./landform";
import { common, transparentOverlay, type Light } from "./light";
import { waterfrontRanges } from "./waterfront";

// The two landings share one optical surface per pane, open on both
// sides. Keep the opaque posts, fittings, deck and water in the depth
// buffer so they occlude glass and are visible through it in the mirror.
function balustrades(light: Light) {
  const positions: number[] = [],
    indices: number[] = [];
  for (const { x, z, w, d } of islandRails) {
    const i = positions.length / 3;
    for (const s of [-0.5, 0.5])
      positions.push(x + s * w, 0.235, z + s * d, x + s * w, 1.215, z + s * d);
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.ShaderMaterial({
    uniforms: light.uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
   varying vec3 p,n;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader:
      common +
      `
   varying vec3 p,n;
   void main(){
    vec3 eye=normalize(cameraPosition-p);
    vec3 ray=reflect(-eye,n);
    // Thin clear glass. Combine both air/glass faces before compositing
    // once over the real view. Use the same sky as the lake at grazing
    // angles, fading to a muted ground reflection below the horizon.
    float mu=sat(abs(dot(n,eye)));
    float f=.04+.96*pow(1.-mu,5.);
    float reflection=2.*f/(1.+f);
    float aa=max(.001,.5*fwidth(p.y));
    float contact=1.-smoothstep(.018-aa,.018+aa,p.y-.235);
    float tint=(1.-reflection)*(.094+.57*contact);
    vec3 environment=mix(vec3(.25,.32,.31)*(1.-uNight*.79),skyColor(ray),smoothstep(-.13,.09,ray.y));
    vec3 glass=mix(vec3(.24,.51,.47),vec3(.23,.32,.3),contact)*(1.-uNight*.87);
    float opacity=reflection+tint;
    vec3 color=(reflection*environment+tint*glass)/opacity;
    gl_FragColor=vec4(haze(color,p),opacity);
   }`,
  });
  material.forceSinglePass = true;
  const panes = new T.Mesh(geometry, material);
  panes.name = "Island glass";
  panes.rotation.y = island.yaw;
  panes.position.set(island.x, 0, island.z);
  return panes;
}

// The two inset guide lights in tour 223 sit on the bridge axis between
// adjacent pairs of warm shoes. Fit each half to the actual deck chord.
function guides(light: Light) {
  const step = bridgeLength / 28;
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (const centre of [-5 * step, 5 * step]) {
    const i = positions.length / 3,
      h = spanHeight(centre);
    for (const x of [-0.64, 0, 0.64]) {
      const end = spanHeight(centre + Math.sign(x) * step);
      const y = h + ((end - h) * Math.abs(x)) / step + 0.017;
      for (const z of [-0.38, 0.38]) {
        positions.push(centre + x, y, z);
        uv.push(x, z);
      }
    }
    for (const j of [i, i + 2]) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const lamps = new T.Mesh(
    geometry,
    transparentOverlay(light, {
      uniforms: { uNight: light.uniforms.uNight },
      vertexShader: `
   varying vec2 metres;
   void main(){
    metres=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
      fragmentShader: `
   varying vec2 metres;
   uniform float uNight;
   void main(){
    float r=length(metres),aa=max(.001,.52*fwidth(r));
    float bezel=1.-smoothstep(.067-aa,.067+aa,r);
    float lens=1.-smoothstep(.043-aa,.043+aa,r);
    float falloff=length(metres*vec2(.58,1.));
    float spill=uNight*min(.94,1.55*exp(-9.*falloff))*(1.-smoothstep(.25,.36,falloff))*(1.-bezel);
    vec3 rim=vec3(.37,.36,.35)*(1.-.72*uNight);
    vec3 blue=mix(vec3(.096,.147,.21),vec3(.28,.59,1.),uNight);
    blue+=vec3(.71,.4,0.)*uNight*(1.-smoothstep(.018,.044+aa,r));
    vec3 lamp=mix(rim,blue,lens);
    vec3 c=lamp*bezel+vec3(.062,.209,1.)*spill;
    float alpha=bezel+spill;
    gl_FragColor=vec4(c/max(.0001,alpha),alpha);
   }`,
    }),
  );
  lamps.name = "Bridge guide lights";
  lamps.position.set(bridge.x, 0, bridge.z);
  lamps.rotation.y = bridge.yaw;
  return lamps;
}

export function waterfrontDetail(light: Light, small: boolean) {
  const range = waterfrontRanges(small);
  const group = new T.Group(),
    glass = balustrades(light),
    markers = guides(light);
  group.add(glass, markers);
  group.visible = false;
  return {
    group,
    update(eye: T.Vector3) {
      group.visible = true;
      glass.visible = eye.distanceTo(glass.position) < range.glass;
      markers.visible = eye.distanceTo(markers.position) < range.guide;
    },
  };
}
