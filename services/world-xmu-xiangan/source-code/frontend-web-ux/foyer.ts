import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { foyerFloor } from "./entrance-floor";
const c = Math.cos(0.075),
  s = Math.sin(0.075);
export function readingRoom() {
  const group = new T.Group();
  group.name = "德旺图书馆 · 门厅";
  group.position.set(-67 - 50 * s, foyerFloor, 139 - 50 * c);
  group.rotation.y = 0.075;
  const doors = [new T.Group(), new T.Group()];
  const batches = new Map<number, T.BufferGeometry[]>();
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(new T.BoxGeometry(w, h, d).translate(x, y, z));
  }
  const wood = 0x885337,
    oak = 0xd19a64,
    trim = 0xf8ead0,
    brass = 0xd9ab5b;
  box(0, -0.025, 42.6, 15, 0.05, 13.3, 0xdac5a6);
  for (let i = -7; i < 8; i++) box(i, 0.004, 42, 0.014, 0.008, 12, 0xac9677);
  for (let i = 36; i < 49; i++) box(0, 0.004, i, 15, 0.008, 0.014, 0xac9677);
  box(0, 5.3, 42, 15, 0.1, 12, trim);
  box(0, 0.012, 42.8, 3, 0.018, 11.6, 0x305f58);
  for (const side of [-1, 1]) {
    box(side * 1.37, 0.026, 42.8, 0.035, 0.014, 11.6, brass);
    box(side * 3.75, 0.78, 41.5, 1.55, 0.1, 4.3, oak);
    for (const edge of [-1, 1]) box(side * 3.75, 0.39, 41.5 + edge * 1.8, 1.26, 0.78, 0.18, wood);
    for (let i = 0; i < 3; i++) {
      const z = 39.85 + 1.68 * i;
      box(side * 3.75, 1, z, 0.06, 0.37, 0.06, wood);
      box(side * 3.75, 1.22, z, 0.38, 0.22, 0.38, 0x4c886c);
      box(side * 3.3, 0.86, z, 0.36, 0.05, 0.27, 0x29455f);
      box(side * 3.3, 0.9, z, 0.32, 0.025, 0.24, trim);
    }
    for (let i = 0; i < 4; i++) {
      const z = 37.55 + i * 2.35;
      box(side * 7.22, 1.93, z, 0.18, 3.86, 2.36, wood);
      for (const edge of [-1, 1]) box(side * 6.88, 1.92, z + edge * 1.16, 0.75, 3.84, 0.1, wood);
      for (let j = 0; j < 8; j++) {
        box(side * 6.85, 0.1 + j * 0.516, z, 0.8, 0.065, 2.28, oak);
        if (j === 7) break;
        for (let k = 0; k < 14; k++) {
          const color = [0x3c6f70, 0xe1cd97, 0xb2573d, 0x424867, 0x798553, 0x974e34][
            (j * 13 + i * 7 + k * k + 3 * k) % 6
          ];
          const h = 0.292 + ((j + k * 3 + i) % 7) * 0.02;
          box(side * 6.84, 0.133 + j * 0.516 + h / 2, z - 1.015 + k * 0.156, 0.56, h, 0.137, color);
        }
      }
    }
    for (const z of [38, 42, 46]) {
      box(side * 3.65, 5.17, z, 4.6, 0.14, 0.44, 0xfff0b2);
      box(side * 3.65, 5.04, z, 0.06, 0.25, 12, oak);
    }
    const door = doors[side === -1 ? 0 : 1];
    const pane = new T.Mesh(
      new T.BoxGeometry(1.74, 3.35, 0.065),
      new T.MeshStandardMaterial({
        color: 0x488093,
        transparent: true,
        opacity: 0.42,
        roughness: 0.2,
        depthWrite: false,
      }),
    );
    door.add(pane);
    const edgeMat = new T.MeshStandardMaterial({ color: 0x799293, metalness: 0.32 });
    for (const edge of [-1, 1]) {
      const frame = new T.Mesh(new T.BoxGeometry(0.065, 3.42, 0.12), edgeMat);
      frame.position.x = edge * 0.845;
      door.add(frame);
    }
    const bar = new T.Mesh(new T.BoxGeometry(1.72, 0.14, 0.1), edgeMat);
    bar.position.y = -0.45;
    door.add(bar);
    for (const edge of [-1, 1]) {
      const handle = new T.Mesh(
        new T.BoxGeometry(0.06, 0.85, 0.06),
        new T.MeshStandardMaterial({ color: brass }),
      );
      handle.position.set(-side * 0.68, -0.4, 0.12 * edge);
      door.add(handle);
    }
    door.position.set(side * 0.875, 1.72, 49.42);
    group.add(door);
  }
  const art = document.createElement("canvas");
  art.width = 1024;
  art.height = 384;
  const ctx = art.getContext("2d")!;
  ctx.fillStyle = "#144e4b";
  ctx.fillRect(0, 0, 1024, 384);
  ctx.strokeStyle = "#edc886";
  ctx.lineWidth = 5;
  ctx.strokeRect(13, 13, 998, 358);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff6d9";
  ctx.font = "bold 97px serif";
  ctx.fillText("德 旺 图 书 馆", 512, 158);
  ctx.font = "32px Georgia";
  ctx.fillText("D E W A N G    L I B R A R Y", 512, 229);
  ctx.font = "35px serif";
  ctx.fillText("自 强 不 息　·　止 于 至 善", 512, 314);
  const map = new T.CanvasTexture(art);
  map.colorSpace = T.SRGBColorSpace;
  const plaque = new T.Mesh(new T.PlaneGeometry(7, 2.625), new T.MeshBasicMaterial({ map }));
  plaque.position.set(0, 2.66, 36.15);
  group.add(plaque);
  for (const [color, parts] of batches) {
    const g = mergeGeometries(parts);
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.76,
      emissive: color,
      emissiveIntensity: color === 0xfff0b2 ? 1.6 : 0.12,
    });
    group.add(new T.Mesh(g, mat));
    for (const part of parts) part.dispose();
  }
  return {
    group,
    slide: (t: number) => {
      doors[0].position.x = -0.875 - t * 1.66;
      doors[1].position.x = 0.875 + t * 1.66;
    },
  };
}
