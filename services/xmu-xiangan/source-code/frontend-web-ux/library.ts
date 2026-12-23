import { collegeParts } from "./college";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";
declare const SCULTA_BAY: string;

// XA02 local metres. North is -Z. The old library remains in the source GLB.
export async function library(model: T.Group, scene: T.Scene, baySource = SCULTA_BAY) {
  const data = Uint8Array.from(atob(baySource), (c) => c.charCodeAt(0));
  const bay = (await new GLTFLoader().parseAsync(data.buffer, "")).scene;
  const root = new T.Group();
  root.name = "XA02_Dewang";
  root.position.set(-67, elevation(-67, 89), 89);
  // Align the long sides to the campus map while keeping the entrance on axis.
  root.rotation.y = 0.075;
  root.position.x -= Math.sin(root.rotation.y) * 50;
  root.position.z += 50 * (1 - Math.cos(root.rotation.y));
  const detail = new T.Group();
  detail.name = "XA02_joinery";
  detail.position.copy(root.position);
  detail.rotation.copy(root.rotation);
  const matrices: T.Matrix4[] = [];
  const groups = new Map<string, T.BufferGeometry[]>();
  const canopy = new Map<string, T.BufferGeometry[]>();
  function put(color: string, g: T.BufferGeometry, target = groups) {
    if (!target.has(color)) target.set(color, []);
    target.get(color)!.push(g);
  }
  function box(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    color: string,
    angle = 0,
  ) {
    put(color, new T.BoxGeometry(w, h, d).rotateY(angle).translate(x, y + h / 2, z));
  }
  function hall(x: number, z: number, w: number, d: number, floors: number, front = false) {
    const top = 1.2 + floors * 4.2;
    box(x, z, w + 1, d + 1, -0.28, 1.48, "bcb4a6");
    box(x, z, w, d, 1.2, top - 1.2, "faf1da");
    box(x, z, w + 1.1, d + 1.1, top - 0.35, 0.45, "efe1c2");
    box(x, z, w + 2.1, d + 2.1, top + 0.1, 0.36, "e8dfcf");
    if (z === 0) {
      box(x, z, w, d, top + 0.46, 0.14, "989b9f");
      for (const sign of [-1, 1]) box(x + (sign * w) / 2, z, 0.32, d, top + 0.46, 0.55, "faf1da");
    } else {
      const h = Math.min(6, Math.min(w, d) * 0.24),
        ridge = Math.max(0.5, w - d),
        slope = Math.max(0.5, d - w);
      const vertices: number[] = [];
      const a = (w + 2.4) / 2,
        b = (d + 2.4) / 2,
        r = ridge / 2,
        s = slope / 2;
      const p = [
        [-a, 0, -b],
        [a, 0, -b],
        [a, 0, b],
        [-a, 0, b],
        [-r, h, -s],
        [r, h, -s],
        [r, h, s],
        [-r, h, s],
      ];
      for (const [i, j, k, l] of [
        [0, 4, 5, 1],
        [1, 5, 6, 2],
        [2, 6, 7, 3],
        [3, 7, 4, 0],
        [4, 7, 6, 5],
      ]) {
        for (const v of [i, j, k, i, k, l]) vertices.push(...p[v]);
      }
      const roof = new T.BufferGeometry();
      roof.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      roof.setIndex(Array.from({ length: vertices.length / 3 }, (_, i) => i));
      roof.computeVertexNormals();
      roof.translate(x, top + 0.46, z);
      put("ab482f", roof);
      box(x, z, ridge + 0.45, slope + 0.45, top + h + 0.45, 0.25, "e7ad83");
      for (const side of [-1, 1])
        for (const edge of [-1, 1]) {
          const start = new T.Vector3(x + side * a, top + 0.52, z + edge * b),
            end = new T.Vector3(x + side * r, top + h + 0.59, z + edge * s);
          const v = end.clone().sub(start),
            mid = start.clone().lerp(end, 0.5);
          put(
            "f2d1ab",
            new T.CylinderGeometry(0.14, 0.14, v.length(), 8)
              .applyQuaternion(
                new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
              )
              .translate(mid.x, mid.y, mid.z),
          );
        }
    }
    for (let j = 0; j < 4; j++) {
      const theta = (j * Math.PI) / 2,
        len = j % 2 ? d : w,
        depth = (j % 2 ? w : d) / 2;
      const count = Math.floor((len - 2) / 3.65),
        dx = Math.cos(theta),
        dz = -Math.sin(theta);
      for (let i = 0; i < count; i++) {
        const u = ((i - (count - 1) / 2) * (len - 2)) / count;
        if (front && j === 0 && Math.abs(u) < 8) continue;
        const px = x + dx * u - dz * (depth + 0.17),
          pz = z + dz * u + dx * (depth + 0.17);
        for (let n = 0; n < floors; n++) {
          const m = new T.Matrix4().makeRotationY(theta);
          m.setPosition(px, 1.62 + n * 4.2, pz);
          matrices.push(m);
        }
      }
    }
  }
  hall(0, 36, 66, 24, 8, true);
  hall(0, -43, 74, 28, 6);
  for (const side of [-1, 1]) {
    hall(side * 43.5, 38, 21, 38, 4);
    hall(side * 44.5, -37, 19, 36, 4);
    hall(side * 45.5, 0, 17, 38, 3);
    hall(side * 26, 0, 9, 48, 5);
    box(side * 34, 0, 7, 42, 0, 0.16, "bcb4a6");
    for (let i = -5; i <= 5; i++) box(side * 33, i * 3.7, 4.8, 0.12, 0.16, 0.04, "e8dfcf");
    for (let i = 0; i < 5; i++) box(side * 31.6, 48.1, 1.1, 0.8, 1.2 + i * 6.4, 6.4, "e8dfcf");
  }
  box(0, 0, 42, 46, 0, 0.08, "789254");
  put("d2c6ae", new T.CylinderGeometry(11.6, 11.6, 0.34, 48).translate(0, 0.2, 0));
  put("65a9bd", new T.CylinderGeometry(10.9, 10.9, 0.1, 48).translate(0, 0.39, 0));
  box(0, 48.5, 16, 1.1, 1.2, 32, "e8dfcf");
  // Semicircular fanlight over the central glazed screen.
  box(0, 49.14, 10, 0.22, 10, 12, "405e69");
  put("405e69", new T.CircleGeometry(5, 48, 0, Math.PI).translate(0, 22, 49.25));
  put("fcf5e7", new T.TorusGeometry(5.18, 0.28, 8, 48, Math.PI).translate(0, 22, 49.27));
  for (let j = -4; j <= 4; j++) {
    const x = j * 1.12;
    box(x, 49.32, 0.1, 0.25, 10, 12 + Math.sqrt(25 - x * x), "a6a49e");
  }
  for (let j = 0; j <= 4; j++) box(0, 49.33, 10, 0.24, 10 + j * 3, 0.13, "d7d2c5");
  for (const side of [-1, 1]) {
    box(side * 5.18, 49.27, 0.56, 0.46, 10, 12, "fcf5e7");
    for (let i = 0; i < 3; i++) {
      const x = side * (13 + i * 5.8);
      box(x, 48.35, 4.3, 0.25, 1.2, 3.6, "58616a");
      put("58616a", new T.CircleGeometry(2.15, 24, 0, Math.PI).translate(x, 4.8, 48.49));
      put("fcf5e7", new T.TorusGeometry(2.32, 0.2, 6, 24, Math.PI).translate(x, 4.8, 48.52));
    }
  }
  for (const side of [-1, 1]) box(7 * side, 49.17, 1.1, 0.82, 1.1, 31.8, "fcf5e7");
  // A single circular segment meets the facade along its back chord.
  function balcony(radius: number, back: number, y: number, height: number, color: string) {
    const arc = new T.Shape();
    const half = Math.acos((back - 40) / radius);
    for (let i = 0; i <= 64; i++) {
      const angle = half * (i / 32 - 1);
      const x = radius * Math.sin(angle),
        z = 40 + radius * Math.cos(angle);
      if (i === 0) arc.moveTo(x, -z);
      else arc.lineTo(x, -z);
    }
    arc.closePath();
    const slab = new T.ExtrudeGeometry(arc, { depth: height, bevelEnabled: false });
    slab.rotateX(-Math.PI / 2).translate(0, y, 0);
    put(color, slab, canopy);
  }
  balcony(16.1, 48, 7.4, 1.1, "efe1c2");
  // Sweep a narrow rectangular section along the outer rim.
  function rim(radius: number, width: number, y: number, height: number, color: string) {
    const half = Math.acos(8 / radius);
    const profile = [
      new T.Vector2(radius - width, y),
      new T.Vector2(radius, y),
      new T.Vector2(radius, y + height),
      new T.Vector2(radius - width, y + height),
      new T.Vector2(radius - width, y),
    ];
    put(color, new T.LatheGeometry(profile, 64, -half, 2 * half).translate(0, 0, 40), canopy);
  }
  rim(15.62, 0.18, 8.5, 0.7, "6d8185");
  rim(15.7, 0.34, 9.2, 0.08, "acb1ab");
  rim(16.16, 0.12, 7.48, 0.1, "bcb4a6");
  for (const i of [-8, -5, -2, 2, 5, 8]) {
    const a = i * 0.088,
      x = 15 * Math.sin(a),
      z = 40 + 15 * Math.cos(a);
    put("eae4d6", new T.CylinderGeometry(0.36, 0.51, 6.2, 24).translate(x, 4.3, z));
    put("eae4d6", new T.CylinderGeometry(0.56, 0.41, 0.32, 24).translate(x, 7.24, z));
    // The inner pair straddles two lower treads. Embed the plinth down to grade.
    put("eae4d6", new T.CylinderGeometry(0.54, 0.61, 0.23, 24).translate(x, 1.355, z));
    if (Math.abs(i) === 2)
      put("eae4d6", new T.CylinderGeometry(0.61, 0.61, 1.24, 24).translate(x, 0.62, z));
  }
  box(0, 51.4, 25, 4.6, 0, 1.24, "ccc7b9");
  // Return the landing around the side arcades, leaving the centre flight clear.
  for (const side of [-1, 1]) {
    box(side * 22.75, 51.4, 20.5, 5.8, 0, 1.24, "ccc7b9");
    for (let i = 0; i < 8; i++)
      box(side * 25, 54.6 + i * 0.6, 17, 0.61, 0, 1.24 - i * 0.15, "ccc7b9");
  }
  for (const y of [1.32, 4.7, 6.96]) box(0, 49.36, 15, 0.18, y, 0.12, "acb1ab");
  for (let j = -4; j < 4; j++) {
    const x = (j + 0.5) * 1.75;
    box(x, 49.38, 0.055, 0.12, 1.3, 3.4, "a5b4b5");
    for (const side of [-1, 1]) box(x + side * 0.14, 49.51, 0.055, 0.09, 2.14, 0.78, "c7b589");
  }
  box(0, 49, 15, 0.35, 1.2, 6, "37515b");
  for (let i = -4; i <= 4; i++) box(i * 1.75, 49.27, 0.13, 0.19, 1.2, 6, "c1b59e");
  for (let i = 0; i < 8; i++)
    box(0, 54 + i * 0.64, 26 + i * 0.85, 0.65, 0, 1.24 - i * 0.15, "ccc7b9");
  for (let i = -2; i <= 2; i++) {
    put(
      "d2dbdc",
      new T.CylinderGeometry(1.65, 1.65, 6, 16, 1, false, -Math.PI / 2, Math.PI)
        .rotateX(-Math.PI / 2)
        .translate(i * 3.8, 32.3, -40),
    );
    box(i * 3.8, -40, 3.6, 6.4, 31.8, 0.55, "e8dfcf");
  }
  for (const collection of [groups, canopy])
    for (const [color, parts] of collection) {
      const mat = new T.MeshStandardMaterial({
        color: "#" + color,
        name: color,
        roughness: 0.76,
        side: T.DoubleSide,
      });
      const mesh = new T.Mesh(mergeGeometries(parts), mat);
      mesh.name = "XA02_" + color;
      // Exclude the overhead slab from walk rays while preserving its piers.
      mesh.userData.visualProxy = collection === canopy;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
  bay.updateMatrixWorld(true);
  bay.traverse((m: T.Mesh) => {
    if (!m.isMesh) return;
    const glass = m.name === "glass",
      stone = /lintel|sill/.test(m.name);
    const mat = new T.MeshStandardMaterial({
      color: glass ? 0x476571 : stone ? 0xe0d9cd : 0xa5acaa,
      roughness: glass ? 0.18 : 0.72,
      metalness: glass ? 0.22 : 0.04,
    });
    const instances = new T.InstancedMesh(m.geometry, mat, matrices.length);
    matrices.forEach((v, i) => instances.setMatrixAt(i, v.clone().multiply(m.matrixWorld)));
    if (glass) {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec3 worldRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          vec3 reflected=mix(vec3(.04,.085,.05),vec3(.43,.63,.81),smoothstep(-.12,.22,worldRay.y));
          float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
          outgoingLight=mix(outgoingLight,reflected,.23+.5*fresnel);
          #include <opaque_fragment>`,
        );
      };
    }
    instances.receiveShadow = true;
    instances.name = m.name;
    detail.add(instances);
  });
  const bounds = new T.Box3().setFromObject(root);
  if (
    bounds.min.x < -132 ||
    bounds.max.x > -8 ||
    bounds.min.z < 22 ||
    bounds.max.z > 156 ||
    detail.children.length !== 9
  )
    throw Error("XA02 footprint or window assembly mismatch");
  for (const m of [...model.children])
    if (/^(XA02|XA01|Wenxuan|Kunluan|Xuewu)/.test(m.name)) model.remove(m);
  // Separate batches keep the neighbouring colleges out of the XA02 footprint.
  for (const [name, cx, cz, rotation] of [
    ["Wenxuan", -199, 117, 0],
    ["Kunluan", 69, 82, Math.PI / 2],
    ["Xuewu", 177, 91, Math.PI / 2],
  ] as const) {
    const college = new T.Group();
    college.name = name;
    college.position.set(cx, elevation(cx, cz), cz);
    college.rotation.y = rotation + (name === "Wenxuan" ? 0.36 : -0.105);
    const {parts,awning}=collegeParts(name,rotation);
    college.add(awning);
    for (const [color, geometries] of parts) {
      const mesh = new T.Mesh(
        mergeGeometries(geometries),
        new T.MeshStandardMaterial({
          color: "#" + color,
          name: color,
          side: T.DoubleSide,
        }),
      );
      mesh.name = name + "_" + color;
      mesh.castShadow = mesh.receiveShadow = true;
      college.add(mesh);
    }
    model.add(college);
  }
  model.add(root);
  scene.add(detail);
  model.updateMatrixWorld(true);
}
