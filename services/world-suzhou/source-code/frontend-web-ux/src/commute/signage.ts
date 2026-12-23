import * as T from "three";
import type { Sign } from "../region/landmark";
import { transform } from "../geography";

// A site owns a single, locally rasterised atlas. No web fonts, logo files
// or third party photo textures are fetched when the site comes into view.
export function signage(signs: Sign[]) {
  const image = document.createElement("canvas");
  image.width = 1024;
  image.height = Math.max(256, 128 * Math.ceil(signs.length / 2));
  const ctx = image.getContext("2d")!;
  const positions: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  signs.forEach(({ at: [x, y, z], w, h, title, brand, angle, color, ink }, i) => {
    const x0 = (i % 2) * 512,
      y0 = Math.floor(i / 2) * 128;
    ctx.fillStyle = color;
    ctx.fillRect(x0, y0, 512, 128);
    let left = 0;
    if (brand) {
      // Preserve the square panes after the texture is mapped onto the board.
      const d = (86 * 4 * h) / w;
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = ["#f35325", "#81bc06", "#05a6f0", "#ffba08"][j]!;
        ctx.fillRect(x0 + 16 + (j % 2) * d * 0.52, y0 + 20 + Math.floor(j / 2) * 46, d * 0.48, 42);
      }
      left = d + 20;
    }
    ctx.font = "600 88px -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif";
    ctx.fillStyle = ink ?? "#ffffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(title, x0 + 256 + left / 2, y0 + 68, 465 - left);
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const [r, s] = transform(x, z, angle, (a - 0.5) * w, 0);
      positions.push(r, y + (b - 0.5) * h, s);
      uv.push((x0 + 3 + a * 506) / image.width, 1 - (y0 + 3 + (1 - b) * 122) / image.height);
    }
    const n = i * 4;
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const material = new T.MeshBasicMaterial({ map });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "街区导视";
  geometry.addEventListener("dispose", () => {
    map.dispose();
    material.dispose();
  });
  return mesh;
}
