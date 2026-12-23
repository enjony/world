// Details visible on foot around the Tan Kah Kee statue and A3. The raised
// characters follow the granite face. They have no camera-facing behaviour.
import * as T from "three";
import { hallLetters } from "./inscription";
import { flowerLevels } from "./shade-trees";
import { BotanicalMesh, point } from "./botany";
import { common, type Light } from "./light";
import { random, rise, statue, plinth as pedestal, nameStone, flags } from "./survey";

// Shallow chamfer on the three stones of each row. All instances are
// planted below the split-level datum, including the first step at the toe.
function flagstones(light: Light) {
  const positions: number[] = [],
    indices: number[] = [];
  for (const [y, inset] of [
    [-0.033, 0],
    [0.017, 0],
    [0.024, 0.006],
  ] as const) {
    const x = flags.width * 0.5 - inset,
      z = flags.depth * 0.5 - inset;
    positions.push(-x, y, -z, -x, y, z, x, y, z, x, y, -z);
  }
  for (const k of [0, 4])
    for (let i = 0; i < 4; i++) {
      const a = k + i,
        b = k + ((i + 1) % 4);
      indices.push(a, b, b + 4, a, b + 4, a + 4);
    }
  indices.push(8, 9, 10, 8, 10, 11);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  const material = new T.ShaderMaterial({
    uniforms: light.uniforms,
    vertexShader: `
   varying vec3 p,n,tint;
   varying vec2 q,scan;
   void main(){
    p=(instanceMatrix*vec4(position,1.)).xyz;
    n=mat3(instanceMatrix)*normal;tint=instanceColor;
    // Crop a single slab from the three-by-two granite scan. Its saw
    // cuts never cross a paver and the millimetre grain is isotropic.
    q=position.xz;
    float id=floor(1867.*tint.r);
    vec2 centre=(vec2(mod(id,3.),mod(floor(id/3.),2.))+.5)/vec2(3.,2.);
    scan=centre+.305*q+vec2(0.,.186*(fract(id*.618)-.5));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader:
      common +
      `
   varying vec3 p,n,tint;
   varying vec2 q,scan;
   void main(){
    if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
    vec3 detail=texture2D(uStone,scan).rgb;
    vec2 margin=vec2(${flags.width * 0.5},${flags.depth * 0.5})-abs(q);
    float soil=1.-smoothstep(.002,.071,min(margin.x,margin.y));
    float stain=noise(p.xz*1.63)+.62*noise(p.xz*9.3);
    vec3 base=tint*(.51+.992*detail.b)*(.878+.108*stain);
    base*=1.-soil*vec3(.124,.108,.17)*stain;
    vec3 face=relief(n,detail,.61);
    float dirt=1.-smoothstep(-.001,.025,p.y+${rise});
    float sun=n.y>.98?planeShadow(p,n):shadow(p,n);
    gl_FragColor=vec4(finishLight(base, p, face, .91-.28*dirt,sun,.074,0.),1.);
   }`,
  });
  const blocks = new T.InstancedMesh(flat, material, 6 * flags.rows);
  const mat = new T.Matrix4(),
    stone = new T.Color();
  const rand = random(179);
  let j = 0;
  for (const sign of [-1, 1])
    for (let i = 0; i < flags.rows; i++)
      for (const column of [-1, 0, 1]) {
        const x = sign * flags.x + flags.interval * column,
          z = flags.z + i * flags.pitch;
        mat.makeRotationY(0.0021 * (rand() - 0.5)).setPosition(x, -rise + rand() * 0.003, z);
        blocks.setMatrixAt(j, mat);
        const value = 0.629 + 0.099 * rand();
        blocks.setColorAt(j++, stone.setRGB(value, value * 0.984, value * 0.943));
      }
  blocks.name = "Granite stepping stones";
  return blocks;
}

function nameplates(light: Light) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function characters(text: string, spacing: number, y: number, size: number) {
    ctx.font = "600 " + size + 'px "Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif';
    for (let i = 0; i < text.length; i++)
      ctx.fillText(text[i]!, 512 + spacing * (i - (text.length - 1) / 2), y);
  }
  const hall = hallLetters(light, ctx);
  characters("陈嘉庚", 154, 313, 83);
  ctx.font = "600 42px Georgia,serif";
  ctx.fillText("T A N   K A H   K E E", 512, 393);
  ctx.font = "35px Georgia,serif";
  ctx.fillText("1874    –    1961", 512, 461);
  characters("厦门大学马来西亚分校", 93, 598, 77);
  ctx.font = "600 47px Georgia,serif";
  ctx.fillText("XIAMEN UNIVERSITY MALAYSIA", 512, 694, 958);
  const letters = new T.CanvasTexture(canvas);
  letters.anisotropy = 4;
  light.uniforms.uLettering.value = letters;
  const material = new T.ShaderMaterial({
    uniforms: { ...light.uniforms, letters: { value: letters } },
    vertexShader: `
    varying vec2 tc;
    varying vec3 p;
    void main(){
     tc=uv;vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;
     gl_Position=projectionMatrix*viewMatrix*q;
    }`,
    fragmentShader:
      common +
      `
    uniform sampler2D letters;
    varying vec2 tc;
    varying vec3 p;
    void main(){
     float ink=texture2D(letters,tc).a;
     if(ink<.32)discard;
     if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
     vec3 t=vec3(.0016,.00213,0.);
     vec2 bevel=vec2(texture2D(letters,tc-t.xz).a-texture2D(letters,tc+t.xz).a,
       texture2D(letters,tc-t.zy).a-texture2D(letters,tc+t.zy).a);
     vec3 n=normalize(vec3(bevel,1.));
     vec3 pigment=tc.y>.33333?vec3(.691,.608,.473):vec3(.835,.698,.422);
     float shade=shadow(p,n);
     vec3 rgb=finishLight(pigment,p,n,.9,shade,.67,.022);
     gl_FragColor=vec4(rgb,1.);
    }`,
  });
  function plate(w: number, h: number, y: number, z: number, row: number, name: string) {
    const geometry = new T.PlaneGeometry(w, h);
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + row) / 3);
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(0, y, z);
    mesh.name = name;
    return mesh;
  }
  return [
    hall,
    plate(
      1.57,
      0.594,
      pedestal.stone - 0.495 - rise,
      statue.z + pedestal.depth * 0.5 + 0.006,
      1,
      "Tan Kah Kee inscription",
    ),
    plate(5.84, 1.135, 1.17 - rise, nameStone.z + 0.436, 0, "Campus name"),
  ] as const;
}

// Leaf motion in the tree shader is measured in world metres. A terminal
// twig on a low shrub bends less than a full-sized branch overhead.
function clippedSprays(tree: BotanicalMesh, flex: number) {
  for (let i = 2; i < tree.tags.length; i += 3) tree.tags[i] = tree.tags[i]! * flex;
  return tree.export();
}

// Dense foliage follows the clipped edge of the memorial bed in panorama 5.
// Each spray branches from a woody fork. The clustered flowers tip outwards
// towards the light so the ring also reads from the low walking viewpoint.
export function coralShrub() {
  // Grow both forms together. The reduced one omits subpixel twigs but
  // shares every root and flower head with the close-up version.
  const tree = new BotanicalMesh(),
    reduced = new BotanicalMesh(),
    rand = random(1697);
  const up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 8; i++) {
    const yaw = i * 2.39996 + rand() * 0.41,
      height = 0.58 + (0.32 * i) / 7;
    const start = point(yaw, -0.036, 0.051),
      fork = point(yaw, height * 0.57, 0.184);
    tree.limb(start, fork, 0.022, 0.013, 4);
    reduced.limb(start, fork, 0.022, 0.013, 4);
    for (let j = -1; j <= 1; j++) {
      const a = yaw + j * 0.56;
      const tip = point(a, height + 0.088 * rand(), 0.69 - 0.039 * i);
      tree.limb(fork, tip, 0.013, 0.006, 3);
      for (let k = 0; k < 5; k++) {
        const t = 0.24 + 0.15 * k;
        const dir = point(
          a + (k % 2 ? 1 : -1) * (0.42 + rand() * 1.17),
          rand() * 0.86 + 0.26,
          1,
        ).normalize();
        const node = fork.clone().lerp(tip, t);
        const len = 0.48 + 0.21 * rand(),
          spin = rand() * 3.14,
          shade = 0.73 + 0.32 * t + 0.38 * rand();
        tree.leaf(node, dir, len, spin, shade, 1.15, k % 2 === 0);
        // Broaden two sprays to hold the crown in silhouette.
        if (k === 1 || k === 4) reduced.leaf(node, dir, len, spin, shade, 1.6, true);
      }
      if (i % 2 && j < 0) continue;
      const n = point(a, 0.57 + rand() * 0.67, 1.09 - i * 0.096).normalize();
      const stem = tip.clone().addScaledVector(n, 0.208);
      tree.limb(tip, stem, 0.006, 0.004, 3);
      const u = up.clone().cross(n).normalize(),
        v = n.clone().cross(u);
      const ray = (theta: number) =>
        u.clone().multiplyScalar(Math.cos(theta)).addScaledVector(v, Math.sin(theta));
      for (let f = 0; f < 5; f++) {
        const bud = stem
          .clone()
          .addScaledVector(ray(f * 2.39), f ? 0.063 : 0)
          .addScaledVector(n, f ? 0.044 : 0.084);
        tree.limb(stem, bud, 0.004, 0.002, 3);
        const hue = 0.27 + 0.52 * rand(),
          turn = rand() * 1.57;
        // At the gate each corolla spans only one or two pixels.
        // Keep its hue, area and normal on a single diamond.
        const first = reduced.points.length / 3;
        for (let k = 0; k < 4; k++) {
          const head = bud
            .clone()
            .addScaledVector(ray(turn + k * Math.PI * 0.5), 0.042)
            .addScaledVector(n, 0.015);
          reduced.vertex(head, n, 0, 0, 4, hue + 0.141, 0);
          const theta = k * Math.PI * 0.5 + turn + rand() * 0.28,
            index = tree.points.length / 3;
          for (const [rad, rise, angle] of [
            [0, 0, 0],
            [0.031, 0.015, -0.63],
            [0.047, 0.023, 0.02],
            [0.031, 0.015, 0.63],
          ] as const) {
            const p = bud
              .clone()
              .addScaledVector(ray(theta + angle), rad)
              .addScaledVector(n, rise);
            tree.vertex(p, n, 0, 0, 4, hue + rad * 5, 0);
          }
          tree.faces.push(index, index + 1, index + 2, index, index + 2, index + 3);
        }
        reduced.faces.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
  }
  return flowerLevels(clippedSprays(tree, 0.21), clippedSprays(reduced, 0.21));
}

// A swept fringe of ground cover curves down over the berm. Roots share
// the underlying three gravel-and-turf annuli, including the sloped toe.
function bank(shader: T.Material, small: boolean) {
  const rand = random(29317),
    tree = new BotanicalMesh();
  for (let i = 0; i < 5; i++) {
    const angle = (i - 2) * 0.89,
      root = point(angle, -0.063, 0.066);
    const axis = point(angle, 0.6 + rand() * 0.18, 0.56);
    for (let j = 0; j < 5; j++) {
      const t = j / 5,
        dir = point(angle + (j % 2 ? 0.79 : -0.59), 1.28 - t * 1.92, 0.99).normalize();
      const joint = root.clone().lerp(axis, t);
      tree.leaf(
        joint,
        dir,
        0.87 + rand() * 0.29,
        rand() * 3.14,
        0.85 + rand() * 0.19 + 0.23 * t,
        1.28,
        j % 2 === 0,
      );
    }
  }
  const count = small ? 465 : 757;
  const mesh = new T.InstancedMesh(clippedSprays(tree, 0.069), shader, count);
  const matrix = new T.Matrix4(),
    pigment = new T.Color();
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996;
    const r = 2.77 + rand() * 1.33 + 0.042 * Math.cos(18 * a) + 0.024 * Math.cos(5 * a);
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    const y = r < 3.03 ? 0.24 : r < 3.67 ? 0.24 - 0.08125 * (r - 3.03) : 0.188 - 0.366 * (r - 3.67);
    const size = (0.231 + rand() * 0.146) * (1 - 0.53 * Math.max(0, r - 3.41));
    const height =
      (0.237 + 0.153 * Math.sin(13 * a) * Math.sin(5 * a) + 0.196 * rand()) *
      (1 - 0.93 * Math.max(0, r - 3.09));
    matrix
      .makeRotationY(a + 4.91 * (rand() - 0.5))
      .scale(new T.Vector3(size, height, size))
      .setPosition(x, -rise + y, z + statue.z);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, pigment.setRGB(0.893 + 0.158 * rand(), 0, 1));
  }
  // Fit the whole bed before distance thinning can hide its outer tips.
  mesh.computeBoundingSphere();
  mesh.name = "Plinth turf";
  return mesh;
}

export function memorial(light: Light, small: boolean, plantShader: T.Material) {
  const [hall, plinth, sign] = nameplates(light);
  const steps = flagstones(light);
  const lawn = bank(plantShader, small);
  const total = lawn.count;
  const group = new T.Group();
  group.add(hall, plinth, sign, lawn, steps);
  return {
    group,
    update(eye: T.Vector3, map: boolean) {
      group.visible = !map;
      if (map) return;
      hall.visible = eye.distanceToSquared(hall.position) < 115 * 115;
      const near = eye.distanceToSquared(plinth.position);
      plinth.visible = near < 47 * 47;
      sign.visible = eye.distanceToSquared(sign.position) < 65 * 65;
      // Golden-angle placement distributes each prefix across the berm.
      // Thin the fringe progressively instead of dropping the entire bed.
      const range = small ? 13 : 16;
      lawn.count = Math.round(
        total * (1 - T.MathUtils.smoothstep(Math.sqrt(near), range * 0.61, range * 2.01)),
      );
      lawn.visible = lawn.count > 0;
    },
  };
}
