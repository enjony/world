// Keep surveyed corners, passage openings and yards. Roofs and facing
// materials outside the ten Blender sites are typological estimates.
import * as T from "three";
import { Model, Finish as F, type Kit } from "./kit";
import { bounds, type Lot, type Board } from "./sepang-plan";
import { along, distance, inverse, local, pose, type Point, type XYZ } from "./survey";
import { support } from "./landform";

const tile = [0x924b38, 0xa45b48, 0xa2624d, 0x8b4f3b, 0x777373, 0xad7352];
const stucco = [0xe2d9c5, 0xd8bfa6, 0xc7c2b5, 0xe0d7cc, 0xe5e2d9, 0xe1c8a6];
const facade = [0xcad0d0, 0xe5e1d5, 0xc0b9a9, 0xd6c3b5, 0xb2b9bd];
const dark = 0x394854;

function polygon(row: number[], hole: boolean) {
  const q: T.Vector2[] = [];
  for (let j = 0; j < row.length; j += 2) q.push(new T.Vector2(row[j]!, row[j + 1]!));
  if (T.ShapeUtils.isClockWise(q) !== hole) q.reverse();
  return q;
}
function edge(a: T.Vector2, b: T.Vector2) {
  const len = a.distanceTo(b);
  const face = along({ x: a.x, z: a.y }, { x: b.x, z: b.y });
  return { face, len };
}
function wall(a: T.Vector2, b: T.Vector2, ground: number, high: number): XYZ[] {
  return [
    [a.x, ground, a.y],
    [a.x, high, a.y],
    [b.x, high, b.y],
    [b.x, ground, b.y],
  ];
}
function panel(
  m: Model,
  w: number,
  h: number,
  y: number,
  depth: number,
  colour: number,
  finish = F.Plaster,
  x = 0,
) {
  m.quad(
    [x - w / 2, y, depth],
    [x + w / 2, y, depth],
    [x + w / 2, y + h, depth],
    [x - w / 2, y + h, depth],
    colour,
    finish,
  );
}

function houseRoof(
  m: Model,
  outer: T.Vector2[],
  span: T.Vector2[],
  ceiling: number,
  paint: number,
) {
  const { face, len } = edge(span[0]!, span[1]!);
  const depths = outer.map((p) => inverse(face, { x: p.x, z: p.y }).z);
  const width = Math.max(...depths);
  if (width < 3 || width > len + 0.45 || Math.abs(T.ShapeUtils.area(outer)) < len * width * 0.893)
    return false;
  const middle = local(face, 0, width * 0.5);
  m.frame({ ...middle, yaw: face.yaw });
  const w = len * 0.5 + 0.193,
    d = width * 0.5 + 0.37,
    h = ceiling + Math.min(2.11, d * 0.426),
    e = Math.max(0.38, w - d * 0.798);
  const a: XYZ = [-w, ceiling, -d],
    b: XYZ = [w, ceiling, -d],
    c: XYZ = [w, ceiling, d],
    f: XYZ = [-w, ceiling, d];
  const left: XYZ = [-e, h, 0],
    right: XYZ = [e, h, 0];
  m.quad(a, left, right, b, paint, F.Tile);
  m.quad(f, c, right, left, paint, F.Tile);
  m.face(left, a, f, paint, F.Tile);
  m.face(right, c, b, paint, F.Tile);
  m.box(0, h, 0, 2 * e + 0.18, 0.142, 0.233, paint, F.Tile);
  return true;
}
export function mass(m: Model, [id, kind, h, rings]: Lot) {
  const { x, z } = bounds(rings[0]!);
  const seed = Array.from(id).reduce((n, v) => (n * 31 + v.charCodeAt(0)) % 8719, 0);
  const home = kind === "home" || kind === "terrace";
  const tall = h > 12;
  const metal = kind === "shed" || kind === "roof";
  const color = home ? stucco[seed % 6]! : facade[seed % 5]!;
  const roof = home ? tile[seed % 6]! : metal ? 0x8794a3 : kind === "school" ? 0x73685f : 0x989c9b;
  const rows = rings.map((row, i) => polygon(row, i > 0));
  const outer = rows[0]!;
  const high = support(x, z) + h;
  const bottom =
    kind === "roof" ? high - 0.27 : Math.min(...outer.map((v) => support(v.x, v.y))) - 0.572;
  let longest = 0,
    span: T.Vector2[] = [];
  m.frame();
  for (const ring of rows) {
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j]!,
        b = ring[(j + 1) % ring.length]!;
      const length = a.distanceTo(b);
      if (length < 0.05) continue;
      if (length > longest) {
        longest = length;
        span = [a, b];
      }
      const [q1, q2, q3, q4] = wall(a, b, bottom, high);
      m.quad(q1!, q2!, q3!, q4!, color);
      if (length < 3.1 || kind === "roof") continue;
      const { face } = edge(a, b);
      m.frame(face);
      if (kind === "diner") {
        // The stepped return and vermilion fascia beside KIPMall are
        // one storey. Follow the restaurant outline around each corner.
        panel(m, length - 0.21, 2.83, high - h + 0.34, -0.091, 0x30475a, F.Glass);
        m.box(0, high - 0.46, -0.245, length + 0.08, 0.632, 0.619, 0xb52a33, F.Steel);
        m.box(0, high - 0.81, -0.31, length + 0.08, 0.092, 0.715, 0xe6d1b9, F.Steel);
      } else if (tall || kind === "shop" || kind === "school") {
        const floors = Math.min(22, Math.max(2, Math.round(h / 3.23)));
        for (let k = 0; k < floors; k++) {
          panel(
            m,
            length - 0.451,
            (h / floors) * 0.509,
            high - h + ((k + 0.29) * h) / floors,
            -0.058,
            k === 0 ? dark : kind === "parking" ? 0x525960 : 0x4d6873,
            F.Glass,
          );
        }
        panel(m, length, 0.247, high - 0.25, -0.129, 0xe4dfd1);
        if (kind === "shop") {
          m.box(0, high - h + 2.941, -0.64, length, 0.195, 1.41, 0xb2ada5, F.Steel);
          panel(
            m,
            length - 0.017,
            0.483,
            high - h + 2.574,
            -1.378,
            [0x74746f, 0x6c5550, 0x547173][seed % 3]!,
          );
        }
      } else if (length > 5) {
        panel(m, length - 0.882, 1.218, high - 2.118, -0.057, 0x49616a, F.Glass);
      }
      m.frame();
    }
  }
  const pitched =
    home && rings.length === 1 && longest > 4 && houseRoof(m, outer, span, high, roof);
  m.frame();
  if (!pitched) {
    const faces = T.ShapeUtils.triangulateShape(outer, rows.slice(1));
    const nodes = rows.flat();
    const point = (id: number): XYZ => [nodes[id]!.x, high, nodes[id]!.y];
    for (const f of faces)
      m.face(point(f[0]!), point(f[2]!), point(f[1]!), roof, home ? F.Tile : F.Slate);
    if (tall) {
      for (const ring of rows)
        for (let i = 0; i < ring.length; i++) {
          const { face, len } = edge(ring[i]!, ring[(i + 1) % ring.length]!);
          if (len < 0.25) continue;
          m.frame(face);
          m.box(0, high + 0.227, 0, len + 0.16, 0.548, 0.232, 0xd6d5ca);
        }
      m.frame();
      if (rings.length === 1 && outer.length <= 5) {
        m.box(x, high + 0.843, z, 6.726, 1.772, 4.839, 0xc5c3bb);
        m.box(x, high + 1.765, z, 7.027, 0.212, 5.123, 0xe1dfd6);
      }
    }
  }
  if (kind === "roof") {
    for (const v of outer) {
      const y = support(v.x, v.y);
      m.box(v.x, (high + y) / 2, v.y, 0.232, high - y + 0.218, 0.234, 0x525b61, F.Steel);
    }
  }
}

export function frontage(m: Model, lot: Lot) {
  const [id, kind, h, rings] = lot;
  if (kind === "roof") return;
  const { x, z } = bounds(rings[0]!);
  const ring = polygon(rings[0]!, false);
  const floors = Math.max(1, Math.round(h / 3.23));
  const home = kind === "home" || kind === "terrace";
  const metallic = kind === "shed";
  const base = support(x, z);
  for (let i = 0; i < ring.length; i++) {
    const { face, len } = edge(ring[i]!, ring[(i + 1) % ring.length]!);
    if (len < 3.16) continue;
    m.frame(face);
    const repeat = Math.max(1, Math.round(len / (home ? 5.94 : 6.37)));
    const pitch = len / repeat;
    const left = -len * 0.5;
    const depth = kind === "shop" ? 1.039 : 0.24;
    for (let j = 0; j < repeat; j++) {
      const q = left + (j + 0.5) * pitch,
        style = (i * 13 + j * 87 + id.charCodeAt(id.length - 1)) % 7;
      const floor = support(local(face, q, 0).x, local(face, q, 0).z);
      const h0 = base + h - floor;
      if (h0 < 1.51) continue;
      const shade = home ? stucco[style % 6]! : 0xe3ded6;
      m.box(q - pitch * 0.5, floor + h0 * 0.5, -depth * 0.5, 0.322, h0 + 0.087, depth, shade);
      if (kind === "diner") {
        m.box(q, floor + 1.701, -0.166, 0.11, 3.201, 0.191, 0xc8caca, F.Steel);
        m.box(q, floor + 3.45, -0.363, pitch, 0.139, 0.961, 0x723236, F.Steel);
      } else if (metallic) {
        m.box(
          q,
          floor + 1.56,
          -0.087,
          pitch - 0.345,
          3.206,
          0.221,
          style % 3 === 1 ? 0x5d7071 : 0x929d9a,
          F.Steel,
        );
        for (let k = 0; k < 6; k++)
          m.box(
            q,
            floor + 0.473 * k + 0.349,
            -0.217,
            pitch - 0.35,
            0.075,
            0.079,
            0x535f6a,
            F.Steel,
          );
      } else if (home || kind === "block" || kind === "pavilion") {
        m.box(
          q - 0.2 * pitch,
          floor + 1.061,
          -0.091,
          pitch * 0.253,
          2.129,
          0.192,
          style % 3 ? 0x5a4136 : dark,
          F.Wood,
        );
        m.box(
          q + 0.166 * pitch,
          floor + 1.374,
          -0.114,
          pitch * 0.295,
          1.117,
          0.197,
          0x436372,
          F.Glass,
        );
        m.box(q + 0.159 * pitch, floor + 1.383, -0.238, 0.067, 1.178, 0.091, 0x8f8678, F.Steel);
        if (h0 > 3.56) {
          m.box(q, base + h - 1.585, -0.104, 0.28, 1.384, 0.196, shade);
          m.box(q, base + h - 2.289, -0.265, pitch - 0.272, 0.154, 0.703, 0xc6bbaa);
        }
        if (style !== 2)
          m.box(
            q,
            floor + 2.35,
            -0.614,
            pitch - 0.13,
            0.14,
            1.473,
            tile[style % 6]!,
            F.Tile,
            0,
            -0.161,
          );
      } else {
        const levels = Math.min(22, floors);
        for (let k = 0; k < levels; k++) {
          const y = base + ((k + 0.497) * h) / levels;
          m.box(q, y, -0.109, 0.131, (h / levels) * 0.671, 0.233, dark, F.Steel);
          m.box(q, base + (k * h) / levels + 0.432, -0.245, pitch - 0.041, 0.196, 0.614, 0xbdbaaf);
        }
        if (kind === "shop") {
          m.box(q, floor + 1.178, -0.273, 1.74, 2.393, 0.136, 0x2a4450, F.Glass);
          m.box(q, floor + 1.178, -0.383, 0.092, 2.396, 0.091, 0xbdbbb6, F.Steel);
          m.box(
            q,
            base + 2.827,
            -1.389,
            pitch - 0.106,
            0.571,
            0.148,
            [0x956345, 0x297065, 0x8e4240, 0x566684][style % 4]!,
          );
        }
      }
    }
  }
}

export function signboards(signs: Board[], light: T.ShaderMaterial) {
  const group = new T.Group();
  const paints: Record<string, string> = { teal: "#057168", blue: "#2f5688", azure: "#127ca9" };
  for (const [, code, label, tone, x, z, ax, az] of signs) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 112;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = paints[tone] ?? "#145464";
    ctx.fillRect(0, 0, 768, 112);
    ctx.fillStyle = "#fffbef";
    ctx.font = "bold 64px Arial";
    ctx.textAlign = "center";
    ctx.fillText(label, 384, 80, 705);
    const tex = new T.CanvasTexture(canvas);
    const board = new T.Mesh(
      new T.PlaneGeometry(6.249, 0.912),
      new T.ShaderMaterial({
        uniforms: {
          uSign: { value: tex },
          uWhite: light.uniforms.uWhite!,
          uNight: light.uniforms.uNight!,
        },
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 v;uniform sampler2D uSign;uniform float uWhite,uNight;void main(){vec3 s=texture2D(uSign,v).rgb;gl_FragColor=vec4(mix(s*(.926-.216*uNight),vec3(.712),uWhite),1.);}",
      }),
    );
    board.rotation.y = Math.atan2(ax - x, az - z);
    const p = local(pose(x, z, board.rotation.y), 0, 1.587);
    board.position.set(p.x, support(x, z) + 2.846, p.z);
    board.name = code;
    group.add(board);
  }
  return group;
}

export function neighbourhoods(lots: Lot[], parts: Kit, material: T.Material) {
  const groups = new Map<number, Lot[]>();
  for (const lot of lots) {
    const { x, z } = bounds(lot[3][0]!);
    const key = Math.floor(x / 194) + 64 * Math.floor(z / 194);
    const cell = groups.get(key);
    if (cell) cell.push(lot);
    else groups.set(key, [lot]);
  }
  const root = new T.Group();
  const blocks = Array.from(groups, ([index, buildings]) => {
    const i = ((((index + 32) % 64) + 64) % 64) - 32;
    const center = { x: (i + 0.5) * 194, z: ((index - i) / 64 + 0.5) * 194 };
    return { center, buildings, near: undefined as T.Group | undefined };
  });
  const simple = new Model();
  for (const lot of lots) mass(simple, lot);
  root.add(simple.build(parts, material).root);
  let last: Point | undefined;
  function update(at: Point, detail: boolean) {
    if (detail && last && distance(last, at) < 28) return;
    if (!detail && !last) return;
    last = detail ? { x: at.x, z: at.z } : undefined;
    for (const cell of blocks) {
      const d = distance(at, cell.center);
      if (detail && d < 247 && !cell.near) {
        const facades = new Model();
        for (const b of cell.buildings) frontage(facades, b);
        cell.near = facades.build(parts, material).root;
        root.add(cell.near);
      }
      if (cell.near) {
        cell.near.visible = detail && d < 302;
        if (d > 526) {
          cell.near.removeFromParent();
          cell.near.traverse((v) => {
            if (v instanceof T.InstancedMesh) {
              v.dispose();
              v.geometry.dispose();
            }
          });
          cell.near = undefined;
        }
      }
    }
  }
  return { root, update };
}
