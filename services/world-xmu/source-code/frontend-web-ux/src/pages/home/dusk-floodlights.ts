import * as T from "three";
import type { Campus } from "./campus";
import { span, map } from "./geography";
import { studyLight } from "./light-study";
import { terrainHeight } from "./relief";

// Light the existing courtyard lanterns and the four Yanwu Field lamp
// arrays. Each surface uses its actual paving level. Only the spill on the
// ground is omitted from the lake reflection, never the bulbs themselves.
export function floodlights(c: Campus, plazaLevel: number) {
  const points: number[] = [],
    tints: number[] = [],
    indices: number[] = [];
  const lamps: number[] = [],
    bulbs: number[] = [],
    sizes: number[] = [];
  const amber = new T.Color("#ffbd64"),
    white = new T.Color("#f3ffe0");
  function lamp(x: number, z: number, y: number, size: number, color: T.Color) {
    const p = c.project(x, z);
    lamps.push(p.x, terrainHeight(p.x, p.z) + y, p.z);
    sizes.push(size);
    bulbs.push(color.r, color.g, color.b);
  }
  function apron(
    y: number,
    x0: number,
    z0: number,
    width: number,
    depth: number,
    pitch: number,
    light: (x: number, z: number) => [T.Color, number],
    followGrade = false,
  ) {
    const cols = Math.ceil(width / pitch),
      rows = Math.ceil(depth / pitch);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const x = x0 + (width * i) / cols,
          z = z0 + (depth * j) / rows;
        const p = c.project(x, z);
        const k = points.length / 3;
        const height = followGrade ? terrainHeight(p.x, p.z) + y - plazaLevel : y;
        points.push(p.x, height, p.z);
        const [tint, amount] = light(x, z);
        const falloff = T.MathUtils.smoothstep(Math.min(i, j, cols - i, rows - j), 0, 2);
        tints.push(tint.r, tint.g, tint.b, amount * falloff);
        if (i && j) indices.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
      }
    }
  }

  c.place(-757, -337, 1.16);
  for (const x of [-28.5, -18.2, 18.2, 28.5]) {
    for (const s of [-1, 1]) lamp(x + s * 0.62, 51, 5.48, 3.41, amber);
  }
  apron(
    plazaLevel + 0.061,
    -33.2,
    49.72,
    66.4,
    19.66,
    1.31,
    (x, z) => {
      const dx = Math.abs(x) - 19.34;
      const power = 0.147 + 0.342 * Math.exp(-((dx * dx) / 109 + (z - 56) ** 2 / 80));
      return [amber, power];
    },
    true,
  );

  const { x, z } = span(map.fields.find(([id]) => id === 1485989280)![1]);
  c.place(x, z, 1.12);
  for (const a of [-49, 49]) {
    for (const s of [-1, 1]) lamp(a, 38.56 * s, 19.11, 12.4, white);
  }
  const turf = new T.Color("#9ceb67"),
    lane = new T.Color("#328adc");
  apron(terrainHeight(x, z) + 0.046, -80, -39, 160, 78, 1.66, (u, v) => {
    const radius = Math.hypot(Math.max(0, Math.abs(u) - 41), v);
    const dx = Math.abs(u) - 30,
      dz = Math.abs(v) - 23;
    const power = 0.14 + 0.148 * Math.exp(-(dx * dx + dz * dz) / 380);
    const edge = 1 - T.MathUtils.smoothstep(radius, 36, 38.5);
    return [radius < 31 ? turf : lane, power * edge];
  });

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(tints, 4));
  g.setIndex(indices);
  const mat = new T.MeshBasicMaterial({
    blending: T.AdditiveBlending,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  mat.onBeforeRender = () => {
    mat.opacity = 0.68 * studyLight.amberWeight.value + 0.52 * studyLight.nightWeight.value;
  };
  const spill = new T.Mesh(g, mat);
  spill.userData.ground = true;
  c.scene.add(spill);

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(lamps, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(bulbs, 3));
  geometry.setAttribute("size", new T.Float32BufferAttribute(sizes, 1));
  const viewport = new T.Vector4();
  const height = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { ...studyLight, height },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute float size;
      uniform float height;
      varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.z+=.2;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(size*.5*height*projectionMatrix[1][1]/max(.1,-p.z),3.,88.);
        tint=color;
      }
    `,
    fragmentShader: `
      uniform float amberWeight, nightWeight;
      varying vec3 tint;
      void main(){
        float r=2.*length(gl_PointCoord-vec2(.5));
        float strength=exp(-r*r*63.)+.44*pow(max(0.,1.-r),2.);
        gl_FragColor=vec4(tint*1.4,strength*(amberWeight+nightWeight));
        #include <colorspace_fragment>
      }
    `,
  });
  material.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport);
    height.value = viewport.w;
  };
  c.scene.add(new T.Points(geometry, material));
}
