import { trails } from "./hill";
import { collegeParts } from "./college";
import { siyuan } from "./siyuan";
import { aiqiu } from "./aiqiu";
import { natatorium } from "./natatorium";
import { golfRange } from "./golf";
import { drape, nearCollegeRoad } from "./terrain";
import { pondGeometry, inPond } from "./lakeside";
import { elevation } from "./elevation";
import roads from "./roads.json";
import * as T from "three";
import sites from "./sites.json";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const districts = [
  ["西南山地", -920, 153],
  ["西区宿舍", -752, -436],
  ["博学与映雪", -482, -642],
  ["北区场馆", -104, -572],
  ["芙蓉与南安", 420, -593],
  ["二期运动场", -935, -351],
  ["西区教学楼", -548, 98],
  ["国际学术交流中心", -638, 351],
  ["八闽园", 0, -989],
  ["信息学院", -1095, 186],
] as const;

export function furongReturn(site:(typeof sites)[number]){
  if(site.id!==383135 && site.id!==383136)return undefined;
  const w=site.id===383135?13:19;
  const angle=-.75;
  return {...site,angle,w,d:10,
    x:site.x+site.w/2-3+Math.cos(angle)*w/2,
    z:site.z-Math.sin(angle)*w/2};
}

// UVs represent bays and floors. Keep windows at a consistent human scale.
export function facade(brick: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  rect(0, 0, 256, 256, brick ? "#b9694c" : "#e7d7b9");
  for (let y = 0; y < 256; y += 8) {
    rect(0, y, 256, 1, "#ffffff30");
    for (let x = y % 16 ? 16 : 0; x < 256; x += 32) rect(x, y, 1, 8, "#ffffff25");
  }
  rect(26, 30, 204, 163, "#5e5045");
  const g = ctx.createLinearGradient(0, 38, 0, 180);
  g.addColorStop(0, "#324354");
  g.addColorStop(0.55, "#78939d");
  g.addColorStop(1, "#41555a");
  ctx.fillStyle = g;
  ctx.fillRect(34, 38, 188, 145);
  for (const x of [32, 94, 158, 220]) rect(x, 36, 4, 149, "#e9ddcd");
  rect(32, 82, 192, 5, "#e9ddcd");
  rect(20, 190, 216, 8, "#fff4e2");
  rect(17, 198, 220, 7, "#00000050");
  rect(0, 236, 256, 20, "#fff5e2");
  rect(0, 0, 256, 14, "#00000033");
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return new T.MeshStandardMaterial({ map: tex, roughness: 0.72 });
}
export function extendCampus(
  model: T.Group,
  makeFacade = facade,
  inspect?: (site: (typeof sites)[number], geometry: T.BufferGeometry) => void,
) {
  let active: (typeof sites)[number] | undefined;
  const plaster = makeFacade(false),
    brick = makeFacade(true);
  const batches = new Map<string, { material: T.Material; parts: T.BufferGeometry[] }>();
  let pad: number | undefined;
  let turn: {x:number;z:number;angle:number}|undefined;
  function put(g: T.BufferGeometry, color: string | T.Material, roof = false) {
    if(turn)g.translate(-turn.x,0,-turn.z).rotateY(turn.angle).translate(turn.x,0,turn.z);
    if (active?.angle)
      g.translate(-active.x, 0, -active.z).rotateY(active.angle).translate(active.x, 0, active.z);
    if (pad !== undefined) g.translate(0, pad, 0);
    else drape(g);
    if (active && roof) inspect?.(active, g);
    const key = (roof ? "Building" : "Ground") + (typeof color === "string" ? color : color.uuid);
    if (!batches.has(key))
      batches.set(key, {
        material:
          typeof color === "string"
            ? new T.MeshStandardMaterial({ color: "#" + color, name: color })
            : color,
        parts: [],
      });
    batches.get(key)!.parts.push(g);
  }
  function box(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    color: string,
    roof = false,
    angle = 0,
  ) {
    put(
      new T.BoxGeometry(
        w,
        h,
        d,
        pad === undefined ? Math.ceil(w / 5) : 1,
        1,
        pad === undefined ? Math.ceil(d / 5) : 1,
      )
        .rotateY(angle)
        .translate(x, y + h / 2, z),
      color,
      roof,
    );
  }
  function wing(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    red: boolean,
    segmented = false,
  ) {
    const h = floors * 3.6;
    const g = new T.BoxGeometry(w, h, d),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((i < 8 ? d : w) / 3.4)), uv.getY(i) * floors);
    put(g.translate(x, h / 2, z), red ? brick : plaster, true);
    box(x, z, w + 0.7, d + 0.7, 0, 0.72, "a79887", true);
    box(x, z, w + 1.8, d + 1.8, h, 0.6, "f3e7cf", true);
    if (floors >= 5) {
      for (let floor = 1; floor < floors; floor++) {
        box(x, z, w + 0.7, d + 0.7, floor * 3.6 - 0.18, 0.22, "e9e2d2", true);
      }
      for (const side of [-1, 1]) {
        box(x + side * (w / 2 - 0.45), z, 0.94, d + 0.8, 0, h, "f4efe6", true);
        box(x + side * 2.6, z + d / 2 + 0.64, 0.38, 1.25, 0, 3.2, "cac5ba", true);
      }
      if (w > 24)
        for (const side of [-1, 1]) {
          const tx = x + side * w * 0.29;
          box(tx, z + d / 2 + 0.15, 3.1, 1.2, 0, h + 0.5, "e5d9c4", true);
          box(tx, z + d / 2 + 0.79, 1.9, 0.12, 1, h - 1.6, "52717a", true);
          for (let j = 1; j <= floors; j++)
            box(tx, z + d / 2 + 0.86, 2.6, 0.3, j * 3.6 - 0.4, 0.25, "ece5da", true);
        }
    }
    if (segmented) {
      const count = Math.round(w / 12);
      const span = w / count;
      for (let i = 0; i < count; i++) {
        const cx = x - w / 2 + (i + 0.5) * span;
        const y = h + 0.6 + (i % 2) * 0.65;
        box(cx, z, span, d, h + 0.55, y - h + 0.4, "f3e7cf", true);
        for (const side of [-1, 1]) {
          const gable = new T.BufferGeometry();
          gable.setAttribute(
            "position",
            new T.Float32BufferAttribute([0, 0, -6.3, 0, 0, 6.3, 0, 2.85, 0], 3),
          );
          gable.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
          gable.setIndex(side === 1 ? [0, 2, 1] : [0, 1, 2]);
          gable.computeVertexNormals();
          put(gable.translate(cx + (side * span) / 2, y + 0.14, z), "f3e7cf", true);
          put(
            new T.BoxGeometry(span + 0.1, 0.24, 7.2)
              .rotateX(side * 0.42)
              .translate(cx, y + 1.55, z + side * 3.25),
            "b45031",
            true,
          );
          box(cx - span / 2, z + (side * d) / 2, 0.45, 0.8, 0, h + 0.5, "f3e7cf", true);
        }
        box(cx, z, span + 0.1, 0.4, y + 2.95, 0.22, "993d28", true);
      }
    } else if (active?.kind === "hall") {
      const pitch = Math.atan2(3.3, d / 2 + 0.6);
      const slope = Math.hypot(3.3, d / 2 + 0.6);
      const panels = Math.floor((w * (active.name.startsWith("芙蓉")?.74:.52)) / 3);
      const panelY=h+3.9-2.1*Math.tan(pitch);
      const glass = /南安|博学|映雪|芙蓉/.test(active.name);
      for (const sign of [-1, 1]) {
        const end = new T.BufferGeometry();
        end.setAttribute(
          "position",
          new T.Float32BufferAttribute([0, 0, -d / 2, 0, 0, d / 2, 0, 3.3, 0], 3),
        );
        end.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
        end.setIndex(sign === 1 ? [0, 2, 1] : [0, 1, 2]);
        end.computeVertexNormals();
        put(end.translate(x + (sign * w) / 2, h + 0.6, z), "f3e7cf", true);
        put(
          new T.BoxGeometry(w + 1, 0.28, slope)
            .rotateX(sign * pitch)
            .translate(x, h + 2.25, z + (sign * (d / 2 + 0.6)) / 2),
          "b45031",
          true,
        );
        for (let i = 0; i < panels; i++) {
          const px = x + (i - (panels - 1) / 2) * 3;
          put(
            new T.BoxGeometry(3, 0.15, 3.6)
              .rotateX(sign * pitch)
              .translate(px, panelY+.24, z + sign * 2.1),
            "f4efe6",
            true,
          );
          put(
            new T.BoxGeometry(2.78, 0.1, 3.32)
              .rotateX(sign * pitch)
              .translate(px, panelY+.38, z + sign * 2.1),
            glass ? "7caac0" : "666572",
            true,
          );
        }
      }
      box(x, z, w + 1.2, 0.46, h + 3.9, 0.25, "993d28", true);
    } else {
      const cap = new T.CylinderGeometry(0.48, 0.71, 3.6, 4, 1, false, Math.PI / 4);
      cap.scale(w + 2, 1, d + 2).translate(x, h + 2.4, z);
      put(cap, red ? "90432f" : "b45031", true);
      box(x, z, w * 0.68, d * 0.68, h + 4.2, 0.22, "993d28", true);
    }
    box(x, z + d / 2, 5, 1.8, 0, 3.1, "344851", true);
    box(x, z + d / 2, 7, 3.6, 3.1, 0.38, "efe3cc", true);
  }

  // West shore terrace joins the existing lake promenade to the faculty club.
  box(-313, -98, 174, 94, -0.08, 0.56, "bfd593");
  box(-258, -97, 61, 58, 0.48, 0.12, "d1c4aa");
  box(-224, -98, 4, 94, 0.48, 0.12, "fbebbf");
  box(-313, -52, 174, 4, 0.48, 0.12, "fbebbf");
  box(-313, -144, 174, 4, 0.48, 0.12, "fbebbf");
  for (const site of sites) {
    const { kind, name, x, z, w, d, id } = site;
    if (kind === "existing" || kind === "park") continue;
    active = site;
    pad = elevation(x, z);
    box(x, z, w + 4, d + 4, -0.08, 0.14, "d1c4aa");
    if (id === 384269) {
      const { parts, awning } = collegeParts("Building5", 0);
      for (const [color, geometries] of parts)
        for (const geometry of geometries)
          put(geometry.scale(w / 79, 1, d / 137).translate(x, 0, z), color, true);
      awning.scale.set(w / 79, 1, d / 137);
      awning.position.set(x, pad, z);
      awning.rotation.y = site.angle!;
      model.add(awning);
      continue;
    }
    if (id === 383143) {
      natatorium(x,z,(g,c)=>put(g,c,true));
      continue;
    }
    if (id === 383144) {
      aiqiu(x, z, (g, c) =>
        put(g.translate(-x, 0, -z).scale(1.36, 1, 1.3).translate(x, 0, z), c, true),
      );
      continue;
    }
    if (name.startsWith("至善")) {
      // Two separate source outlines share ID 511399. Only the southern one has one ridge.
      const angle = 0.42;
      const single = d < 40;
      function part(
        g: T.BufferGeometry,
        u: number,
        y: number,
        v: number,
        material: string | T.Material,
      ) {
        put(g.translate(u, y, v).rotateY(angle).translate(x, 0, z), material, true);
      }
      for (const v of single ? [4] : [-9, 9]) {
        const wall = new T.BoxGeometry(27, 14, 11);
        const uv = wall.attributes.uv;
        for (let i = 0; i < uv.count; i++)
          uv.setXY(i, uv.getX(i) * (i < 8 ? 3 : 8), uv.getY(i) * 4);
        part(wall, -2, 7, v, plaster);
        for (const side of [-1, 1]) {
          part(
            new T.BoxGeometry(28, 0.28, 6.6).rotateX(side * 0.46),
            -2,
            15.46,
            v + side * 2.9,
            "b45031",
          );
          part(new T.BoxGeometry(0.46, 14.6, 11.7), -2 + side * 13.5, 7.3, v, "f4efe6");
          const gable = new T.BufferGeometry();
          gable.setAttribute(
            "position",
            new T.Float32BufferAttribute([0, 0, -5.8, 0, 0, 5.8, 0, 2.8, 0], 3),
          );
          gable.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
          gable.setIndex(side === 1 ? [0, 2, 1] : [0, 1, 2]);
          gable.computeVertexNormals();
          part(gable, -2 + side * 13.5, 14.1, v, "f4efe6");
        }
        part(new T.BoxGeometry(28, 0.23, 0.45), -2, 16.95, v, "993d28");
        for (let i = 1; i <= 3; i++)
          part(new T.BoxGeometry(27.5, 0.24, 11.5), -2, i * 3.5, v, "e9e2d2");
      }
      const depth = single ? 18 : 29;
      part(new T.BoxGeometry(6, 11, depth), 14, 5.5, 0, "e9e2d2");
      part(new T.BoxGeometry(6.4, 0.4, depth + 0.4), 14, 11, 0, "bbb7b2");
      for (let i = -1; i <= 1; i++)
        part(new T.BoxGeometry(1.6, 7, 0.24), 14 + i * 1.86, 7, depth / 2, "52717a");
      continue;
    }
    if (id === 390470 || id === -2) {
      // The shed and its detached office follow the diagonal service yard.
      const angle = 0.89;
      function local(
        u: number,
        v: number,
        w: number,
        d: number,
        y: number,
        h: number,
        color: string,
      ) {
        box(
          x + u * Math.cos(angle) + v * Math.sin(angle),
          z - u * Math.sin(angle) + v * Math.cos(angle),
          w,
          d,
          y,
          h,
          color,
          true,
          angle,
        );
      }
      const shed = id === 390470;
      const length = shed ? 56 : 18,
        depth = shed ? 14 : 8;
      const height = shed ? 5 : 4;
      local(0, 0, length, depth, 0, 0.16, "b9b9b6");
      local(0, 0, length + 1, depth + 1, height, 0.3, "c7c8ce");
      local(0, 0, length + 0.5, depth + 0.5, height + 0.3, 0.1, "aaaab1");
      if (shed) {
        local(0, -6.8, length, 0.35, 0, height, "858690");
        for (let i = -4; i <= 4; i++) {
          local(i * 7, 6.6, 0.28, 0.32, 0, height, "e0deda");
          local(i * 7, 0, 0.23, 14, 4.55, 0.45, "8e9198");
        }
        for (let i = -27; i <= 27; i++) local(i, 0, 0.09, 14.5, 5.4, 0.07, "dedede");
      } else {
        local(0, 0, length, depth, 0, height, "ece9e2");
        for (let i = -2; i <= 2; i++) {
          local(i * 3.5, 4, 1.7, 0.18, i === 0 ? 0 : 1, i === 0 ? 2.9 : 1.9, "405664");
          local(i * 3.5, 4.12, 0.1, 0.1, 1, 1.9, "cccac5");
        }
      }
      continue;
    }
    if (id === 384275) {
      // Three asymmetric flat-roofed blocks around an open loading court.
      function block(cx: number, cz: number, width: number, depth: number, levels: number) {
        const top = levels * 4.2;
        box(cx, cz, width, depth, 0, top, "dedbd4", true);
        box(cx, cz, width + 0.4, depth + 0.4, top, 0.48, "f1ede8", true);
        box(cx, cz, width - 0.6, depth - 0.6, top + 0.48, 0.04, "aaa7a5", true);
        for (const sign of [-1, 1]) {
          const face = cz + (sign * depth) / 2;
          for (let i = 0; i < levels; i++) {
            box(cx, face, width - 1, 0.25, 1 + i * 4.2, 2.7, "52717a", true);
            box(cx, face, width, 0.48, 3.75 + i * 4.2, 0.27, "f4efe6", true);
          }
          const bays = Math.round(width / 4);
          for (let i = 1; i < bays; i++)
            box(cx - width / 2 + (i * width) / bays, face, 0.32, 0.5, 0, top, "eeeae5", true);
        }
      }
      block(x - 10, z + 38, 70, 20, 4);
      block(x + 34, z + 6, 20, 44, 2);
      block(x + 19, z - 38, 40, 20, 2);
      box(x - 40, z + 38, 10, 19, 17.3, 4, "e2deda", true);
      box(x - 40, z + 38, 10.4, 19.4, 21.3, 0.3, "f1ede8", true);
      box(x + 1, z + 32, 10, 7, 17.3, 2.2, "ece9e2", true);
      box(x + 1, z + 32, 9, 6, 19.5, 0.1, "aaa7a5", true);
      continue;
    }
    if (name === "思源餐厅") {
      siyuan(x, z, (geometry, color) => put(geometry, color, true));
      continue;
    }
    if (kind === "hall") {
      const furong = name.startsWith("芙蓉");
      wing(
        x,
        z,
        w,
        d,
        furong && !site.angle ? 7 : 6,
        furong || id % 8 === 0,
        name.startsWith("笃行"),
      );
      if (name.startsWith("映雪")) {
        // Recessed glazed stairs and paired balcony stacks on the six residential blocks.
        for (const side of [-1,1]) {
          const face=z+side*d/2;
          for (let floor=1;floor<6;floor++) {
            const y=floor*3.6;
            for (const edge of [-1,1]) {
              const u=x+edge*w*.235;
              box(u,face+side*.68,w*.37,1.45,y,.21,"eee9df",true);
              box(u,face+side*1.34,w*.37,.12,y+1.18,.1,"525f61",true);
              for(let i=-6;i<=6;i++)
                box(u+i*w*.029,face+side*1.34,.07,.08,y+.2,1,"657172",true);
            }
          }
          box(x,face+side*.45,5,.98,3.5,18.5,"547786",true);
          for(let i=1;i<=6;i++)
            box(x,face+side*.98,5.2,.18,i*3.6,.23,"efe8d8",true);
          for (const edge of [-1,1])
            box(x+edge*2.5,face+side*.55,.4,1.2,0,22.2,"f0e9df",true);
        }
      }
      if (furong) {
        for (const sign of [-1, 1]) {
          for (let i = 1; i < (site.angle ? 6 : 7); i++) {
            box(x, z + sign * (d / 2 + 0.6), w - 2, 1.3, 3.6 * i, 0.25, "f4efe6", true);
            box(x, z + sign * (d / 2 + 1.2), w - 2, 0.1, 3.6 * i + 1, 0.11, "61656a", true);
          }
          for (let i = -6; i <= 6; i++)
            box(
              x + (i * (w - 3)) / 12,
              z + sign * (d / 2 + 1.18),
              0.14,
              0.16,
              3.6,
              site.angle ? 15.6 : 19.2,
              "d9d1bc",
              true,
            );
        }
        if (name === "芙蓉1") {
          const neighbour = sites.find((t) => t.id === 383134)!;
          const a = site.angle!;
          const gap = (neighbour.x - x) * Math.sin(-a) + (z - neighbour.z) * Math.cos(a);
          const length = gap - (d + neighbour.d) / 2 + 1;
          const mid = z - (d + length - 1) / 2;
          for (const u of [-22, 0, 22]) {
            box(x + u, mid, 5, length, 0, 3.5, "e9e2d2", true);
            for (const sign of [-1, 1]) {
              put(
                new T.BoxGeometry(3.2, 0.22, length)
                  .rotateZ(-sign * 0.42)
                  .translate(x + u + sign * 1.42, 4.05, mid),
                "b45031",
                true,
              );
              box(x + u + sign * 2.5, mid, 0.18, 5, 0.2, 2.8, "476472", true);
            }
          }
        } else if (name === "芙蓉3" || name === "芙蓉4") {
          const bend=furongReturn(site)!;
          turn=bend;
          wing(bend.x,bend.z,bend.w,bend.d,7,true);
          turn=undefined;
        }
      }
      continue;
    }
    if (/体育馆|游泳馆|仓库|车库|幼儿园|餐厅/.test(name)) {
      wing(x, z, w, d, /仓库|车库/.test(name) ? 1 : 3, false);
    } else if (name.startsWith("椭圆楼")) {
      put(
        new T.CylinderGeometry(1, 1, 23, 48).scale(w / 2, 1, d / 2).translate(x, 11.5, z),
        "d8c8ae",
        true,
      );
      for (let i = 0; i < 6; i++)
        put(
          new T.CylinderGeometry(1, 1, 2.5, 48)
            .scale(w / 2 + 0.15, 1, d / 2 + 0.15)
            .translate(x, 2.5 + i * 3.6, z),
          "476472",
          true,
        );
    } else if (w > 46 && d > 40) {
      const depth = 16,
        span = d - depth - 2;
      wing(x, z - d / 2 + depth / 2, w, depth, 6, false);
      for (const side of [-1, 1])
        wing(x + side * (w / 2 - 8), z + d / 2 - span / 2, 16, span, 5, true);
    } else wing(x, z, w, d, 5, false);
  }
  active = undefined;
  pad = undefined;
  function road(points: number[][], width = 11) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, e] = points[i],
        len = Math.hypot(c - a, e - b),
        angle = Math.atan2(c - a, e - b);
      const x = (a + c) / 2,
        z = (b + e) / 2;
      box(x, z, width + 4, len + 3, -0.08, 0.23, "d8d3c7", false, angle);
      box(x, z, width, len + 1, 0.15, 0.07, "737978", false, angle);
      for (let t = 5; t < len; t += 10)
        box(
          a + ((c - a) * t) / len,
          b + ((e - b) * t) / len,
          0.16,
          4,
          0.22,
          0.035,
          "fff9db",
          false,
          angle,
        );
    }
  }

  for (const { points, width } of roads) road(points, width);
  box(0,-480,15,25,-0.08,0.23,"d8d3c7");
  box(-142,-484,29,33,-0.08,0.23,"d8d3c7");
  for (const v of [-598.6,-541.4])
    box(-60,v,22,16,-0.08,0.23,"d8d3c7");
  box(-55,-535,6,136,-0.08,0.25,"d8d3c7");
  golfRange(model);
  for (const site of sites.filter((t) => t.kind === "hall")) {
    const { x, z, w, d } = site;
    const angle = site.angle ?? 0;
    for (const [offset, width, depth, h] of [
      [5, w + 5, 3, 0.19],
      [2.5, 3, 5, 0.2],
    ])
      box(
        x + Math.sin(angle) * (d / 2 + offset),
        z + Math.cos(angle) * (d / 2 + offset),
        width,
        depth,
        -0.08,
        h,
        "d9d1bc",
        false,
        angle,
      );
  }
  for (const [x, z, w, d, color] of [
    [-899, -471, 48, 53, "47897c"],
  ] as const)
    box(x, z, w, d, -0.08, 0.2, color);
  function trackBand(inner: number, outer: number, color: string) {
    for (const side of [-1, 1]) {
      box(-933 + (side * (inner + outer)) / 2, -349, outer - inner, 82, -0.08, 0.24, color);
      put(
        new T.RingGeometry(inner, outer, 96, 1, side < 0 ? 0 : Math.PI, Math.PI)
          .rotateX(-Math.PI / 2)
          .translate(-933, 0.16, -349 + side * 41),
        color,
      );
    }
  }
  for (let i = 0; i <= 8; i++) {
    const r = 49 - i * 1.18;
    trackBand(r - 0.15, r, "fff9db");
    if (i < 8) trackBand(r - 1.18, r - 0.15, "b95f47");
  }
  trackBand(0, 39.41, "6caa66");
  for (let i = 0; i < 10; i++)
    box(-933, -398.5 + 11 * i, 66, 11, 0.16, 0.05, i % 2 ? "70a860" : "689f59");
  function circle(x: number, z: number, r: number, y: number) {
    put(new T.RingGeometry(r - 0.14, r, 48).rotateX(-Math.PI / 2).translate(x, y, z), "fff9db");
  }
  circle(-933, -349, 9.15, 0.235);
  for (const sign of [-1, 1]) {
    const end = -349 + sign * 55;
    for (const side of [-1, 1]) {
      box(-933 + side * 20, end - sign * 8, 0.18, 16, 0.22, 0.04, "fff9db");
      box(-933 + side * 3.65, end, 0.17, 0.17, 0.21, 2.44, "f7f5ed");
    }
    box(-933, end - sign * 16, 40, 0.18, 0.22, 0.04, "fff9db");
    box(-933, end, 7.46, 0.17, 2.65, 0.17, "f7f5ed");
  }
  for (const x of [-909, -889]) {
    box(x, -471, 15, 28, 0.12, 0.04, "b56a54");
    circle(x, -471, 1.8, 0.19);
    for (const z of [-485, -471, -457]) box(x, z, 15, 0.12, 0.16, 0.02, "fff9db");
    for (const side of [-1, 1]) {
      box(x + 7.5 * side, -471, 0.12, 28, 0.16, 0.02, "fff9db");
      box(x, -471 + side * 15, 0.15, 0.15, 0.12, 3.3, "35574d");
      box(x, -471 + side * 14, 1.8, 0.14, 2.9, 1.05, "f7f5ed");
      put(
        new T.TorusGeometry(0.23, 0.025, 6, 24)
          .rotateX(Math.PI / 2)
          .translate(x, 3.05, -471 + side * 13.67),
        "d85b25",
      );
    }
  }
  for (const z of [-404, -349, -294]) box(-933, z, 67, 0.25, 0.22, 0.04, "fff9db");
  for (const x of [-966, -900]) box(x, -349, 0.25, 110, 0.22, 0.04, "fff9db");
  pad = elevation(102, -581);
  put(pondGeometry().translate(0, 0.055, 0), "51baba");
  pad = undefined;
  for (const [x, z, w, d] of [
    [-24, -922, 52, 176],
    [10, -1110, 36, 118],

    [-392, -932, 30, 49],
  ]) {
    put(new T.CylinderGeometry(1, 1, 0.13, 48).scale(w, 1, d).translate(x, -0.01, z), "51baba");
  }
  for (const [key, { material, parts }] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.name = key;
    mesh.castShadow = key.startsWith("Building");
    mesh.receiveShadow = true;
    model.add(mesh);
    for (const p of parts) p.dispose();
  }
  model.updateMatrixWorld(true);
}

// Keep visual foliage out of the traversable surface mesh.
export function plantCampus(scene: T.Scene) {
  let seed = 377508;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees: number[][] = [];
  function tree(x: number, z: number) {
    if (x > -355 && z > -435 && x < 780 && z < 435) return;
    if (x > 350 && x < 438 && z > -546 && z < -463) return;
    if (
      sites.some(
        (t) =>
          Math.abs(t.x - x) < t.w / 2 + 3 && Math.abs(t.z - z) < t.d / 2 + 3 && t.name !== "八闽园",
      )
    )
      return;
    if (
      (x + 24) ** 2 / 52 ** 2 + (z + 922) ** 2 / 176 ** 2 < 1.2 ||
      (x - 10) ** 2 / 36 ** 2 + (z + 1110) ** 2 / 118 ** 2 < 1.2 ||
      inPond(x, z) ||
      (x + 392) ** 2 / 30 ** 2 + (z + 932) ** 2 / 49 ** 2 < 1.2
    )
      return;
    for (const { points, width } of roads)
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [c, e] = points[i],
          u = c - a,
          v = e - b;
        const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
        if (Math.hypot(x - a - u * t, z - b - v * t) < width / 2 + 2.4) return;
      }
    const wooded = x < -814 && x > -1140 && z > -74 && z < 445;
    if (wooded && trails.some((path) => path.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 18)))
      return;
    const height = (wooded ? 7 : 5) + random() * 6;
    const sportsWalk =
      (z > -504 && z < -462 && (Math.abs(x) < 10 || Math.abs(x + 142) < 17)) ||
      (x > -61 && x < -49 && z > -607 && z < -463) ||
      (x > -74 && x < -46 && (Math.abs(z + 598.6) < 10 || Math.abs(z + 541.4) < 10));
    if (!sportsWalk && !nearCollegeRoad(x, z)) trees.push([x, z, height]);
  }
  for (const { points, width } of roads)
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, e] = points[i],
        u = c - a,
        v = e - b,
        L = Math.hypot(u, v);
      for (let j = 6; j < L; j += 12)
        for (const side of [-1, 1]) {
          const offset = side * (width / 2 + 4);
          tree(a + (j * u - offset * v) / L, b + (j * v + offset * u) / L);
        }
    }
  for (let i = 0; i < 3600; i++) {
    const x = random() * 1990 - 1210,
      z = random() * 1720 - 1250;
    if (z < -790 || x < -810 || random() < 0.18) tree(x, z);
  }
  for (let j = 0; j < 24; j++)
    for (let i = 0; i < 31; i++) {
      const x = 71 + i * 6 + 2 * Math.sin(j * 13 + i),
        z = -653 + j * 5.8 + 2 * Math.cos(i * 19 + j);
      if (x < 175 || z > -590) tree(x, z);
    }
  for (let x = -1130; x < -815; x += 8)
    for (let z = -65; z < 435; z += 8) {
      if (elevation(x, z) > 32 && random() < 0.82) tree(x + random() * 7, z + random() * 7);
    }
  for (let i = 0; i < 350; i++) {
    tree(185 + random() * 254, -704 + random() * 226);
    tree(-236 + random() * 190, -651 + random() * 165);
  }
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.13, 0.28, 1, 6),
    new T.MeshStandardMaterial({ color: 0x76533a }),
    trees.length,
  );
  const crowns = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ roughness: 1 }),
    trees.length * 3,
  );
  const obj = new T.Object3D();
  trees.forEach(([x, z, h], i) => {
    const ground = elevation(x, z);
    obj.position.set(x, ground + h * 0.32 - 0.1, z);
    obj.scale.set(1, h * 0.65, 1);
    obj.rotation.set(0, 0, 0);
    obj.updateMatrix();
    trunks.setMatrixAt(i, obj.matrix);
    for (let j = 0; j < 3; j++) {
      obj.position.set(
        x + Math.sin(j * 2.1) * h * 0.17,
        ground + h * (0.65 + 0.08 * j),
        z + Math.cos(j * 2.1) * h * 0.17,
      );
      obj.rotation.y = random() * 6;
      obj.scale.set(h * 0.23, h * 0.27, h * 0.23);
      obj.updateMatrix();
      crowns.setMatrixAt(i * 3 + j, obj.matrix);
      crowns.setColorAt(
        i * 3 + j,
        new T.Color().setHSL(0.22 + random() * 0.13, 0.35 + random() * 0.2, 0.16 + random() * 0.14),
      );
    }
  });
  scene.add(trunks, crowns);
}
