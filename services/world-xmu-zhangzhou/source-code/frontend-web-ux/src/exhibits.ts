import * as T from "three";
import { arcadeBays, colonnades } from "./survey";

// Draw an original two-colour series for the display cases along the arcade.
// The photographs establish the frame positions, not the missing artwork.
function print(index: number) {
  const card = document.createElement("canvas");
  card.width = 288;
  card.height = 592;
  const c = card.getContext("2d")!;
  const ink = "#49372d",
    paper = "#efdec1",
    accent = "#903626";
  c.fillStyle = paper;
  c.fillRect(0, 0, 288, 592);
  c.fillStyle = accent;
  c.font = "bold 20px serif";
  c.textAlign = "center";
  c.fillText("厦 门 大 学", 144, 53);
  c.lineWidth = 2;
  c.strokeStyle = ink;
  c.strokeRect(12, 12, 264, 568);
  c.save();
  c.beginPath();
  c.rect(36, 89, 216, 342);
  c.clip();
  c.fillStyle = "#b5a78c";
  c.fillRect(36, 89, 216, 342);
  const circle = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  circle(172, 161, 45, paper);
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    c.moveTo(0, 480);
    for (let x = 0; x < 292; x += 4)
      c.lineTo(
        x,
        300 + j * 42 + 16 * Math.sin(0.034 * x + 2.22 * j) + 5 * Math.sin(0.12 * x + 0.4 * j),
      );
    c.lineTo(292, 480);
    c.fillStyle = ["#938164", "#725941", ink][j]!;
    c.fill();
  }
  if (index === 0) {
    for (let i = -2; i <= 2; i++) {
      const h = 207 - 29 * Math.abs(i),
        x = 144 + i * 37,
        y = 397 - h;
      c.fillStyle = paper;
      c.fillRect(x - 18, y, 36, h);
      c.fillStyle = ink;
      c.fillRect(x - 15, y + 6, 6, h - 9);
      for (let k = y + 13; k < 375; k += 22) c.fillRect(x - 5, k, 17, 10);
      c.beginPath();
      c.moveTo(x - 26, y);
      c.lineTo(x + 26, y);
      c.lineTo(x + 15, y - 18);
      c.lineTo(x - 16, y - 18);
      c.fillStyle = accent;
      c.fill();
    }
    c.fillStyle = ink;
    c.fillRect(133, 338, 22, 63);
    c.fillStyle = paper;
    for (let i = 0; i < 6; i++) c.fillRect(50 - 4 * i, 402 + 5 * i, 188 + 8 * i, 3);
  } else if (index === 1) {
    for (const x of [80, 209]) {
      for (const s of [-1, 1]) {
        c.fillStyle = paper;
        c.fillRect(x + 18 * s - 8, 212, 16, 172);
        c.fillRect(x + 18 * s - 15, 211, 30, 15);
        c.fillStyle = ink;
        c.fillRect(x + 18 * s + 1, 226, 6, 167);
      }
      c.fillStyle = accent;
      c.fillRect(x - 46, 197, 92, 13);
      c.fillStyle = paper;
      c.fillRect(x - 38, 179, 76, 4);
      for (let j = -3; j <= 3; j++) c.fillRect(x + 11 * j - 2, 176, 5, 21);
    }
  } else {
    for (let j = 0; j < 6; j++) {
      const x = 45 + j * 39,
        y = 286 + 72 * Math.sin(j * 2.37);
      c.fillStyle = ink;
      c.fillRect(x, y, 3, 243);
      for (let k = -2; k <= 2; k++) {
        c.fillStyle = k % 2 ? accent : paper;
        c.beginPath();
        c.ellipse(x + 7 * k, y, 8, 20, 0.35 * k, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = ink;
      c.beginPath();
      c.ellipse(x + 12, y + 44, 33, 9, -0.42, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
  c.fillStyle = ink;
  c.font = "bold 33px serif";
  c.fillText(["图 书 馆", "正 大 门", "湖 畔 荷 塘"][index]!, 144, 494);
  c.fillStyle = accent;
  c.font = "18px serif";
  c.fillText("漳 州 校 区", 144, 543);
  const image = new T.CanvasTexture(card);
  image.colorSpace = T.SRGBColorSpace;
  image.anisotropy = 4;
  return image;
}

export function exhibits() {
  const root = new T.Group();
  const frames: T.Matrix4[][] = [[], [], []];
  for (const [a, end, z] of colonnades) {
    for (const [i, bay] of arcadeBays(a, end).entries()) {
      if (i % 3 !== 1) continue;
      for (const s of [-1, 1]) {
        const m = new T.Matrix4().makeRotationY(s > 0 ? Math.PI : 0);
        m.setPosition(bay.x, 1.857, z + s * 1.565);
        frames[(Math.floor(i / 3) + Number(s > 0)) % 3]!.push(m);
      }
    }
  }
  for (const [i, group] of frames.entries()) {
    const mesh = new T.InstancedMesh(
      new T.PlaneGeometry(0.342, 0.697),
      new T.MeshStandardMaterial({ map: print(i), roughness: 0.67 }),
      group.length,
    );
    group.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
