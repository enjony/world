import * as T from "three";
import { noise } from "./survey";
import { type Land } from "./land";
import { crossingLevel } from "./crossings";
import { Form } from "./plants";
import { type Light } from "./daylight";
import { shoreline, type Edge } from "./shoreline";

// Stalks start below the water table. Blade curvature increases toward
// the tip, with an upright centre and an older, splayed outer ring.
function sedge(seed: number, small: boolean) {
  const rng = noise(seed),
    f = new Form();
  const count = small ? 13 : 22;
  for (let i = 0; i < count; i++) {
    const yaw = i * 2.4 + rng() * 0.48;
    const x = Math.cos(yaw),
      z = Math.sin(yaw),
      age = Math.sqrt(rng());
    const radius = 0.14 * age;
    const length = (0.72 + 0.56 * rng()) * (1 - 0.23 * age);
    const half = 0.009 + 0.024 * rng();
    const fresh = new T.Color().setHSL(
      0.175 + 0.063 * rng(),
      0.46 + 0.16 * rng(),
      0.14 + rng() * 0.11,
    );
    if (i % 7 === 0) fresh.setHex(0x92804a);
    const n = small ? 3 : 5;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const bend = age * age;
      const y = length * (t - 0.53 * bend * t * t * t);
      const along = radius + t * t * (0.11 + 0.51 * bend);
      const w = half * Math.pow(1 - t, 0.72);
      const twist = 0.62 * t;
      const nx = -z * Math.cos(twist) + x * Math.sin(twist),
        nz = x * Math.cos(twist) + z * Math.sin(twist);
      const normal = new T.Vector3(-nz, 0.16 + 1.05 * t * bend, nx).normalize();
      for (const s of [-1, 1]) {
        const v = new T.Vector3(x * along + s * w * nx, y, z * along + s * w * nz);
        f.point(
          v,
          normal,
          s,
          t,
          fresh.clone().multiplyScalar((0.26 + 0.97 * t) * (s > 0 ? 1 : 0.74)),
        );
      }
      if (k) f.row(1);
    }
  }
  return f.mesh();
}

export function banks(land: Land, light: Light, small: boolean) {
  const root = new T.Group();
  root.name = "湖岸";
  const wall = new Form();
  const rng = noise(4219);
  const stems: T.Matrix4[] = [];
  const colors: T.Color[] = [];
  const up = new T.Vector3(0, 1, 0);
  const rock = new T.Color(),
    base = new T.Color();
  function vertex(p: Edge, r: number, h: number, side: boolean, color: T.Color, u: number) {
    const v = new T.Vector3(p.x + r * p.nx, h, p.z + r * p.nz);
    wall.point(v, side ? new T.Vector3(p.nx, 0, p.nz) : up, u, h, color);
  }
  for (const { a, b } of shoreline(land)) {
    const x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2;
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    const paved = a.paved || b.paved;
    const y = (p: Edge) => (p.paved ? 0.044 : 0.008);
    const d = (p: Edge) => (p.paved ? 0.205 : 0.164);
    rock.setHex(paved ? 0xac9c8f : 0x776353).multiplyScalar(0.81 + 0.27 * rng());
    base.copy(rock).multiplyScalar(0.29);
    // A masonry cap above a darker, wet lower course. Both banks share
    // the same end sections so adjoining pieces meet without cracks.
    for (const [p, u] of [
      [a, 0],
      [b, width],
    ] as const) {
      vertex(p, d(p), y(p), true, rock, u);
      vertex(p, d(p), -0.29, true, base, u);
    }
    wall.row(1);
    for (const [p, u] of [
      [a, 0],
      [b, width],
    ] as const) {
      vertex(p, -0.36, -0.004, false, rock, u);
      vertex(p, d(p), y(p), false, rock, u);
    }
    wall.row(1);
    if (width < 0.45 || crossingLevel(x, z) !== undefined) continue;
    const habitat =
      0.5 +
      0.18 * Math.cos(x * 0.26 + z * 0.08) +
      0.21 * Math.sin(z * 0.37) +
      0.16 * Math.sin(x * 0.91);
    const group = paved ? habitat > 0.83 : habitat > 0.32;
    if (!group || rng() < 0.18) continue;
    const count = small ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const t = rng(),
        r = 0.16 + 0.52 * rng();
      const px = a.x + (b.x - a.x) * t + r * a.nx,
        pz = a.z + (b.z - a.z) * t + r * a.nz;
      if (!land.water(px, pz) || crossingLevel(px, pz) !== undefined) continue;
      const s = (0.5 + 0.62 * rng()) * (paved ? 0.74 : 1.1);
      const m = new T.Matrix4().makeRotationY(rng() * 6.283);
      m.scale(new T.Vector3(s, s, s)).setPosition(px, -0.224, pz);
      stems.push(m);
      colors.push(
        new T.Color().setRGB(0.65 + 0.48 * rng(), 0.6 + 0.45 * rng(), 0.71 + 0.48 * rng()),
      );
    }
  }
  const stone = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.83,
    map: light.slate.value,
  });
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
    #include <uv_vertex>
    vMapUv=(position.xz+position.y*vec2(.74,1.1))*.43;
   `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
    #include <map_fragment>
    diffuseColor.rgb*=1.58;
   `,
    );
  };
  const edging = new T.Mesh(wall.mesh(), stone);
  edging.receiveShadow = true;
  root.add(edging);
  const leaves = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.91,
  });
  leaves.onBeforeCompile = (shader) => {
    shader.uniforms.phase = light.cloudTime;
    shader.vertexShader =
      "uniform float phase;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    float wind=dot(instanceMatrix[3].xz,vec2(.61,.45))+phase*1.64;
    transformed.xz+=vec2(.052,.015)*position.y*position.y*(sin(wind)+.36*sin(2.1*wind));
   `,
      );
  };
  const reeds = new T.InstancedMesh(sedge(5771, small), leaves, stems.length);
  reeds.receiveShadow = true;
  reeds.frustumCulled = false;
  reeds.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(reeds);
  const previous = new T.Vector3(1e5, 1e5, 1e5);
  const center = new T.Vector3();
  return {
    root,
    update(eye: T.Vector3) {
      if (previous.distanceToSquared(eye) < 9) return;
      previous.copy(eye);
      reeds.count = 0;
      const range = small ? 52 : 88;
      for (let i = 0; i < stems.length; i++) {
        const transform = stems[i]!;
        if (center.setFromMatrixPosition(transform).distanceToSquared(eye) > range * range)
          continue;
        reeds.setColorAt(reeds.count, colors[i]!);
        reeds.setMatrixAt(reeds.count++, transform);
      }
      reeds.visible = reeds.count > 0;
      if (reeds.count) {
        for (const [buffer, size] of [
          [reeds.instanceMatrix, 16],
          [reeds.instanceColor!, 3],
        ] as const) {
          buffer.clearUpdateRanges();
          buffer.addUpdateRange(0, size * reeds.count);
          buffer.needsUpdate = true;
        }
      }
    },
  };
}
