import * as T from "three";

// Batch the fixed pieces of each carriage and each stretch of track.
const block = new T.BoxGeometry();
const tube = new T.CylinderGeometry(1, 1, 1, 12);
const matte = new T.MeshLambertMaterial();
const glow = new T.MeshBasicMaterial();
const glass = new T.MeshPhongMaterial({
  color: "#74bfc3",
  specular: "#d6fcff",
  shininess: 44,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
});

type Piece = { matrix: T.Matrix4; color: T.Color };
export class Parts {
  private batches = new Map<T.Material, Map<T.BufferGeometry, Piece[]>>();
  private piece = new T.Object3D();
  add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: string,
    yaw = 0,
    roll = 0,
    pitch = 0,
    finish: "solid" | "lit" | "glass" | "rod" = "solid",
  ) {
    const material = finish === "lit" ? glow : finish === "glass" ? glass : matte;
    const geometry = finish === "rod" ? tube : block;
    if (!this.batches.has(material)) this.batches.set(material, new Map());
    const group = this.batches.get(material)!;
    if (!group.has(geometry)) group.set(geometry, []);
    this.piece.position.set(x, y, z);
    this.piece.scale.set(w, h, d);
    this.piece.rotation.set(pitch, yaw, roll, "YXZ");
    this.piece.updateMatrix();
    group.get(geometry)!.push({ matrix: this.piece.matrix.clone(), color: new T.Color(paint) });
  }
  mount(group: T.Group) {
    for (const [material, sets] of this.batches) {
      for (const [geometry, pieces] of sets) {
        const mesh = new T.InstancedMesh(geometry, material, pieces.length);
        pieces.forEach(({ matrix, color }, i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, color);
        });
        mesh.castShadow = mesh.receiveShadow = material === matte;
        group.add(mesh);
      }
    }
  }
}

export const ivory = "#f4efdb",
  emerald = "#08645f",
  gold = "#eca83b",
  dark = "#19313b",
  steel = "#738993";

export function plate(
  group: T.Group,
  text: string,
  sub: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = Math.round((768 * h) / w);
  const ctx = canvas.getContext("2d")!;
  const H = canvas.height;
  ctx.fillStyle = "#10343c";
  ctx.fillRect(0, 0, 768, H);
  ctx.fillStyle = "#fac45b";
  ctx.fillRect(0, 0, 11, H);
  ctx.fillRect(757, 0, 11, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 " + Math.floor(H * (sub ? 0.51 : 0.68)) + 'px "PingFang SC", sans-serif';
  ctx.fillStyle = "#fff6d4";
  ctx.fillText(text, 384, H * (sub ? 0.37 : 0.51), 720);
  if (sub) {
    ctx.font = "600 " + Math.round(H * 0.212) + "px sans-serif";
    ctx.fillStyle = "#86dfc2";
    ctx.fillText(sub, 384, H * 0.787, 726);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const face = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
  face.position.set(x, y, z);
  face.rotation.y = yaw;
  group.add(face);
}
