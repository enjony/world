import * as T from "three";

// Original painted panels. Photos inform scale, fading and the rhythm of the wall,
// never the individual students' illustrations. Rows share a palette, not a motif.
export function paintings(high: boolean) {
  const canvas = document.createElement("canvas");
  const width = high ? 512 : 320;
  canvas.width = width * 5;
  canvas.height = width * 4;
  const p = canvas.getContext("2d")!;
  p.scale(width / 512, width / 512);
  let seed = 1921;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const disk = (x: number, y: number, r: number, color: string) => {
    p.fillStyle = color;
    p.beginPath();
    p.arc(x, y, r, 0, Math.PI * 2);
    p.fill();
  };
  const line = (color: string, w: number, ...pts: number[]) => {
    p.beginPath();
    for (let i = 0; i < pts.length; i += 2) p.lineTo(pts[i]!, pts[i + 1]!);
    p.strokeStyle = color;
    p.lineWidth = w;
    p.stroke();
  };
  const text = (
    word: string,
    x: number,
    y: number,
    h: number,
    color: string,
    edge = "",
    font = "Songti SC",
  ) => {
    p.font = "bold " + h + 'px "' + font + '", serif';
    p.fillStyle = color;
    p.textAlign = "center";
    p.textBaseline = "middle";
    if (edge) {
      p.strokeStyle = edge;
      p.lineWidth = h * 0.12;
      p.strokeText(word, x, y, 460);
    }
    p.fillText(word, x, y, 460);
  };
  const palettes = [
    ["#f1ebce", "#283f52", "#a8372d", "#eda93a", "#657f73"],
    ["#173246", "#5ca4b1", "#ed6749", "#f5d473", "#f3edda"],
    ["#e3a539", "#9e2918", "#242640", "#308e91", "#f8e0b7"],
    ["#e7ece3", "#142c38", "#085974", "#b62e42", "#e4ac42"],
    ["#802942", "#202d50", "#dd5730", "#efa93c", "#f9dab4"],
    ["#22677b", "#17374c", "#f3d384", "#f6ede1", "#cf4339"],
    ["#1b243f", "#943460", "#ff6e49", "#d0e98f", "#78c3be"],
    ["#e2dfd5", "#31312b", "#176881", "#9d3320", "#f6bc54"],
  ];
  const words =
    "海风 鹭岛 逆光 理想 青春 坚持 心跳 赴约 自由 欢喜 潮汐 木棉 出发 流星 好梦 云海 相遇 一夏 时光 远方 热爱 南强 厦天 等风 故事 新芽 晚霞 愿望 同行 初见 远航 山海 潮声 逐梦 盛夏 潮起 思源 晴空 好久不见 明天".split(
      " ",
    );
  for (let i = 0; i < 40; i++) {
    const [paper, ink, warm, gold, bright] = palettes[Math.floor(i / 5)]!;
    const C = ink!,
      R = warm!,
      B = bright!,
      Y = gold!;
    p.save();
    p.translate((i % 5) * 512, Math.floor(i / 5) * 256);
    p.fillStyle = "#e2decf";
    p.fillRect(0, 0, 512, 256);
    p.beginPath();
    p.rect(4 + rand() * 12, 4 + rand() * 13, 483 + rand() * 12, 221 + rand() * 14);
    p.clip();
    p.fillStyle = paper!;
    p.fillRect(0, 0, 512, 256);
    p.lineCap = p.lineJoin = "round";
    const word = words[i]!;
    for (let j = 0; j < 48; j++) disk(rand() * 512, rand() * 256, rand() * 1.9, B);
    switch ((i * 3 + Math.floor(i / 5) * 2) % 8) {
      case 0: {
        // Horizon, ridgelines and a lighthouse.
        disk(98 + rand() * 205, 90, 62, Y);
        for (let j = 0; j < 4; j++) {
          const y = 132 + 25 * j;
          p.beginPath();
          p.moveTo(0, 256);
          for (let x = 0; x <= 528; x += 12)
            p.lineTo(x, y + Math.sin(x * 0.015 + j * 3) * 24 - rand() * 9);
          p.lineTo(528, 256);
          p.fillStyle = [B, R, C, B][j]!;
          p.fill();
        }
        for (let j = 0; j < 8; j++)
          line(j % 2 ? R : "#fff3dc", 17, 365 - j * 1.15, 44 + j * 16, 391 + j * 1.15, 44 + j * 16);
        line(C, 7, 356, 32, 378, 20, 400, 32, 356, 32);
        line(C, 5, 373, 9, 373, 21);
        line(C, 5, 351, 56, 405, 56);
        for (let j = 0; j < 6; j++) {
          const x = 40 + rand() * 240,
            y = 33 + rand() * 52;
          line(C, 2.7, x, y, x + 8, y + 5, x + 17, y - 2);
        }
        text(word, 126, 180, 38, "#faf2d2", C);
        break;
      }
      case 1:
        // Interlocking plum blossoms.
        for (let j = 0; j < 16; j++) {
          const x = rand() * 512,
            y = rand() * 256,
            r = 8 + rand() * 20;
          for (let t = 0; t < 5; t++) {
            const a = t * 1.257;
            disk(x + r * Math.cos(a), y + r * Math.sin(a), r * 0.8, j % 2 ? C : R);
          }
          disk(x, y, r * 0.49, Y);
        }
        text(word, 255, 119, 93, "#fff8e7", C);
        break;
      case 2:
        for (let j = 0; j < 6; j++) {
          const x = 38 + 88 * j;
          p.save();
          p.translate(x, 130);
          p.rotate(j % 2 ? 0.2 : -0.2);
          const color = j % 2 ? B : R;
          disk(0, 20, 37, color);
          line(color, 19, 5, 25, 28, -19, 24, -58);
          line(C, 4, 20, -61, 44, -52, 24, -49, 20, -61);
          disk(20, -61, 2.6, C);
          line(C, 3.3, -20, 50, -18, 88);
          line(C, 3.3, 7, 53, 5, 82);
          p.restore();
        }
        text(word, 100, 43, 35, Y, C);
        break;
      case 3:
        // Spray lettering over diagonals.
        for (let j = 0; j < 17; j++) {
          const x = rand() * 530 - 120;
          line(j % 2 ? B : R, rand() * 33 + 3, x - 25, 235, x + 140, 12);
          for (let k = 0; k < 9; k++) disk(x + rand() * 60, rand() * 256, rand() * 6, C);
        }
        p.translate(249, 125);
        p.rotate((rand() - 0.5) * 0.42);
        text(i % 2 ? "XIAMEN" : word, 4, 13, 122, R, "#f9e8d0", "Arial Black");
        text(i % 2 ? "XIAMEN" : word, 0, 0, 122, Y, C, "Arial Black");
        break;
      case 4:
        // A sea of fish.
        for (let j = 0; j < 11; j++) {
          const x = rand() * 475,
            y = rand() * 220,
            r = 12 + rand() * 51;
          const color = j % 2 ? R : B;
          p.beginPath();
          p.ellipse(x, y, r, r * 0.46, 0, 0, Math.PI * 2);
          p.fillStyle = color;
          p.fill();
          p.beginPath();
          p.moveTo(x - r * 0.8, y);
          p.lineTo(x - r * 1.36, y - r * 0.5);
          p.lineTo(x - r * 1.36, y + r * 0.5);
          p.fill();
          disk(x + r * 0.6, y, r * 0.1, C);
          line(Y, 2, x - r * 0.3, y - r * 0.32, x - r * 0.23, y + r * 0.36);
        }
        text(word, 255, 119, 61, "#fff8de", C);
        break;
      case 5:
        disk(376, 140, 100, R);
        disk(397, 112, 88, paper!);
        for (let j = 0; j < 46; j++) {
          const x = rand() * 512,
            y = rand() * 220,
            r = rand() * 8;
          line(B, 2, x - r, y, x + r, y);
          line(Y, 2, x, y - r, x, y + r);
        }
        p.beginPath();
        p.moveTo(60, 177);
        p.lineTo(294, 62);
        p.lineTo(175, 197);
        p.lineTo(152, 175);
        p.lineTo(134, 204);
        p.lineTo(127, 169);
        p.closePath();
        p.fillStyle = "#fff7d6";
        p.fill();
        line(C, 2.3, 127, 169, 294, 62, 151, 175, 134, 204);
        text(word, 366, 107, 44, B, C);
        break;
      case 6:
        // Rooftops and arcades.
        disk(244, 79, 60, Y);
        for (let j = 0; j < 5; j++) {
          const x = j * 102 + 3,
            y = 99 + rand() * 60;
          p.fillStyle = B;
          p.fillRect(x, y, 96, 256 - y);
          line(R, 13, x - 4, y, x + 27, y - 24, x + 72, y - 24, x + 102, y);
          line(C, 4, x - 8, y - 4, x + 100, y - 4);
          for (let m = 0; m < 4; m++) {
            disk(x + 14 + m * 22, y + 31, 8, C);
            p.fillStyle = C;
            p.fillRect(x + 6 + m * 22, y + 31, 16, 83);
          }
        }
        text(word, 251, 71, 46, "#fff5cf", C);
        break;
      default:
        for (let j = 0; j < 26; j++) {
          const x = rand() * 500,
            y = rand() * 270,
            r = rand() * 64 + 15;
          disk(x, y, r, j % 2 ? Y : C);
          disk(x, y, r * 0.77, paper!);
          disk(x, y, r * 0.4, R);
        }
        text(word, 254, 124, 100, "#fff3cb", C);
    }
    p.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
