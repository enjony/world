import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Journey } from "./journey";
import { lean, pedal, steering } from "./cycle-pose";

// Frame dimensions in metres. Forward is local -Z, and the two tyre
// contacts lie on the same ground used by the rider. Batch by moving part.
type P = [number, number, number];
const steel = 0xbec4bb,
  rubber = 0x1c1a19,
  lacquer = 0x17746f,
  dark = 0x30363a,
  brass = 0xc18b42;
const up = new T.Vector3(0, 1, 0);
function assembly(name: string) {
  const parts: T.BufferGeometry[] = [];
  function part(g: T.BufferGeometry, tint: number) {
    const c = new T.Color(tint);
    const count = g.getAttribute("position").count;
    const rgb = new T.BufferAttribute(new Float32Array(3 * count), 3);
    for (let i = 0; i < count; i++) rgb.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", rgb);
    parts.push(g);
  }
  function rod(a: P, b: P, r: number, tint: number, segments = 12) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a));
    const g = new T.CylinderGeometry(r, r, axis.length(), segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    part(g, tint);
  }
  function cable(points: P[], r: number, tint: number) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    part(new T.TubeGeometry(curve, 18, r, 8, false), tint);
  }
  function build() {
    const combined = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new T.Mesh(
      combined,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.28 }),
    );
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
  return { part, rod, cable, build };
}

function wheel() {
  const b = assembly("Bicycle wheel");
  for (const [r, t, tint] of [
    [0.312, 0.023, rubber],
    [0.302, 0.013, steel],
    [0.318, 0.003, 0x747874],
  ] as const) {
    b.part(new T.TorusGeometry(r, t, 8, 56).rotateY(Math.PI / 2), tint);
  }
  b.rod([-0.069, 0, 0], [0.069, 0, 0], 0.031, dark, 20);
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14;
    const s = i % 2 ? 1 : -1;
    b.rod(
      [s * 0.036, 0.021 * Math.sin(a + 0.28), 0.021 * Math.cos(a + 0.28)],
      [0, 0.304 * Math.sin(a), 0.304 * Math.cos(a)],
      0.0013,
      steel,
      4,
    );
  }
  b.rod([0.044, 0, 0], [0.049, 0, 0], 0.083, 0x878789, 24);
  b.part(new T.BoxGeometry(0.021, 0.042, 0.069).translate(0, 0.243, 0), 0xff933e);
  return b.build();
}

function speedometer() {
  const map = document.createElement("canvas");
  map.width = 272;
  map.height = 156;
  const c = map.getContext("2d")!;
  const texture = new T.CanvasTexture(map);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.092, 0.055),
    new T.MeshBasicMaterial({ map: texture }),
  );
  screen.name = "Bicycle speedometer";
  screen.position.set(0, 1.207, -0.069);
  screen.rotation.x = -0.664;
  let last = -1;
  return {
    screen,
    display(speed: number) {
      const kph = Math.round(speed * 3.6);
      if (kph === last) return;
      last = kph;
      c.fillStyle = "#111e20";
      c.fillRect(0, 0, map.width, map.height);
      c.font = "600 106px monospace";
      c.fillStyle = "#edf6dd";
      c.textAlign = "right";
      c.fillText(String(kph).padStart(2, "0"), 172, 117);
      c.fillStyle = "#a5bfb9";
      c.font = "bold 27px system-ui";
      c.fillText("km/h", 250, 115);
      c.fillStyle = "#54d9bb";
      for (let i = 0; i < 14; i++)
        c.fillRect(22 + i * 16, 15, 11, Math.round(kph / 5) >= i ? 11 : 3);
      texture.needsUpdate = true;
    },
  };
}

export function bicycle() {
  const root = new T.Group(),
    fork = new T.Group();
  root.name = "Campus bicycle";
  root.visible = false;
  fork.position.z = -0.555;
  const b = assembly("Bicycle frame");
  b.rod([0, 0.325, 0.06], [0, 0.937, -0.513], 0.038, lacquer);
  b.rod([0, 0.325, 0.06], [0, 0.884, 0.183], 0.026, lacquer);
  b.rod([0, 0.79, 0.16], [0, 0.975, -0.518], 0.029, lacquer);
  b.rod([0, 0.802, 0.17], [0, 0.944, 0.199], 0.016, steel);
  b.part(
    new T.SphereGeometry(0.1, 18, 8).scale(0.89, 0.31, 1.47).translate(0, 0.958, 0.194),
    rubber,
  );
  for (const s of [-1, 1]) {
    b.rod([s * 0.061, 0.335, 0.473], [s * 0.023, 0.795, 0.164], 0.012, lacquer);
    b.rod([s * 0.061, 0.335, 0.473], [s * 0.02, 0.325, 0.06], 0.014, lacquer);
  }
  b.rod([0, 0.799, -0.567], [0, 1.074, -0.491], 0.032, lacquer, 20);
  b.rod([-0.089, 0.325, 0.06], [0.089, 0.325, 0.06], 0.032, dark);
  b.part(
    new T.TorusGeometry(0.096, 0.011, 6, 28).rotateY(Math.PI / 2).translate(0.072, 0.325, 0.06),
    steel,
  );
  const cranks = assembly("Crank arms");
  const pedals = [-1, 1].map((side) => {
    cranks.rod([side * 0.091, 0, 0], [side * 0.1, side * 0.158, 0], 0.015, steel, 8);
    const body = assembly("Pedal");
    body.part(new T.BoxGeometry(0.128, 0.022, 0.092), dark);
    body.part(new T.BoxGeometry(0.089, 0.015, 0.096), brass);
    const shoe = body.build();
    root.add(shoe);
    return { side, shoe };
  });
  const crank = cranks.build();
  crank.position.set(0, 0.325, 0.06);
  root.add(crank);
  const fixed = b.build();
  const front = wheel(),
    rear = front.clone();
  front.position.set(0, 0.335, -0.074);
  rear.position.set(0, 0.335, 0.475);
  const h = assembly("Handlebars and fork");
  h.rod([0, 0.951, 0.032], [0, 1.153, 0.086], 0.017, steel, 20);
  h.rod([0, 1.145, 0.086], [0, 1.151, -0.007], 0.022, dark, 20);
  h.rod([-0.063, 1.151, 0], [0.063, 1.151, 0], 0.018, steel, 16);
  h.rod([-0.023, 1.151, 0], [0.023, 1.151, 0], 0.025, dark, 18);
  h.rod([0, 1.155, -0.011], [0, 1.161, -0.082], 0.009, dark);
  h.rod([0, 1.161, -0.082], [0, 1.196, -0.084], 0.008, dark);
  h.part(new T.BoxGeometry(0.104, 0.066, 0.019).rotateX(-0.664).translate(0, 1.2, -0.078), rubber);
  for (const s of [-1, 1]) {
    h.cable(
      [
        [s * 0.061, 0.335, -0.074],
        [s * 0.053, 0.427, -0.07],
        [s * 0.044, 0.678, -0.036],
        [s * 0.011, 0.826, -0.008],
      ],
      0.014,
      lacquer,
    );
    h.cable(
      [
        [s * 0.031, 1.151, 0],
        [s * 0.111, 1.161, -0.008],
        [s * 0.174, 1.204, 0.008],
        [s * 0.219, 1.209, 0.028],
      ],
      0.014,
      steel,
    );
    h.rod([s * 0.176, 1.204, 0.008], [s * 0.351, 1.219, 0.068], 0.015, dark, 16);
    h.rod([s * 0.216, 1.207, 0.022], [s * 0.348, 1.22, 0.067], 0.0205, 0x3d3228, 20);
    for (let j = 0; j < 13; j++) {
      const x = 0.218 + j * 0.0105,
        y = 1.208 + 0.001 * j,
        z = 0.023 + j * 0.0035;
      h.rod(
        [s * x, y, z],
        [s * (x + 0.003), y + 0.0003, z + 0.001],
        0.0217,
        j === 0 || j === 12 ? brass : rubber,
        12,
      );
    }
    h.rod([s * 0.194, 1.205, 0.014], [s * 0.208, 1.207, 0.019], 0.022, dark, 16);
    h.rod([s * 0.204, 1.207, 0.019], [s * 0.201, 1.196, -0.041], 0.011, dark);
    h.cable(
      [
        [s * 0.2, 1.195, -0.041],
        [s * 0.228, 1.186, -0.048],
        [s * 0.286, 1.18, -0.022],
        [s * 0.321, 1.177, -0.021],
      ],
      0.006,
      steel,
    );
    h.cable(
      [
        [s * 0.201, 1.195, -0.041],
        [s * 0.155, 1.176, -0.094],
        [s * 0.024, 1.057, -0.183],
        [-s * 0.036, 0.989, -0.148],
        [0, 0.734, -0.021],
      ],
      0.0034,
      rubber,
    );
    h.rod([s * 0.315, 1.179, -0.021], [s * 0.323, 1.178, -0.021], 0.009, dark);
    h.rod([s * 0.014, 1.145, 0.005], [s * 0.014, 1.176, 0.005], 0.0047, steel);
  }
  h.rod([-0.159, 1.192, 0.002], [-0.159, 1.238, 0.002], 0.009, dark);
  h.part(
    new T.SphereGeometry(0.031, 22, 10).scale(1, 0.72, 1).translate(-0.159, 1.242, 0.002),
    brass,
  );
  h.rod([-0.159, 1.26, 0.002], [-0.159, 1.266, 0.002], 0.006, dark);
  h.rod([-0.159, 1.23, 0.009], [-0.134, 1.22, 0.044], 0.005, dark);
  const meter = speedometer();
  fork.add(h.build(), front, meter.screen);
  root.add(fixed, fork, rear);
  return {
    root,
    update(j: Journey) {
      const e = j.eye;
      root.position.set(e.x, j.feet, e.z);
      root.rotation.set(0, -e.yaw, lean(j), "YXZ");
      fork.rotation.y = steering(j);
      crank.rotation.x = j.crankAngle;
      for (const { side, shoe } of pedals) pedal(side, j.crankAngle, shoe.position);
      front.rotation.x = rear.rotation.x = j.wheelAngle;
      meter.display(j.speed);
    },
  };
}
