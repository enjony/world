import { streamTexture } from "./daylight";
import * as T from "three";

// A curved spine with tapered blades. All palms share this one indexed geometry.
export function frond(count: number) {
  const v: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  function strip(a: number[], b: number[], c: number[], d: number[], light: number) {
    const i = v.length / 3;
    v.push(...a, ...b, ...c, ...d);
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    for (const f of [0.62, 0.72, 1, 1.1]) colors.push(light * f, light * f, light * f);
  }
  const y = (t: number) => t * (3.85 - 4.35 * t);
  for (let j = 0; j < count; j++) {
    const t = j / count,
      u = t + 1 / count,
      w = 0.78 * Math.pow(Math.sin(Math.PI * (t * 0.87 + 0.13)), 0.7);
    strip(
      [-0.04, y(t), 4 * t],
      [0.04, y(t), 4 * t],
      [-0.036, y(u), 4 * u],
      [0.036, y(u), 4 * u],
      1,
    );
    for (const s of [-1, 1]) {
      const x = s * w * (0.91 + 0.15 * Math.sin(j * 4 + s)),
        z = 4 * t + 0.26 + t * 0.36 + 0.06 * Math.sin(j * 3.1 + s),
        tip = y(t) - w * (0.59 + 0.19 * Math.cos(j * 1.731 + s)) - 0.12;
      strip(
        [0, y(t), 4 * t],
        [0, y(u), 4 * u],
        [x, tip, z],
        [x * 0.94, tip + 0.023, z + 0.71 / count],
        0.75 + 0.14 * Math.sin(j * 1.66) + t * 0.4,
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
export const leaf = frond(17);
export const fineLeaf = frond(42);
export function leafMaterial() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const wind = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader =
      "uniform float wind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 transformed.y+=position.z*position.z*.009*sin(wind*1.78+instanceMatrix[3].x+instanceMatrix[3].z*.5+position.z);
 `,
      );
  };
  mat.onBeforeRender = () => {
    wind.value = performance.now() * 0.001;
  };
  return mat;
}

export const canopy = new T.PlaneGeometry(1, 1);
export const flowers = new T.PlaneGeometry(1, 1);
function placeholder(bloom: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  let seed = 29;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let k = 0; k < 320; k++) {
    const a = random() * 6.28,
      r = Math.sqrt(random()) * 107;
    const x = 128 + r * Math.cos(a),
      y = 128 + r * Math.sin(a);
    for (let i = 0; i < 12; i++) {
      const b = random() * 6.28,
        d = random() * 16;
      const lum = 35 + random() * 29 + (256 - y) * 0.15;
      const bloomTip = bloom && y < 101 + Math.sin(k * 12.3) * 44;
      ctx.fillStyle = bloomTip
        ? "hsl(353,78%," + lum * 0.811 + "%)"
        : "hsl(82, 49%, " + lum * (bloom ? 0.58 : 0.86) + "%)";
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(b) * d,
        y + Math.sin(b) * d,
        3 + random() * 7,
        2 + random() * 3,
        b,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function foliageMaterial(bloom: boolean, high: boolean) {
  const material = new T.MeshLambertMaterial({
    map: placeholder(bloom),
    alphaTest: 0.38,
    side: T.DoubleSide,
  });
  if (high) {
    const cancel = streamTexture(bloom ? "garden" : "tree", (texture) => {
      material.map!.dispose();
      material.map = texture;
    });
    material.addEventListener("dispose", cancel);
  }
  // A crown scatters light through many leaves. Shade its volume, including
  // the undersides, rather than exposing the normals of intersecting planes.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        `
      #include <normal_fragment_begin>
      vec3 face=normal*faceDirection;
      vec2 spot=2.*vMapUv-1.;
      vec3 sky=mat3(viewMatrix)*vec3(0.,1.,0.);
      normal=normalize(sky*(.64+spot.y*.6)+face*.35+vec3(spot.x*.5,0.,0.));
      diffuseColor.rgb*=.77+.55*spot.y+.28*dot(spot,spot);
    `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
      outgoingLight += diffuseColor.rgb*.115;
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}
