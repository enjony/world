import * as T from "three";

// Birds swim in world coordinates, so the same pair appears from the path and in reflections.
function plumage() {
  const bird = new T.Group();
  const charcoal = new T.MeshStandardMaterial({ color: 0x242532, roughness: 0.7 });
  const oval = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color?: number,
  ) => {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 14, 9),
      color ? new T.MeshStandardMaterial({ color }) : charcoal,
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    bird.add(mesh);
    return mesh;
  };
  return { bird, oval, charcoal };
}
function swan() {
  const { bird, oval, charcoal } = plumage();
  oval(0, 0.106, 0, 0.423, 0.196, 0.222);
  for (const side of [-1, 1]) {
    oval(-0.057, 0.191, side * 0.132, 0.33, 0.136, 0.119).rotation.z = -0.18;
    for (let j = 0; j < 5; j++)
      oval(-0.305 + j * 0.052, 0.255, side * (0.12 + j * 0.013), 0.152, 0.066, 0.058).rotation.z =
        -0.49;
    oval(0.46, 0.737, side * 0.058, 0.014, 0.014, 0.012, 0x79514a);
  }
  for (let j = 0; j < 26; j++) {
    const a = j * 2.4;
    const x = -0.13 + 0.202 * Math.sin(a),
      z = Math.cos(a) * 0.117;
    oval(
      x,
      0.29 - 0.064 * Math.sin(a) + 0.027 * Math.sin(4.7 * a),
      z,
      0.087,
      0.032,
      0.041,
    ).rotation.z = -0.28 - 0.19 * Math.cos(a * 3.3);
  }
  const curve = swanNeck();
  const neck = new T.Mesh(new T.TubeGeometry(curve, 24, 0.047, 14, false), charcoal);
  neck.castShadow = true;
  bird.add(neck);
  oval(0.445, 0.717, 0, 0.098, 0.075, 0.067);
  oval(0.576, 0.667, 0, 0.105, 0.035, 0.039, 0xd33318).rotation.z = -0.41;
  oval(0.661, 0.63, 0, 0.027, 0.027, 0.044, 0xffc994);
  return bird;
}
export function lakeBirds(scene: T.Scene) {
  const first = swan(),
    second = first.clone();
  scene.add(first, second);
  return (t: number) => {
    const drift = Math.sin(t * 0.23);
    first.position.set(
      -547.92 + drift * 0.09,
      0.026 + 0.009 * Math.sin(t * 2),
      -246.88 - drift * 0.11,
    );
    second.position.set(-549.49, 0.021 + 0.013 * Math.sin(t * 1.78), -248.02 + drift * 0.127);
    first.rotation.y = -1.96 + 0.22 * drift;
    second.rotation.y = -1.4 - 0.33 * drift;
  };
}

function swanNeck() {
  return new T.CatmullRomCurve3(
    [
      [0.289, 0.152],
      [0.43, 0.3],
      [0.353, 0.54],
      [0.364, 0.675],
      [0.446, 0.731],
    ].map(([x, y]) => new T.Vector3(x, y, 0)),
  );
}
