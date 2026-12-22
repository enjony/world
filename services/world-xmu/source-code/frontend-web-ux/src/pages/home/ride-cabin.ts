import * as T from "three";

// Interior in the Blender coach frame. +X points to the windscreen, +Z to
// the doors. The passenger sees the actual streets through open apertures.
export function cabin(scene: T.Scene) {
  const room = new T.Group();
  room.name = "Front saloon";
  const trim = 0x203339,
    rubber = 0x121c22,
    ivory = 0xdedccd,
    paint = 0x38a287,
    brass = 0xffb72f,
    metal = 0xa4b0ad,
    fabric = 0x195578;
  const part = new T.Object3D();
  const material = new T.MeshLambertMaterial();
  // Build exact buffers once. A stale capacity can discard a whole draw in WebKit.
  const finish: (() => void)[] = [];
  function batch(shape: T.BufferGeometry) {
    const instances: { matrix: T.Matrix4; tint: number }[] = [];
    finish.push(() => {
      const mesh = new T.InstancedMesh(shape, material, instances.length);
      instances.forEach(({ matrix, tint }, index) => {
        mesh.setColorAt(index, new T.Color(tint));
        mesh.setMatrixAt(index, matrix);
      });
      room.add(mesh);
    });
    return (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      tint: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      part.position.set(x, y, z);
      part.scale.set(w, h, d);
      part.rotation.set(rx, ry, rz);
      part.updateMatrix();
      instances.push({ matrix: part.matrix.clone(), tint });
    };
  }
  const box = batch(new T.BoxGeometry());
  const bar = batch(new T.CylinderGeometry(0.5, 0.5, 1, 10));
  const oval = batch(new T.SphereGeometry(0.5, 16, 10));
  const loop = batch(new T.TorusGeometry(1, 0.093, 7, 32));
  box(0, 0.54, 0, 10.35, 0.13, 2.43, 0x586569);
  box(0, 2.84, 0, 10.35, 0.15, 2.47, ivory);
  for (const side of [-1, 1]) {
    const z = 1.206 * side;
    box(0, 0.92, z, 10.38, 0.68, 0.12, ivory);
    box(0, 1.19, z, 10.39, 0.11, 0.17, paint);
    box(0, 1.255, z, 10.39, 0.046, 0.17, rubber);
    box(0, 2.71, z, 10.37, 0.17, 0.18, trim);
    box(0, 2.57, z, 10.37, 0.13, 0.1, rubber);
    box(0, 2.343, z, 10.37, 0.033, 0.075, trim);
    box(0, 2.755, side * 0.53, 9.8, 0.026, 0.091, 0xfff9db);
    for (let j = 0; j < 9; j++) {
      const x = -4.96 + j * 1.24;
      box(x, 1.914, z, 0.071, 1.39, 0.13, rubber);
      box(x, 1.913, z - 0.038 * side, 0.042, 1.38, 0.082, trim);
    }
    for (const x of [-3.78, -1.01, 1.01, 3.26]) {
      bar(x, 1.659, 0.48 * side, 0.036, 2.11, 0.036, brass);
      bar(x, 1.26, 0.48 * side, 0.043, 0.133, 0.043, trim);
    }
    bar(-0.67, 2.446, 0.48 * side, 0.039, 8.03, 0.039, brass, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const x = 2.62 - i * 1.21;
      if (side > 0 && i === 3) continue;
      for (const offset of [0.67, 0.998]) {
        const z = side * offset;
        box(x, 0.99, z, 0.43, 0.12, 0.308, fabric);
        box(x - 0.185, 1.258, z, 0.095, 0.603, 0.308, fabric, 0, 0, 0.126);
        box(x - 0.22, 1.565, z, 0.114, 0.056, 0.31, paint);
        bar(x - 0.229, 1.62, z, 0.029, 0.244, 0.029, brass, Math.PI / 2);
        bar(x, 0.782, z, 0.065, 0.355, 0.065, metal);
      }
    }
    box(5.126, 1.945, side * 1.113, 0.19, 1.65, 0.158, trim, 0, 0, 0.077);
    box(5.107, 1.937, side * 1.057, 0.17, 1.49, 0.071, rubber, 0, 0, 0.077);
    // Mirror brackets and graduated lamp surround on the front fascia.
    box(4.96, 2.434, side * 1.348, 0.087, 0.059, 0.547, trim);
    box(4.981, 2.184, side * 1.565, 0.09, 0.452, 0.185, trim);
    box(4.93, 2.183, side * 1.565, 0.014, 0.386, 0.14, 0x657982);
    box(4.916, 2.109, side * 1.565, 0.014, 0.011, 0.142, trim);
  }
  box(-5.08, 1.64, 0, 0.19, 2.1, 2.42, trim);
  // Driver's console, steering column and windscreen seals.
  box(5.15, 0.882, 0, 0.14, 0.772, 2.38, ivory);
  box(5.08, 1.21, 0, 0.28, 0.069, 2.34, rubber);
  box(5.075, 2.635, 0, 0.22, 0.363, 2.41, trim);
  box(5.035, 2.455, 0, 0.206, 0.055, 2.29, rubber);
  box(4.889, 1.148, 0, 0.422, 0.124, 2.252, trim);
  box(4.685, 1.138, 0, 0.042, 0.046, 2.21, metal);
  for (let j = 0; j < 8; j++) box(4.827, 1.212, 0.326 + j * 0.075, 0.104, 0.008, 0.031, rubber);
  for (const side of [-1, 1]) {
    box(5.04, 1.269, side * 0.497, 0.032, 0.038, 0.889, rubber, 0.05 * side);
    box(5.025, 1.265, side * 0.323, 0.046, 0.047, 0.412, trim, 0.12 * side);
  }
  box(4.627, 1.228, -0.655, 0.324, 0.275, 0.723, trim, 0, 0, 0.15);
  box(4.452, 1.224, -0.655, 0.036, 0.196, 0.586, rubber, 0, 0, 0.15);
  for (const z of [-0.76, -0.533]) {
    loop(4.421, 1.238, z, 0.076, 0.076, 0.076, 0x4cb3b1, 0, Math.PI / 2);
    box(4.408, 1.248, z, 0.012, 0.073, 0.008, 0xeb9e58, 0.51);
  }
  bar(4.304, 1.114, -0.648, 0.071, 0.632, 0.071, trim, 0, 0, 0.53);
  loop(4.163, 1.427, -0.648, 0.206, 0.206, 0.206, rubber, 1.571, 0, 0.53);
  box(4.163, 1.427, -0.648, 0.066, 0.05, 0.381, trim, 0, 0, 0.53);
  oval(4.163, 1.442, -0.648, 0.124, 0.08, 0.134, rubber);
  // Driver seated to the left. Hands stay on the rim.
  box(3.59, 1.25, -0.652, 0.146, 0.805, 0.495, trim, 0, 0, 0.082);
  oval(3.765, 1.36, -0.65, 0.4, 0.654, 0.532, 0x3c687e);
  bar(3.817, 1.675, -0.654, 0.118, 0.19, 0.118, 0xb47e5c);
  oval(3.823, 1.807, -0.65, 0.212, 0.274, 0.197, 0xbf8967);
  oval(3.795, 1.87, -0.65, 0.247, 0.181, 0.226, 0x202c33);
  box(3.926, 1.871, -0.65, 0.146, 0.018, 0.196, 0x293848);
  for (const side of [-1, 1]) {
    const z = -0.65 + side * 0.209;
    oval(3.797, 1.8, -0.65 + side * 0.098, 0.043, 0.06, 0.026, 0xb87c56);
    oval(3.831, 1.428, z, 0.148, 0.298, 0.153, 0x3c687e, 0, 0, 0.58);
    bar(4.036, 1.376, z, 0.087, 0.272, 0.087, 0xb67d58, 0, 0, -1.235);
    oval(4.164, 1.429, z, 0.089, 0.113, 0.072, 0xc08c6a);
  }
  // Card reader, vertical handrail and the door-side stop button.
  bar(4.525, 1.707, 0.747, 0.042, 2.153, 0.042, brass);
  box(4.436, 1.328, 0.74, 0.138, 0.271, 0.218, 0x14404c, 0, 0, 0.185);
  box(4.369, 1.38, 0.74, 0.028, 0.108, 0.164, 0x79cfc7, 0, 0, 0.185);
  box(4.367, 1.29, 0.74, 0.024, 0.042, 0.111, 0x258777, 0, 0, 0.185);
  box(4.509, 1.614, 0.74, 0.066, 0.093, 0.076, rubber);
  oval(4.469, 1.614, 0.74, 0.035, 0.061, 0.061, 0xef5147);
  for (const x of [3.706, 4.345, 4.964]) {
    bar(x, 1.659, 1.127, 0.035, 2.1, 0.035, brass);
    box(x, 1.26, 1.129, 0.064, 0.077, 0.099, trim);
  }
  // The straps pivot about the overhead rail with load changes.
  const straps = new T.Group();
  straps.position.set(0, 2.446, 0.48);
  const hand = new T.MeshLambertMaterial({ color: 0xe7a932 });
  const belt = new T.MeshLambertMaterial({ color: 0x25353a });
  const ring = new T.TorusGeometry(0.072, 0.013, 7, 18);
  const tie = new T.BoxGeometry(0.022, 0.198, 0.046);
  for (const x of [-0.27, 1.35, 2.24, 3.018]) {
    const grip = new T.Mesh(ring, hand);
    grip.position.set(x, -0.251, 0);
    grip.rotation.y = Math.PI / 2;
    const band = new T.Mesh(tie, belt);
    band.position.set(x, -0.092, 0);
    straps.add(grip, band);
  }
  for (const build of finish) build();
  room.add(straps);
  room.visible = false;
  scene.add(room);
  return { room, straps };
}
