import { banks } from "./banks";
import * as T from "three";
import { Form } from "./plants";
import { noise } from "./survey";
import { Surface, type Land } from "./land";
import type { Light } from "./daylight";

const tau = 2 * Math.PI;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const up = v(0, 1, 0);
const waveHeight = -0.15;

// Emergent Nelumbo. Each long petiole carries one peltate blade. The blade
// meets the petiole in the dimple at the centre, with veins running radially.
function leaf(s: number, simple: boolean) {
  const rng = noise(s * 313 + 43);
  const f = new Form();
  const count = simple ? 14 : 42,
    steps = simple ? 2 : 5;
  const lean = (rng() - 0.5) * 0.39;
  // Open plates near the water, then successively steeper emergent leaves.
  // Rotate the whole lamina around its central attachment, never the stalk.
  const angle = [0.13, 0.38, 0.87, 1.19][s]!;
  const stalk = [0.4, 0.63, 0.711, 0.743][s]! + 0.095 * rng();
  const size = 0.317 + rng() * 0.106;
  const tip = v(lean, stalk, 0.04);
  const blade = new T.Color([0x588348, 0x7f982c, 0x86a52e, 0x81a343][s]!);
  const petiole = simple
    ? [v(0, -0.18, 0), tip]
    : [
        v(0, -0.18, 0),
        v(lean * 0.21, stalk * 0.5, 0.033),
        v(lean + 0.037, stalk * 0.85, 0.063),
        tip,
      ];
  f.tube(petiole, simple ? [0.011, 0.006] : [0.011, 0.009, 0.007, 0.006], simple ? 3 : 5, 0x758d35);
  // Distinguish stalk UVs from leaf veins in the same instanced draw.
  for (let k = 0; k < f.uv.length; k += 2) f.uv[k] = -2;
  const axis = v(0, 0, 1);
  const position = (a: number, r: number) => {
    const roll =
      0.047 * Math.cos(3 * a + s) + 0.022 * Math.cos(6 * a - s) + 0.018 * Math.sin(11 * a);
    const d = size * r * (1 + 0.044 * Math.sin(a * 5 + s) + 0.033 * Math.sin(2 * a));
    const y =
      0.139 * r ** 1.78 +
      0.047 * r * Math.cos(2 * a + s) +
      r ** 3 * roll +
      0.008 * r * Math.cos(16 * a);
    return v(Math.cos(a) * d, y, Math.sin(a) * d).applyAxisAngle(axis, angle);
  };
  for (let i = 0; i <= steps; i++) {
    const r = (i + 0.004) / (steps + 0.004);
    for (let j = 0; j <= count; j++) {
      const a = (-j / count) * tau;
      const p = position(a, r);
      const dr = position(a, r + 0.003).sub(p);
      const da = position(a - 0.003, r).sub(p);
      const normal = dr.cross(da).normalize();
      const tint = blade.clone().multiplyScalar(0.68 + 0.38 * r + 0.064 * Math.cos(7 * a));
      f.point(
        tip.clone().add(p),
        normal,
        0.5 + 0.5 * Math.cos(a) * r,
        0.5 + 0.5 * Math.sin(a) * r,
        tint,
      );
    }
    if (i) f.row(count);
  }
  return f.mesh();
}
// Overlapping petal whorls cup a golden receptacle. Taper each petal at
// both ends, curl its edges inwards and vary the opening of the inner ring.
function bloom(id: number, simple: boolean) {
  const f = new Form(),
    rng = noise(867 + id);
  const open = id < 2;
  const top = v(0.035, 1.225, 0.014);
  f.tube(
    [v(0, -0.11, 0), v(-0.051, 0.71, 0.035), top],
    [0.009, 0.007, 0.005],
    simple ? 3 : 6,
    0x849439,
  );
  const pale = new T.Color(id === 1 ? 0xfffcf6 : id === 0 ? 0xffccde : 0xfaa5c4);
  const pink = new T.Color(id === 1 ? 0xff9cca : id === 0 ? 0xe61f80 : 0xce0c6a);
  const petals = simple ? 9 : open ? 23 : 12;
  for (let i = 0; i < petals; i++) {
    const a = i * 2.39996;
    const out = v(Math.cos(a), 0, Math.sin(a)),
      side = v(Math.sin(a), 0, -Math.cos(a));
    const level = i / petals;
    const spread =
      (open ? (id === 0 ? 1.22 : 1.035) - 0.7 * level : 0.14 - 0.105 * level) + rng() * 0.117;
    const len = (0.147 + rng() * 0.04) * (1 - 0.23 * level);
    const across = simple ? 2 : 6,
      along = simple ? 2 : 7;
    for (let j = 0; j <= along; j++) {
      const t = j / along;
      const width = 0.051 * (0.028 + Math.sin(t * Math.PI) ** 0.68) * (open ? 1 : 0.49);
      const arc = spread * (0.57 + 0.43 * t);
      const d =
        0.01 * (1 - level) +
        len * t * Math.sin(arc) +
        (open ? 0.021 : 0.036) * Math.sin(Math.PI * t);
      for (let k = 0; k <= across; k++) {
        const u = (k * 2) / across - 1;
        const p = top
          .clone()
          .addScaledVector(out, d - 0.011 * u * u * Math.sin(Math.PI * t))
          .addScaledVector(side, u * width);
        p.y +=
          t * len * Math.cos(arc * 0.94) + 0.011 * u * u * Math.sin(t * Math.PI) + 0.002 * level;
        const n = up
          .clone()
          .multiplyScalar(Math.sin(arc))
          .addScaledVector(out, -Math.cos(arc))
          .addScaledVector(side, -0.57 * u)
          .normalize();
        const color = pale
          .clone()
          .lerp(pink, 0.07 * t + 0.82 * t ** 4 + 0.068 * Math.abs(u))
          .multiplyScalar(0.39 + 0.85 * t);
        if (!open) color.lerp(new T.Color(0x709329), Math.max(0, 1 - 2.15 * t));
        f.point(p, n, u, t, color);
      }
      if (j) f.row(across);
    }
  }
  if (open) {
    f.tube([top, top.clone().add(v(0, 0.047, 0))], [0.015, 0.032], 10, 0xf3be35);
    for (let i = 0; i < (simple ? 5 : 24); i++) {
      const a = (tau * i) / (simple ? 5 : 24);
      f.tube(
        [top, top.clone().add(v(0.038 * Math.cos(a), 0.044 + rng() * 0.021, 0.038 * Math.sin(a)))],
        [0.003, 0.002],
        3,
        0xf6ca4b,
      );
    }
  }
  const g = f.mesh();
  g.computeVertexNormals();
  return g;
}

function waterPlant(light: Light, blade: boolean) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.cloudTime = light.cloudTime;
    shader.uniforms.dusk = light.dusk;
    shader.vertexShader =
      "uniform float cloudTime; varying vec2 veins;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   veins=uv-.5;
   vec2 origin=instanceMatrix[3].xz;
   float phase=dot(origin,vec2(.26,.47))+cloudTime*1.64;
   float wind=sin(phase)+.28*sin(2.37*phase);
   transformed.x+=.021*wind*pow(max(position.y,0.),2.);
   transformed.z+=.011*cos(phase)*max(position.y,0.);
  `,
      );
    shader.fragmentShader =
      "uniform float dusk; varying vec2 veins;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
   #include <color_fragment>
   ${
     blade
       ? `
     if(veins.x>-.6){
       float a=atan(veins.y,veins.x)*2.5464791;
       float r=length(veins)*2.;
       float branch=fract(a+.5)-.5;
       float rib=abs(branch)*r;
       float arc=r*15.-1.6*abs(branch);
       float lateral=abs(fract(arc+.5)-.5);
       float px=clamp(fwidth(rib),.003,.4);
       float vein=(1.-smoothstep(.003,.009+px,rib))*(1.-smoothstep(.012,.12,px));
       float fine=(1.-smoothstep(.016,.07+fwidth(arc),lateral))*(1.-smoothstep(.02,.39,fwidth(arc)));
       float scallop=cos(a*6.283)*smoothstep(.04,.56,r);
       float rim=smoothstep(.87,1.,r);
       diffuseColor.rgb*=(.95+.16*scallop+.27*vein+.093*fine);
       diffuseColor.rgb*=gl_FrontFacing?vec3(.9,1.06,1.17):vec3(.46,.94,2.16);
       diffuseColor.rgb+=vec3(.024,.028,.031)*(rim+.35*vein);
     }
   `
       : ""
   }
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
    float back=1.-max(.0,normal.z);
    outgoingLight+=diffuseColor.rgb*(1.-dusk)*${blade ? "(.078+back*.105)" : "(.33+.22*back)"};
    #include <opaque_fragment>
  `,
        );
  };
  m.customProgramCacheKey = () => (blade ? "lotus-leaf" : "lotus-flower");
  return m;
}
export function pond(land: Land, light: Light, small: boolean) {
  const root = new T.Group();
  const seed = noise(9389);
  const blades = waterPlant(light, true),
    petals = waterPlant(light, false);

  root.name = "荷塘";
  const shore = banks(land, light, small);
  root.add(shore.root);
  const groups = Array.from({ length: 7 }, () => [] as T.Matrix4[]);
  for (let i = 0; i < 121; i++)
    for (let j = 0; j < 48; j++) {
      const x = -103 + (i + seed()) * 0.56,
        z = -242 + (j + seed()) * 0.549;
      if (
        land.at(x, z) !== Surface.Water ||
        !land.water(x + 0.29, z + 0.36) ||
        !land.water(x - 0.34, z - 0.37)
      )
        continue;
      const d = Math.hypot(x + 78, z + 230);
      const growth =
        0.58 +
        0.2 * Math.cos(0.43 * x + 0.41 * z) +
        0.1 * Math.sin(z * 0.88) +
        0.09 * Math.cos(x * 0.89);
      if (seed() > growth * (d < 19 ? 1.6 : 0.88)) continue;
      function put(id: number, x: number, z: number, scale: number) {
        const matrix = new T.Matrix4().makeRotationY(seed() * tau);
        matrix.scale(v(scale, scale * (0.88 + seed() * 0.22), scale));
        matrix.setPosition(x, waveHeight, z);
        groups[id]!.push(matrix);
      }
      put(Math.floor(seed() * 4), x, z, 0.78 + seed() * 0.37);
      if (seed() > 0.698)
        put(4 + Math.floor(seed() * 3), x + 0.23, z - 0.17, 0.863 + seed() * 0.399);
    }
  const batches = groups.map((items, idx) => {
    function patch(simple: boolean) {
      const g = idx < 4 ? leaf(idx, simple) : bloom(idx - 4, simple);
      const mesh = new T.InstancedMesh(g, idx < 4 ? blades : petals, items.length);
      mesh.name = (idx < 4 ? "lotus-leaf" : "lotus-petal") + (simple ? "-far" : "-near");
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.castShadow = !small && !simple;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    }
    return { items, near: patch(false), far: patch(true) };
  });
  const prev = new T.Vector3(1e6, 1e6, 1e6);
  const position = new T.Vector3();
  return {
    root,
    update(d: number, eye: T.Vector3) {
      root.visible = d < 219;
      if (root.visible) shore.update(eye);
      if (!root.visible || prev.distanceToSquared(eye) < 1.44) return;
      prev.copy(eye);
      for (const { near, far, items } of batches) {
        near.count = far.count = 0;
        for (const matrix of items) {
          const r = position.setFromMatrixPosition(matrix).distanceToSquared(eye);
          const mesh = r < (small ? 7.5 ** 2 : 11 ** 2) ? near : far;
          mesh.setMatrixAt(mesh.count++, matrix);
        }
        for (const mesh of [near, far]) {
          mesh.visible = mesh.count > 0;
          mesh.instanceMatrix.clearUpdateRanges();
          mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    },
  };
}
