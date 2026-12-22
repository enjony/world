import * as T from "three";
import type { Vec } from "./geography";
import { Batch } from "./mesh";

export type Piece =
  | "shaft"
  | "bud"
  | "plinth"
  | "gong"
  | "ang"
  | "tail"
  | "coin"
  | "bell"
  | "finial";
export type Mount = {
  part: Piece;
  p: Vec;
  angle: number;
  color: number;
  size: number;
  flip: boolean;
};
export type Sign = {
  label: string;
  p: Vec;
  angle: number;
  width: number;
  height: number;
  dark: boolean;
};
export type Fixtures = { mounts: Mount[]; signs: Sign[] };
export class Work extends Batch {
  readonly mounts: Mount[] = [];
  readonly signs: Sign[] = [];
  part(part: Piece, p: Vec, angle: number, color: number, size = 1, flip = false) {
    this.mounts.push({ part, p, angle, color, size, flip });
  }
  plaque(label: string, p: Vec, angle: number, width: number, height: number, dark = true) {
    const [x, y, z] = p;
    this.box(
      x + Math.sin(angle) * 0.055,
      y,
      z - Math.cos(angle) * 0.055,
      width + 0.062,
      height + 0.06,
      0.094,
      dark ? 0x271d19 : 0xe8dac4,
      angle,
    );
    this.signs.push({ label, p, angle, width, height, dark });
  }
  build(name: string, material: T.Material) {
    const group = new T.Group();
    group.name = name;
    if (this.count) group.add(this.finish(name + "-shell", material));
    group.userData.fixtures = { mounts: this.mounts, signs: this.signs } satisfies Fixtures;
    return group;
  }
}
const signs = new Map<string, T.MeshLambertMaterial>();
export function hangSigns(root: T.Group) {
  const f = root.userData.fixtures as Fixtures | undefined;
  if (!f?.signs.length || root.userData.lettered) return;
  root.userData.lettered = true;
  for (const { label, p, angle, width, height, dark } of f.signs) {
    const key = label + dark + (height > width ? "v" : "h");
    let mat = signs.get(key);
    if (!mat) {
      const c = document.createElement("canvas");
      const resolution = label === "阁江甫杜" ? 768 : 320;
      c.width = Math.round(resolution * Math.min(1, width / height));
      c.height = Math.round(resolution * Math.min(1, height / width));
      const g = c.getContext("2d")!,
        v = height > width;
      const stone = label === "太平老街" && !dark;
      g.fillStyle = stone ? "#bab2a1" : dark ? "#251e21" : "#ede1c7";
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = dark ? "#bd8d49" : "#544438";
      g.lineWidth = 2;
      g.strokeRect(6, 6, c.width - 12, c.height - 12);
      g.fillStyle = stone ? "#a4630c" : dark ? "#ffe1a2" : "#352720";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font =
        "bold " +
        Math.min(
          (v ? c.width : c.height) * 0.77,
          ((v ? c.height : c.width) * 0.89) / label.length,
        ) +
        'px "Kaiti SC",STKaiti,KaiTi,serif';
      Array.from(label).forEach((l, i) => {
        const t = 0.057 + (0.886 * (i + 0.5)) / label.length;
        g.fillText(l, c.width * (v ? 0.5 : t), c.height * (v ? t : 0.52));
      });
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      mat = new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0x645746 });
      signs.set(key, mat);
    }
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), mat);
    mesh.name = label;
    mesh.position.set(...p);
    mesh.rotation.y = -angle;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}
