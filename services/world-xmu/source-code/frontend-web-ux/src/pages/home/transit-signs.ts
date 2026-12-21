import * as T from "three";
import { platforms, type Line } from "./transit-lines";
import { type Kerb, type Route } from "./transit-path";

const green = "#00634e",
  pale = "#f6f7ef";
type Print = { x: number; y: number; w: number; h: number };
export const ledKey = (line: Line, to: string) => line.number + " " + to;
export const shortName = (n: string) =>
  n === "思明校区环线"
    ? "校内环线"
    : n === "海韵高峰专线"
      ? "海韵专线"
      : n.replace("鹭岛观光", "观光");

// Kerbside names, timetables and destination boxes share one texture.
// No font download, per-bus canvas or per-frame text measurement.
export function printSigns(stops: Map<string, Kerb>, routes: Route[], high: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = high ? 2048 : 1024;
  const ctx = canvas.getContext("2d")!;
  const scale = canvas.width / 2048;
  ctx.scale(scale, scale);
  const signs = new Map<string, Print>();
  let x = 0,
    y = 0;
  function cell(key: string, i: number, w: number, h: number, top: number, bg: string) {
    const cols = Math.floor(2048 / w);
    x = (i % cols) * w;
    y = top + Math.floor(i / cols) * h;
    if (y + h > 2048) throw new Error("公交标牌超出贴图范围");
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    signs.set(key, {
      x: (x + 1) / 2048,
      y: 1 - (y + h - 1) / 2048,
      w: (w - 2) / 2048,
      h: (h - 2) / 2048,
    });
  }
  function text(
    value: string,
    u: number,
    v: number,
    size: number,
    w: number,
    color: string,
    align: CanvasTextAlign = "center",
  ) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.font = "bold " + size + 'px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(value, x + u, y + v, w);
  }
  let board = 0,
    header = 0,
    led = 0;
  for (const stop of stops.values()) {
    const [name, towards] = platforms[stop.id];
    cell(stop.id, board++, 186, 278, 0, pale);
    ctx.fillStyle = green;
    ctx.fillRect(x, y, 186, 59);
    text(name, 93, 20, 24, 172, pale);
    text(towards, 93, 45, 14, 168, "#a9f1d1");
    const list = stop.services;
    const cols = list.length > 8 ? 3 : list.length > 4 ? 2 : 1;
    const n = Math.ceil(list.length / cols),
      spacing = Math.min(48, 180 / n),
      w = 176 / cols;
    for (const [j, { line }] of list.entries()) {
      const u = 5 + (j % cols) * w,
        v = 67 + Math.floor(j / cols) * spacing;
      ctx.fillStyle = j % 2 ? "#e0ece7" : "#d6e6e0";
      ctx.fillRect(x + u + 2, y + v, w - 4, spacing - 3);
      text(
        shortName(line.number),
        u + w / 2,
        v + spacing / 2 - 1,
        Math.min(30, spacing * 0.73),
        w - 9,
        green,
      );
    }
    text("厦 大 漫 游    ·    公 交", 93, 261, 13, 160, green);
    if (stop.flag) continue;
    cell(stop.id + "-roof", header++, 510, 40, 1392, green);
    text("厦门公交", 13, 20, 17, 85, "#a9f1d1", "left");
    text(name, 255, 20, 28, 272, pale);
    text(towards, 496, 20, 16, 103, pale, "right");
  }
  for (const track of routes)
    if (track.line.service !== "限行绕行")
      for (const { to } of track.destinations) {
        const key = ledKey(track.line, to);
        if (signs.has(key)) continue;
        cell(key, led++, 224, 42, 1596, "#0c141b");
        text(shortName(track.line.number), 39, 21, 30, 69, "#ffe869");
        text(to, 147, 21, 24, 139, "#ffb34e");
      }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map: texture, toneMapped: false });
  return { signs, material };
}

// A plane batch with explicit UVs works for both upright boards and the
// moving front, rear and right-hand side of each bus.
export function panels(group: T.Group, atlas: ReturnType<typeof printSigns>, capacity: number) {
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(capacity * 12), 3);
  const uv = new T.BufferAttribute(new Float32Array(capacity * 8), 2);
  const indices: number[] = [];
  for (let j = 0; j < capacity * 4; j += 4) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  geo.setAttribute("position", pos);
  geo.setAttribute("uv", uv);
  geo.setIndex(indices);
  const mesh = new T.Mesh(geo, atlas.material);
  mesh.frustumCulled = false;
  group.add(mesh);
  const v = new T.Vector3();
  let i = 0;
  return {
    add(
      key: string,
      m: T.Matrix4,
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      angle: number,
    ) {
      const tile = atlas.signs.get(key)!;
      for (let j = 0; j < 4; j++) {
        const u = j % 2,
          t = j >> 1,
          w = (u - 0.5) * width;
        v.set(
          x + w * Math.cos(angle),
          y + (t - 0.5) * height,
          z - w * Math.sin(angle),
        ).applyMatrix4(m);
        pos.setXYZ(i, v.x, v.y, v.z);
        uv.setXY(i, tile.x + tile.w * u, tile.y + tile.h * t);
        i++;
      }
    },
    flush() {
      geo.setDrawRange(0, (i / 4) * 6);
      pos.needsUpdate = uv.needsUpdate = !!i;
      mesh.visible = i > 0;
      i = 0;
    },
  };
}
