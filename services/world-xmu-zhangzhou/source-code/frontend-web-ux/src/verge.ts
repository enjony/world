import * as T from "three";
import type { Light } from "./daylight";
import { Land, Surface } from "./land";
import { Form } from "./plants";
import { noise } from "./survey";

// A group of curved blades, not a view-facing sprite. UV.y is distance from
// the root. Wind bends just the free length, even high on the wooded slopes.
function tuft(small: boolean) {
  const f = new Form(),
    rng = noise(926);
  const count = small ? 5 : 8;
  const up = new T.Vector3(0, 1, 0);
  for (let blade = 0; blade < count; blade++) {
    const a = blade * 2.39996 + rng() * 0.64;
    const outward = new T.Vector3(Math.sin(a), 0, Math.cos(a));
    const axis = new T.Vector3(-outward.z, 0, outward.x);
    const root = outward.clone().multiplyScalar(0.029 + 0.115 * rng());
    const length = 0.091 + rng() * 0.147;
    const width = (small ? 0.035 : 0.024) * (0.73 + 0.67 * rng());
    const tilt = 0.313 + rng() * 0.85;
    const bladeColor = new T.Color().setHSL(
      0.21 + rng() * 0.06,
      0.33 + rng() * 0.27,
      0.29 + rng() * 0.096,
      T.SRGBColorSpace,
    );
    for (let j = 0; j <= 3; j++) {
      const v = j / 3,
        t = tilt * v;
      const tip = root
        .clone()
        .addScaledVector(outward, (length * (1 - Math.cos(t))) / tilt)
        .addScaledVector(up, (length * Math.sin(t)) / tilt);
      const half = width * (1 - v * v * 0.97) * 0.5;
      const normal = outward
        .clone()
        .multiplyScalar(0.48 - v * 0.25)
        .addScaledVector(up, 0.64 + 0.27 * v)
        .normalize();
      const colour = bladeColor.clone().multiplyScalar(0.32 + v * 1.08);
      for (const side of [-1, 1])
        f.point(tip.clone().addScaledVector(axis, half * side), normal, (side + 1) / 2, v, colour);
      if (j) f.row(1);
    }
  }
  return f.mesh();
}

// Candidate addresses in a lattice fixed to the ground. Rebuilding the
// visible patch cannot cause the blades to slide or change their identity.
export function grassPatch(
  land: Land,
  x: number,
  z: number,
  small: boolean,
  put: (x: number, y: number, z: number, scale: number, angle: number, green: number) => void,
) {
  const radius = small ? 11.4 : 17.6;
  const step = small ? 0.53 : 0.484;
  const count = Math.ceil(radius / step);
  const col = Math.round(x / step),
    row = Math.round(z / step);
  for (let i = col - count; i <= col + count; i++)
    for (let j = row - count; j <= row + count; j++) {
      if ((i - col) ** 2 + (j - row) ** 2 > count * count) continue;
      const rng = noise(Math.imul(i, 73577) ^ Math.imul(j, 199969));
      const u = (i + rng() * 0.95) * step,
        v = (j + rng() * 0.95) * step;
      const type = land.at(u, v);
      if (type !== Surface.Grass && type !== Surface.Forest) continue;
      if ((Math.abs(u) < 37 && v > 0 && v < 157) || land.water(u, v)) continue;
      const h = land.ground(u, v);
      const slope = Math.abs(land.ground(u + 0.22, v) - h) + Math.abs(land.ground(u, v + 0.22) - h);
      if (slope > 0.065) continue;
      const cluster =
        0.59 +
        0.22 * Math.sin(u * 0.86 + Math.cos(v * 0.56)) +
        0.17 * Math.sin(v * 0.67 - 0.34 * u);
      if (rng() > cluster + 0.28) continue;
      const growth = (0.5 + 0.58 * cluster) * (0.71 + 0.51 * rng());
      put(u, h - 0.019, v, growth, rng() * Math.PI * 2, 0.66 + 0.39 * cluster + 0.21 * rng());
    }
}

export function verges(land: Land, uniforms: Light, small: boolean) {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const limit = small ? 10 : 16;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cloudTime = uniforms.cloudTime;
    shader.uniforms.reach = { value: limit };
    shader.vertexShader =
      "uniform float cloudTime;uniform float reach;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   vec3 root=instanceMatrix[3].xyz;
   float wind=.5+.5*sin(dot(root.xz,vec2(.56,.36))-cloudTime*2.4);
   float breeze=wind*(.53+.23*sin(root.x*5.9+cloudTime*4.56));
   float bend=uv.y*uv.y*breeze*.072;
   transformed.xz+=bend*vec2(.814,.563);
   transformed.y-=bend*.31;
   float lod=1.-smoothstep(reach*.66,reach,distance(cameraPosition,root));
   transformed.y*=lod;
   transformed.xz*=1.+(1.-lod)*.16;
  `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
   outgoingLight+=.165*diffuseColor.rgb;
   #include <opaque_fragment>
  `,
    );
  };
  const mesh = new T.InstancedMesh(tuft(small), material, small ? 1860 : 4608);
  mesh.name = "Lawn blades";
  mesh.count = 0;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const matrix = new T.Matrix4(),
    colour = new T.Color(),
    scale = new T.Vector3();
  const last = new T.Vector3(1e6, 1e6, 1e6);
  function place(x: number, y: number, z: number, size: number, angle: number, green: number) {
    matrix
      .makeRotationY(angle)
      .scale(scale.set(1.17 * size, size, 1.17 * size))
      .setPosition(x, y, z);
    mesh.setColorAt(mesh.count, colour.setRGB(green * 0.86, green * 0.84, green * 0.72));
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  return {
    mesh,
    update(eye: T.Vector3) {
      if (eye.y - land.ground(eye.x, eye.z) > limit) {
        mesh.visible = false;
        return;
      }
      if (last.distanceToSquared(eye) > 1.21) {
        last.copy(eye);
        mesh.count = 0;
        grassPatch(land, eye.x, eye.z, small, place);
        if (mesh.count) {
          for (const [a, n] of [
            [mesh.instanceMatrix, 16],
            [mesh.instanceColor!, 3],
          ] as const) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, mesh.count * n);
            a.needsUpdate = true;
          }
        }
      }
      mesh.visible = mesh.count > 0;
    },
  };
}
