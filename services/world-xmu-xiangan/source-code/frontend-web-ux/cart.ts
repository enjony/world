import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Open electric campus shuttle. The driver's eye sits 1.55 m above the road.
export function campusCart() {
  const root = new T.Group();
  root.name = "翔安 · 校园观光车";
  const cream = 0xfff7e3,
    ink = 0x1d3138,
    green = 0x0c7069,
    leather = 0xb17245,
    trim = 0xb8cac8;
  const batches = new Map<number, T.BufferGeometry[]>();
  function part(g: T.BufferGeometry, color: number) {
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(g.index ? g.toNonIndexed() : g);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    r = 0.022,
    tilt = 0,
  ) {
    part(new RoundedBoxGeometry(w, h, d, 1, r).rotateX(tilt).translate(x, y, z), color);
  }
  box(0, 0.38, 0, 1.72, 0.25, 3.88, ink, 0.12);
  box(0, 0.53, 0, 1.79, 0.18, 3.96, green, 0.08);
  box(0, 0.78, -1.55, 1.74, 0.58, 1.01, green, 0.17);
  box(0, 1.01, -1.57, 1.74, 0.2, 0.96, cream, 0.1, 0.08);
  box(0, 0.73, 1.62, 1.75, 0.46, 0.7, cream, 0.1);
  box(0, 0.57, 1.98, 1.62, 0.12, 0.075, trim);
  box(0, 0.83, 1.987, 0.76, 0.22, 0.025, green);
  box(0, 2.08, 0, 1.96, 0.145, 4, cream, 0.071);
  box(0, 1.998, 0, 1.85, 0.055, 3.87, green);
  box(0, 1.1, -1.09, 1.68, 0.22, 0.2, ink, 0.05);
  for (const z of [-0.18, 1.05]) {
    box(0, 0.78, z, 1.56, 0.2, 0.56, leather, 0.095);
    box(0, 1.04, z + 0.3, 1.56, 0.62, 0.13, leather, 0.06, -0.1);
    box(0, 1.27, z + 0.39, 1.48, 0.052, 0.052, trim);
    for (const sign of [-1, 1]) {
      box(sign * 0.76, 0.87, z, 0.05, 0.44, 0.05, ink);
      box(sign * 0.76, 1.08, z, 0.055, 0.055, 0.43, ink);
    }
  }
  for (const sign of [-1, 1]) {
    for (const z of [-1.35, 0.46, 1.68]) box(sign * 0.818, 1.27, z, 0.059, 1.55, 0.069, ink);
    box(sign * 0.92, 0.46, 0, 0.14, 0.09, 1.65, trim);
    box(sign * 0.95, 1.45, -1.35, 0.19, 0.14, 0.08, ink);
    box(sign * 0.59, 0.82, -2.046, 0.4, 0.15, 0.04, 0xffedba, 0.02);
    box(sign * 0.62, 0.8, 1.963, 0.32, 0.17, 0.065, 0xc42b22, 0.03);
  }
  part(new T.TorusGeometry(0.18, 0.019, 8, 26).rotateX(-0.6).translate(-0.42, 1.225, -0.86), ink);
  box(-0.42, 1.16, -1, 0.06, 0.08, 0.39, ink, 0.015, -0.4);
  const wheels: T.Group[] = [];
  for (const side of [-1, 1])
    for (const z of [-1.32, 1.35]) {
      const wheel = new T.Group();
      wheel.position.set(side * 0.82, 0.328, z);
      const tyre = new T.Mesh(
        new T.CylinderGeometry(0.325, 0.325, 0.211, 28).rotateZ(Math.PI / 2),
        new T.MeshStandardMaterial({ color: 0x192124, roughness: 0.87 }),
      );
      const rim = new T.Mesh(
        new T.CylinderGeometry(0.186, 0.186, 0.226, 16).rotateZ(Math.PI / 2),
        new T.MeshStandardMaterial({ color: trim, metalness: 0.42 }),
      );
      wheel.add(tyre, rim);
      for (let k = 0; k < 3; k++)
        wheel.add(
          new T.Mesh(
            new T.BoxGeometry(0.23, 0.047, 0.31).rotateX((k * Math.PI) / 3),
            tyre.material,
          ),
        );
      wheels.push(wheel);
      root.add(wheel);
    }
  for (const [color, parts] of batches) {
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({
        color,
        roughness: 0.47,
        metalness: color === trim ? 0.55 : 0.1,
      }),
    );
    mesh.receiveShadow = true;
    root.add(mesh);
    parts.forEach((p) => p.dispose());
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.72, 3.7),
    new T.MeshBasicMaterial({
      color: 0x122a2c,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);
  const plate = document.createElement("canvas");
  plate.width = 512;
  plate.height = 128;
  const ctx = plate.getContext("2d")!;
  ctx.fillStyle = "#135451";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#fff5ce";
  ctx.font = "bold 68px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("翔 安 · 01", 256, 88);
  const map = new T.CanvasTexture(plate);
  map.colorSpace = T.SRGBColorSpace;
  const back = new T.Mesh(new T.PlaneGeometry(0.75, 0.193), new T.MeshBasicMaterial({ map }));
  back.position.set(0, 0.83, 2.002);
  root.add(back);
  return {
    root,
    update(angle: number, steer: number) {
      wheels.forEach((wheel, i) => {
        wheel.rotation.set(angle, i % 2 === 0 ? -steer * 0.32 : 0, 0, "YXZ");
      });
    },
  };
}
