import { walks } from "./walk-surfaces";
import { branch, referenceBranch } from "./zengcuoan-plan";
import { terrainHeight } from "./relief";
import * as T from "three";
import { Campus, cube, disk, ridge, roof } from "./campus";
import { noise } from "./noise";

const cream = "#f4f2e6",
  stone = "#aaa79d",
  steel = "#aab2b2",
  iron = "#353a3d",
  blue = "#324957",
  oak = "#c69b68",
  birch = "#e2bd8c",
  gold = "#c39d52",
  red = "#b32e24",
  dark = "#241d1a";
const sides = [-1, 1];
const light = cube.clone(),
  glass = new T.PlaneGeometry(),
  lamp = disk.clone();
const shadow = new T.PlaneGeometry().rotateX(-Math.PI / 2);

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const board = document.createElement("canvas");
  board.width = width;
  board.height = height;
  draw(board.getContext("2d")!);
  const map = new T.CanvasTexture(board);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The ceiling shields the rooms from direct sun. Give the indoor material a
// diffuse contribution from the continuous rows of ceiling lights as well.
function interiorFinish() {
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    shader.vertexShader =
      "varying vec3 furniture;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      furniture=(instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`,
      );
    shader.fragmentShader =
      "varying vec3 furniture; uniform sampler2D grain;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec2 st=furniture.xy+furniture.z*vec2(.4,.88);
      float tint=texture2D(grain,st*vec2(.017,.41)).r;
      vec3 wn=inverseTransformDirection(normal,viewMatrix);
      vec3 view=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float bounce=.38+.16*smoothstep(.1,1.7,furniture.y)+.12*wn.y-.082*wn.x;
      float stipple=texture2D(grain,st*vec2(.289,.371)).r;
      float wood=smoothstep(.02,.28,diffuseColor.r-diffuseColor.b);
      float ambient=mix(.72,1.,smoothstep(.07,.34,furniture.y));
      float variation=1.+(tint-.5)*(.02+.18*wood)+.062*(stipple-.5);
      // Broad ceiling panels reflect at grazing angles on steel and lacquer.
      vec3 bounceDir=reflect(-view,wn);
      float spec=pow(max(0.,dot(bounceDir,normalize(vec3(-.4,.8,.2)))),12.);
      float gloss=1.-smoothstep(.01,.2,diffuseColor.r-diffuseColor.b);
      outgoingLight=(outgoingLight + diffuseColor.rgb*bounce)*ambient*variation;
      outgoingLight+=gloss*(.062*spec+.017*pow(1.-max(0.,dot(wn,view)),3.));
      #include <opaque_fragment>`,
      );
  };
  return mat;
}

// Batch the fittings separately, so the main campus views don't pay for
// thousands of chairs, books, shelf pins and ceiling battens out of sight.
class Room extends Campus {
  private finishes = new Map<T.BufferGeometry, T.Material>([
    [light, new T.MeshBasicMaterial()],
    [
      shadow,
      new T.MeshBasicMaterial({
        map: paint(64, 64, (ctx) => {
          const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
          falloff.addColorStop(0, "#20120790");
          falloff.addColorStop(0.54, "#26170955");
          falloff.addColorStop(1, "#24130500");
          ctx.fillStyle = falloff;
          ctx.fillRect(0, 0, 64, 64);
        }),
        transparent: true,
        depthWrite: false,
      }),
    ],
    [lamp, new T.MeshBasicMaterial()],
    [
      glass,
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    ],
  ]);
  constructor(
    private outside: Campus,
    readonly x: number,
    readonly z: number,
  ) {
    super(new T.Scene(), outside.game, outside.high);
    outside.place(x, z);
    outside.base = terrainHeight(x, z);
    this.base = 0;
    this.frame();
  }
  frame(x = 0, z = 0, yaw = 0) {
    this.place(this.x + x, this.z + z, yaw);
  }
  printed(map: T.Texture | (() => T.Texture), shape: T.BufferGeometry = new T.PlaneGeometry()) {
    const material = new T.MeshBasicMaterial({
      map: typeof map === "function" ? new T.Texture() : map,
      alphaTest: 0.4,
    });
    // Only defer self-contained artwork. Callbacks using the room's
    // random sequence must still run in layout order.
    if (typeof map === "function")
      material.onBeforeRender = () => {
        material.map = map();
        material.onBeforeRender = T.Material.prototype.onBeforeRender;
      };
    this.finishes.set(shape, material);
    return shape;
  }
  floor(
    x: number,
    z: number,
    w: number,
    d: number,
    tileW: number,
    tileD: number,
    palette: string[],
    y = 0.072,
    circular = false,
  ) {
    const map = paint(512, 512, (ctx) => {
      ctx.fillStyle = palette[0]!;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++)
        for (let j = -1; j < 8; j++) {
          const u = i * 64,
            v = j * 64 + (tileW === tileD ? 0 : (i % 2) * 32);
          ctx.fillStyle = palette[1 + Math.floor((palette.length - 1) * this.rnd())]!;
          ctx.fillRect(u + 1, v + 1, 63, 63);
          for (let k = 0; k < 30; k++) {
            ctx.fillStyle = k % 2 ? "#2c241307" : "#fff6f410";
            ctx.fillRect(u + this.rnd() * 62, v, 1.5, 64);
          }
        }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(w / (8 * tileW), d / (8 * tileD));
    const mesh = new T.Mesh(
      circular ? new T.CircleGeometry(w / 2, 48) : new T.PlaneGeometry(w, d),
      new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x999999 }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.position.set(this.x + x, y, this.z + z);
    this.scene.add(mesh);
  }
  finish() {
    const lod = new T.LOD(),
      details = new T.Group(),
      matte = interiorFinish();
    for (const [geo, items] of this.bins) {
      const mesh = new T.InstancedMesh(geo, this.finishes.get(geo) ?? matte, items.length);
      items.forEach(({ matrix, color }, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      });
      mesh.receiveShadow = mesh.castShadow = mesh.material === matte;
      details.add(mesh);
    }
    details.add(...this.scene.children);
    lod.position.set(this.x, terrainHeight(this.x, this.z), this.z);
    details.position.set(-this.x, 0, -this.z);
    lod.addLevel(details, 0);
    lod.addLevel(new T.Group(), 70, 0.1);
    this.outside.scene.add(lod);
    this.outside.place();
    this.outside.base = undefined;
  }
}

// A continuous table and chair group has a single low collision envelope.
function table(c: Room, x: number, z: number, style: "oak" | "red" | "study", index: number) {
  const first = style === "oak",
    study = style === "study",
    w = first ? 2.5 : 1.65;
  c.solid(x, z, w, 1.78, 0.94);
  c.add(shadow, x, 0.083, z, w * 1.48, 1, 2.85, "white");
  c.box(x, 0.848, z, w, 0.048, 0.78, study ? birch : first ? "#e6ede8" : "#fff1d8");
  if (first) c.box(x, 0.874, z, 0.013, 0.004, 0.78, steel);
  if (style === "red") c.box(x, 0.928, z, 0.22, 0.108, 0.03, "#f1ca5e");
  for (const s of sides)
    for (const n of sides) {
      c.box(x + s * (w / 2 - 0.1), 0.45, z + n * 0.32, 0.046, 0.75, 0.046, steel);
      const px = x + s * w * (first ? 0.243 : 0.255),
        pz = z + n * 0.65;
      const tint = first
        ? "#df762d"
        : study
          ? ["#fcfaf4", "#3e60aa", "#a5192c", "#183d73"][(index + (n + 1) + (s + 1) / 2) % 4]!
          : "#c22917";
      c.box(px, 0.52, pz, 0.432, 0.065, 0.44, tint);
      if (first) {
        c.box(px, 0.47, pz, 0.439, 0.055, 0.448, oak);
        for (let k = -2; k <= 2; k++) {
          c.box(
            px + k * 0.093,
            0.889,
            pz + n * (0.214 - 0.013 * k * k),
            0.099,
            0.095,
            0.042,
            oak,
            n * k * 0.246,
          );
        }
      } else {
        c.box(px, 0.724, pz + 0.205 * n, 0.442, 0.394, 0.053, tint, 0, 0, n * 0.136);
        if (study) c.box(px, 0.86, pz + 0.205 * n, 0.11, 0.035, 0.069, "#67675d");
      }
      for (const a of sides)
        for (const b of sides) {
          const rear = b === n && first;
          c.box(
            px + a * 0.18,
            rear ? 0.462 : 0.284,
            pz + b * 0.176,
            0.026,
            rear ? 0.77 : 0.425,
            0.026,
            first ? oak : steel,
            0,
            -a * 0.045,
          );
        }
    }
}
function diningShell(c: Campus, r: Room, w: number, d: number, h: number) {
  const f = d / 2;
  c.box(0, -0.112, 0, w, 0.35, d, stone);
  c.box(0, h + 0.22, 0, w + 0.32, 0.44, d + 0.32, cream);
  c.box(0, h * 1.65, 0, w - 0.12, h * 1.3, d - 0.12, cream);
  c.box(0, h * 2.3 + 0.24, 0, w + 0.96, 0.48, d + 0.96, "#e8e8de");
  c.box(0, h * 2.3 + 0.54, 0, w + 0.72, 0.14, d + 0.72, stone);
  for (const s of sides) {
    r.frame((w / 2) * s, 0, (s * Math.PI) / 2);
    r.solid(0, 0, d, 0.3, h * 2.3);
    c.place(r.ox, r.oz, r.axis);
    for (const [y, b] of [
      [0.48, 0.96],
      [h - 0.34, 0.68],
    ] as const)
      c.box(0, y, 0, d, b, 0.3, cream);
    c.box(0, 0.97, 0, d, 0.08, 0.48, stone);
    c.place(r.x, r.z);
    r.add(glass, 0, h / 2 + 0.12, 0, d, h - 1.55, 1, "#c8fbff");
    for (let j = -4; j <= 4; j++) {
      const z = (j * d) / 8;
      c.box(s * w * 0.5, h * 0.5, z, 0.36, h, 0.28, cream);
      if (j < 4) {
        c.box(s * w * 0.5, h * 0.5, z + d / 16, 0.09, h - 0.96, 0.066, steel);
        c.box(s * w * 0.5, h * 1.64, z + d / 16, 0.16, 2.4, d / 8 - 0.55, blue);
        c.box(s * (w * 0.5 + 0.115), h * 1.64, z + d / 16, 0.099, 2.4, 0.11, cream);
      }
    }
    c.box(s * w * 0.5, h * 0.5, -f, 0.37, h, 0.64, cream);
    for (let i = 0; i < 5; i++)
      c.box((s * (i + 0.5) * w) / 10, h * 1.7, -f, 0.073 + w / 13, 2.25, 0.17, blue);
  }
  r.frame();
  r.solid(0, -f, w, 0.31, h * 2.3);
  c.box(0, h * 0.5, -f, w, h, 0.31, cream);
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) {
      const x = (i * (w - 3)) / 7,
        z = (j * (d - 3)) / 5;
      r.box(x, h - 0.035, z, 2.12, 0.07, 0.38, steel);
      r.add(light, x, h - 0.079, z, 2, 0.03, 0.31, j % 2 ? "#fff1db" : "#f4feff");
      if (Math.abs(i) === 2 && j % 2 === 1 && !(w === 36 && j < 0 && i > 0)) {
        r.box(x, h * 0.5, z, 0.58, h, 0.58, cream);
        r.solid(x, z, 0.58, 0.58, h);
      }
    }
  for (let i = -15; i <= 15; i++) r.box((i * w) / 31, h - 0.006, 0, 0.011, 0.012, d, "#bcb8af");
  for (let i = -11; i <= 11; i++) r.box(0, h - 0.0065, (i * d) / 23, w, 0.013, 0.011, "#bcb8af");
  r.floor(0, 0, w, d, 0.165, 0.54, ["#6e5543", "#c49672", "#bd8e68", "#b08260", "#c49c7b"]);
}

function pavilion(c: Campus, x: number, z: number) {
  const y = 10.68;
  c.box(x, y + 0.31, z, 5.6, 0.62, 5.6, cream);
  for (const a of sides)
    for (const b of sides) c.box(x + 2.1 * a, y + 1.87, z + 2.1 * b, 0.42, 2.6, 0.42, cream);
  for (const s of sides) {
    c.box(x, y + 1.44, z + s * 2.1, 4.32, 0.24, 0.28, cream);
    c.box(x + s * 2.1, y + 1.44, z, 0.28, 0.24, 4.32, cream);
  }
  c.box(x, y + 3.05, z, 6.38, 0.31, 6.38, cream);
  c.add(roof, x, y + 3.98, z, 3.3, 1.62, 3.3, "#a04b3b");
  c.add(roof, x, y + 4.92, z, 1.08, 0.41, 1.08, "#b65947");
  c.add(disk, x, y + 5.22, z, 0.15, 0.28, 0.15, stone);
}

function firstFront(c: Campus, r: Room) {
  // The central wall bows into the forecourt between the twin entries.
  for (let i = -4; i <= 4; i++) {
    const x = i * 2.72,
      z = 12 + 2.4 * (x / 12.24) ** 2,
      yaw = -Math.atan((x * 4.8) / 12.24 ** 2);
    c.place(r.x + x, r.z + z, yaw);
    const width = 2.72 / Math.cos(yaw) + 0.084;
    c.box(0, 5.36, 0, width, 10.72, 0.45, cream);
    c.box(0, 0.73, 0.18, width, 1.43, 0.21, stone);
    c.box(0, 5.01, 0.27, width, 0.22, 0.62, stone);
    c.box(0, 10.56, 0.24, width, 0.29, 0.56, cream);
    c.box(0, 8.79, 0.241, width - 0.27, 0.89, 0.095, blue);
    c.box(0, 8.79, 0.32, 0.063, 0.92, 0.07, iron);
    if (Math.abs(i) < 4) {
      for (const y of [2.54, 6.93]) {
        c.box(0, y, 0.235, 1.48, y < 3 ? 3.44 : 1.9, 0.162, blue);
        c.box(0, y, 0.336, 0.07, y < 3 ? 3.44 : 1.9, 0.066, steel);
      }
      c.sign("一期餐厅欢迎您"[i + 3]!, 0, 3.97, 0.354, 1.5, 1.29, "#a7272c", "#fff4df");
      c.box(0, 5.64, 0.31, width, 1, 0.15, "#aa382f");
      c.sign(
        ["厦大", "欢迎", "您来", "海韵", "公寓", "一期", "餐厅"][i + 3]!,
        0,
        5.65,
        0.401,
        2.39,
        0.78,
        "transparent",
        "#ffdcb6",
      );
    }
    c.solid(0, 0, width, 0.47, 10.7);
    // Match the curve across the upper floor and soffit.
    c.box(0, 7.62, -1.95, width + 0.3, 5.08, 4, cream);
  }
  c.place(r.x, r.z);
  for (const s of sides) {
    const x = s * 17.25;
    pavilion(c, s * 19, 8.1);
    c.box(x, 7.34, 13.52, 9.5, 6.7, 2.96, cream);
    c.box(x, 4.57, 15, 9.63, 0.22, 0.72, stone);
    for (const a of sides) {
      c.box(x + a * 3.22, 2, 13.49, 3.06, 4, 3.02, cream);
      c.solid(x + a * 3.22, 13.5, 3.06, 3.01, 10.6);
      c.box(x + a * 3.22, 0.64, 15, 3.06, 1.28, 0.15, stone);
      c.box(x + a * 1.61, 1.6, 14.9, 0.11, 3.2, 0.13, iron);
    }
    c.box(x, 3.62, 14.27, 3.39, 1.07, 1.32, blue);
    c.box(x, 3.2, 15.69, 4.65, 0.21, 2.33, "#586d64");
    c.add(disk, x, 4.87, 15.07, 1.69, 0.12, 1.69, "#394e4b", 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++)
      c.box(x, 4.87, 15.16, 3.39, 0.075, 0.07, steel, 0, (i * Math.PI) / 5);
    for (let i = -1; i <= 1; i++) {
      c.box(x + i * 2.72, 8.49, 15.05, 2.25, 1.06, 0.13, blue);
      c.box(x + i * 2.72, 8.49, 15.14, 0.063, 1.06, 0.072, iron);
    }
    c.tree(22.4 * s, 15.91, false, 0.63);
  }
  pavilion(c, 0, -4);
  c.box(0, 11.7, -5, 25, 2.27, 5.56, cream);
  c.add(roof, 0, 13.26, -5, 13, 0.94, 3.42, "#a55341");
  c.box(0, 0.008, 17.73, 43, 0.078, 8.61, "#948e83");
  c.box(0, 0.022, 12.815, 43, 0.074, 1.24, "#948e83");
  for (const s of sides) {
    c.box(s * 12.88, 0.981, 15.73, 1.39, 1.88, 0.37, cream);
    c.sign("公寓一期餐厅", s * 12.88, 1.43, 15.946, 1.32, 0.201, "transparent", "#ad4934");
    c.solid(s * 12.88, 15.73, 1.39, 0.37, 1.92);
    c.box(s * 17.25, 0.097, 15.94, 5.24, 0.16, 1.88, stone);
  }
  for (let i = -5; i <= 5; i++) c.box(i * 2.3, 0.056, 17.73, 0.045, 0.014, 8.6, "#ffdd6a");
  for (let i = 0; i < 3; i++) c.box(0, 0.056, 15.23 + i * 2.66, 23, 0.014, 0.041, "#ffdd6a");
}

function refreshments(r: Room) {
  const bottles = r.printed(
    paint(240, 600, (ctx) => {
      ctx.fillStyle = "#2c3646";
      ctx.fillRect(0, 0, 240, 600);
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = "#cee3e6";
        ctx.fillRect(0, j * 100 + 93, 240, 6);
        for (let i = 0; i < 8; i++) {
          const x = i * 30,
            y = j * 100;
          ctx.fillStyle = ["#ddb657", "#dee8dd", "#604944", "#add959", "#d99357", "#5b332c"][
            (j + Math.floor(i / 5)) % 6
          ]!;
          ctx.fillRect(x + 2, y + 22, 26, 70);
          ctx.fillRect(x + 9, y + 10, 12, 12);
          ctx.fillStyle = ["#d73028", "#549998", "#217ed0", "#8c982f"][
            (j + Math.floor(i / 4)) % 4
          ]!;
          ctx.fillRect(x + 2, y + 40, 26, 34);
          ctx.fillRect(x + 8, y + 6, 14, 6);
          ctx.fillStyle = "#ffffffaa";
          ctx.fillRect(x + 5, y + 26, 4, 62);
          ctx.fillRect(x + 6, y + 49, 18, 8);
        }
      }
      const shine = ctx.createLinearGradient(0, 0, 200, 80);
      shine.addColorStop(0, "#97d1ffaa");
      shine.addColorStop(0.5, "#a7cdfd2c");
      shine.addColorStop(1, "#bbfbff66");
      ctx.fillStyle = shine;
      ctx.fillRect(0, 0, 240, 600);
    }),
  );
  r.frame(18.25, -2.95);
  r.box(0, 2.2, 0, 7.38, 4.4, 0.24, "#e7eee8");
  r.box(0, 0.68, 0.124, 7.38, 1.32, 0.07, "#bbb39e");
  r.solid(0, 0, 7.38, 0.26, 4.4);
  r.box(1.73, 0.643, 0.572, 0.91, 1.15, 0.68, steel);
  r.box(1.73, 1.24, 0.56, 0.93, 0.089, 0.67, iron);
  r.solid(1.73, 0.572, 0.93, 0.68, 1.28);
  r.box(1.728, 1.422, 0.341, 0.049, 0.37, 0.052, steel);
  r.box(1.728, 1.59, 0.429, 0.042, 0.042, 0.187, steel);
  for (let i = -2; i < 9; i++) {
    if (i < 0) r.frame(18.88 + i * 0.79, -2.36);
    else r.frame(21.33, -1.98 + i * 0.79, -Math.PI / 2);
    const color = i < 2 ? "#1c4784" : i < 5 ? "#ba1b2b" : i < 8 ? "#058953" : "#dba427";
    r.solid(0, 0, 0.77, 0.71, 2.07);
    r.box(0, 1.09, 0, 0.776, 2.03, 0.71, color);
    r.box(0, 0.139, 0.002, 0.768, 0.114, 0.73, iron);
    r.add(bottles, 0, 1.025, 0.361, 0.677, 1.63, 1, "#fffdfa");
    r.add(glass, 0, 1.02, 0.39, 0.675, 1.6, 1, "#b9e7fc");
    r.add(light, -0.309, 1.02, 0.37, 0.024, 1.6, 0.014, "#ddffff");
    r.box(-0.379, 1.08, 0.374, 0.028, 0.62, 0.051, steel);
    r.sign(i < 0 ? "饮 用 水" : "冷 藏", 0, 1.984, 0.365, 0.65, 0.169, "transparent", "#ffffff");
  }
  r.frame();
  for (let j = 0; j < 3; j++) table(r, 18.65, -0.71 + j * 2.24, "oak", j);
}

function kitchen(r: Room) {
  r.floor(
    0,
    -6.1,
    28,
    11.4,
    0.18,
    0.33,
    ["#613128", "#963f2a", "#843b2b", "#803728", "#96442e"],
    0.087,
  );
  r.box(0, 3.35, -6.09, 27, 0.19, 11.52, "#e2dacf");
  for (let i = -5; i <= 5; i++)
    for (let j = 0; j < 5; j++) {
      r.add(light, 1 + 2.3 * i, 3.245, -1.36 - j * 2.32, 0.55, 0.03, 0.55, "#fffef0");
    }
  for (let i = -13; i <= 13; i++) r.box(i, 3.247, -6.12, 0.014, 0.015, 11.48, stone);
  for (const s of sides) {
    for (const a of [0, 1]) {
      if (a === 0) r.frame(1 + s * 1.46, -7.7, (-s * Math.PI) / 2);
      else r.frame(1 + s * 5.46, -3.7);
      r.add(glass, 0, 1.7, 0, 8, 3.15, 1, "#ddd8ce");
      r.solid(0, 0, 8, 0.094, 3.27);
      for (let j = -3; j <= 3; j++) r.box(j * 1.326, 1.67, 0, 0.093, 3.15, 0.107, steel);
      for (const y of [0.21, 0.87, 2.4, 3.17]) r.box(0, y, 0, 8, 0.065, 0.113, steel);
      r.box(0, 0.565, 0, 8, 0.59, 0.073, "#a89f90");
      if (a === 1) {
        r.box(1.33, 1.275, 0.066, 1.36, 2.31, 0.085, "#8f989c");
        r.box(1.33, 1.721, 0.121, 1.16, 1.195, 0.063, "#b7d5db");
        r.box(1.819, 1.003, 0.2, 0.095, 0.43, 0.085, iron);
        r.box(-1.16, 1.29, 0.15, 0.56, 0.928, 0.25, "#a49987");
        for (let j = 0; j < 3; j++)
          for (let k = 0; k < 4; k++)
            r.box(
              -1.32 + k * 0.108,
              1.28 + j * 0.123,
              0.306,
              0.053,
              0.052,
              0.076,
              j === 1 ? "#268843" : "#a52925",
            );
      }
      r.sign(a === 0 ? "粗加工间" : "备餐间", 0.72, 2.052, 0.069, 1, 0.21, "#d4e453", "#345321");
      r.box(0, 0.54, -0.55, 7.54, 0.93, 0.83, "#909696");
      r.box(0, 1.04, -0.55, 7.61, 0.088, 0.88, "#d0d7d5");
      for (let j = -3; j <= 3; j++) r.add(disk, j, 1.185, -0.54, 0.25, 0.23, 0.25, steel);
      r.solid(0, -0.45, 7.73, 1, 1.23);
    }
  }
  r.frame();
  r.box(1, 1.46, -11.81, 1.82, 2.76, 0.066, steel);
  for (const s of sides) {
    r.box(1 + s * 0.427, 1.487, -11.748, 0.756, 2.56, 0.072, "#707678");
    r.box(1 + s * 0.427, 1.81, -11.682, 0.526, 0.853, 0.072, "#adced6");
    r.box(1 + s * 0.109, 1.031, -11.68, 0.034, 0.482, 0.059, cream);
    r.box(1 + s * 1.403, 1.68, -3.684, 0.162, 3.167, 0.173, "#b9b5ae");
  }
}

function counter(r: Room, x: number, z: number) {
  r.box(x, 0.58, z, 6.55, 0.99, 0.91, "#b76548");
  r.box(x, 1.085, z, 6.63, 0.084, 1, iron);
  r.box(x, 2.72, z, 6.64, 0.61, 0.93, "#edc76c");
  r.sign("海 韵 美 食   ·   风 味 小 吃", x, 2.71, z + 0.48, 5.4, 0.49, "transparent", "#903425");
  for (let i = -2; i <= 2; i++) r.box(x + i * 1.61, 1.73, z, 0.06, 1.51, 0.061, steel);
  r.solid(x, z, 6.64, 0.98, 2.75);
}
function firstHall(c: Campus) {
  const r = new Room(c, 803, -330);
  diningShell(c, r, 44, 24, 4.4);
  firstFront(c, r);
  refreshments(r);
  kitchen(r);
  counter(r, -17.16, -5.09);
  for (let i = -4; i <= 3; i++)
    for (let j = 0; j < 4; j++) {
      if (i === -4 && j === 3) continue;
      if (Math.abs(i) === 3 && j === 1) continue;
      table(r, i * 3.96, 1.69 + j * 2.53, "oak", j);
    }
  r.finish();
}

function secondFront(c: Campus, r: Room) {
  const f = 12;
  c.box(0, 5.61, 13.08, 13.71, 1.47, 2.8, cream);
  c.box(0, 4.53, 13.09, 13.71, 0.686, 2.792, cream);
  for (let i = -5; i <= 5; i++) {
    r.add(glass, i * 0.341, 1.5, 12.1, 0.334, 2.61, 1, "#34322e");
    r.add(glass, i * 0.341, 1.5, 12.117, 0.32, 2.61, 1, "#13100f");
    r.add(glass, i * 0.341 + 0.16, 1.5, 12.145, 0.018, 2.61, 1, "#f9f4eb");
  }
  c.sign("海韵公寓第二餐厅", 0, 5.62, 14.501, 12.51, 1.64, "transparent", "#b89353");
  c.box(0, 7.43, 13.04, 12.5, 2.22, 2.07, cream);
  c.box(0, 7.43, 14.06, 12.5, 2.22, 0.18, blue);
  for (let i = -6; i <= 6; i++) c.box(i, 7.43, 14.19, 0.064, 2.22, 0.08, steel);
  for (const y of [6.54, 7.36, 8.22]) c.box(0, y, 14.21, 12.48, 0.056, 0.08, steel);
  for (const s of sides) {
    c.box(s * 6.45, 4.29, 13.11, 0.58, 8.58, 2.74, cream);
    c.solid(s * 6.45, 13.1, 0.58, 2.74, 8.58);
    c.box(s * 12.33, 2.13, 12, 11.33, 4.26, 0.28, cream);
    c.solid(s * 12.33, 12, 11.33, 0.28, 9.51);
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 2; k++) {
        const x = s * (8.51 + j * 3.62);
        c.box(x, 2.28 + 4.16 * k, f + 0.13, 2.68, 2.3, 0.14, blue);
        c.box(x, 2.28 + 4.16 * k, f + 0.21, 0.069, 2.3, 0.08, cream);
      }
    c.box(s * 4.11, 2.1, 12, 4.22, 4.2, 0.13, "#948f82");
    c.solid(s * 4.11, 12, 4.22, 0.13, 9.51);
    c.box(s * 4.11, 0.55, 12.08, 4.22, 0.85, 0.063, "#51708a");
    for (let i = 0; i < 5; i++) c.box(s * (2 + i), 2.01, 12.17, 0.08, 4.02, 0.093, iron);
    c.sign(s < 0 ? "欢 迎" : "光 临", s * 3.02, 2.02, 12.24, 1.88, 0.65, "transparent", "#8b251e");
    c.box(s * 4.22, 2.13, 12.27, 0.5, 4.26, 0.51, cream);
    c.box(s * 3.46, 0.71, 12.93, 0.74, 1.21, 0.14, iron);
    c.sign(
      s < 0 ? "营 业 时 间" : "今 日 菜 单",
      s * 3.46,
      0.97,
      13.01,
      0.73,
      0.19,
      "#ffef95",
      "#3a2723",
    );
    c.box(s * 1.73, 4.57, 13.23, 0.22, 0.59, 2.53, cream);
  }
  c.box(0, 3.56, 12, 4, 1.56, 0.28, cream);
  c.sign("二 期    餐 厅", 0, 3.34, 12.18, 3.82, 0.62, "transparent", "#871818");
  for (const y of [2.84, 3.88, 4.18]) c.box(0, y, 12.19, 12.33, 0.066, 0.074, iron);
  for (let k = 0; k < 3; k++)
    c.box(0, 0.124 - k * 0.056, 14.5 + k * 0.41, 13.38, 0.1, 0.41, k === 0 ? cream : stone);
  if (!c.scene.userData.recordLot) {
    const base = c.base!;
    walks(c).flight(c, 0, 15.525, 13.38, 0.41, 3, base + 0.174, 0.056);
    walks(c).landing(c, 0, 13.1, 12.41, 2.58, base + 0.174);
  }
  r.floor(0, 13.1, 12.41, 2.58, 0.2, 0.2, ["#826448", "#b78c77", "#b58970", "#d6ad91"]);
}

// Arched steel screens enclose two curtained tables. Leave open approaches
// beneath both arches, with pleats gathered at each side of the passage.
function alcoves(r: Room) {
  const rust = "#994623",
    brown = "#714028",
    base = 2.04;
  const arch = new T.TorusGeometry(0.79, 0.031, 6, 32, Math.PI);
  const pleat = new T.CylinderGeometry(0.083, 0.105, 1, 8);
  r.frame(8, -2.5);
  for (const x of [-2.81, 2.81]) {
    r.add(arch, x, base, 0, 1, 1, 1, brown);
    for (const s of sides) {
      r.box(x + s * 0.79, 1.036, 0, 0.069, 2.01, 0.069, brown);
      r.solid(x + s * 0.719, 0, 0.267, 0.34, 2.06);
    }
    table(r, x, -2, "red", 0);
    for (let i = -15; i < 15; i++) {
      const u = (i + 0.5) * 0.187;
      const opening = Math.abs(u) < 0.79;
      const cut = opening ? base + Math.sqrt(0.79 * 0.79 - u * u) : 0.084;
      r.box(x + u, (3.37 + cut) / 2, 0, 0.034, 3.37 - cut, 0.042, brown);
      const hem = opening ? (Math.abs(u) < 0.49 ? cut - 0.03 : 0.09) : 0.09;
      r.add(pleat, x + u, (hem + 3.29) / 2, -0.118, 0.99, 3.29 - hem, 1, i % 2 ? "#dc6525" : rust);
      if (opening && Math.abs(u) > 0.42) {
        r.add(pleat, x + u, 1.54, -0.23, 0.99, 2.91, 1, "#de692c");
      }
      if (!opening)
        for (let j = 0; j < 4; j++) r.box(x + u, 0.57 + j * 0.78, 0, 0.18, 0.031, 0.043, brown);
    }
  }
  r.box(0, 3.372, 0, 11.28, 0.076, 0.08, brown);
  r.box(0, 1.67, -4, 11.23, 3.24, 0.1, "#292231");
  r.solid(0, -4, 11.23, 0.1, 3.32);
  for (const x of [-5.61, 0, 5.61]) {
    r.box(x, 1.71, -2, 0.083, 3.32, 4, brown);
    r.solid(x, -2, 0.084, 4, 3.38);
    for (let j = 0; j < 20; j++)
      r.box(x + 0.051, 1.71, -0.1 - j * 0.2, 0.063, 3.31, 0.052, "#ac693d");
    r.solid(x === 0 ? 0 : Math.sign(x) * 4.61, 0, x === 0 ? 4.04 : 2.04, 0.25, 3.34);
  }
  r.box(0, 3.68, -3.95, 11.23, 0.7, 0.11, "#b8d8db");
  r.frame();
  r.box(4, 4, -1, 1.14, 0.15, 0.97, stone);
  for (let i = -3; i <= 3; i++) r.box(4, 3.918, -1 + i * 0.1, 0.87, 0.016, 0.033, iron);
  r.add(ridge, 8, 3.97, 1, 0.14, 0.175, 0.14, iron);
}
function secondHall(c: Campus) {
  const r = new Room(c, 1154, -342);
  diningShell(c, r, 36, 24, 4.05);
  secondFront(c, r);
  alcoves(r);
  for (const x of [-13, -5]) counter(r, x, -7.83);
  r.box(7.9, 3.84, -2.42, 12.08, 0.32, 0.42, cream);
  r.box(7.9, 3.8, -6.46, 12.08, 0.4, 0.28, cream);
  for (let i = -5; i <= 5; i++)
    for (let j = -2; j < 4; j++) {
      if (i === 0 || (j < 0 && i > 0) || (Math.abs(i) === 3 && (j === 1 || j === -2))) continue;
      table(r, i * 2.85, j * 2.55 + 0.53, "red", i);
    }
  r.finish();
}

const titles = [
  "爱的艺术",
  "心理与生活",
  "人性的弱点",
  "自卑与超越",
  "亲密关系",
  "真实的幸福",
  "让时间治愈一切",
  "情绪管理",
  "津巴多普通心理学",
  "感谢自己的不完美",
  "心理学导论",
  "分钟心理学",
  "心理学的故事",
  "从心开始",
  "游戏治疗",
  "生理心理学",
  "视界",
  "我们时代的神经症人格",
];
const covers = [
  "#d4caba",
  "#fff3ce",
  "#ded0a9",
  "#fbcc38",
  "#e3dacc",
  "#ebe9d0",
  "#dbdbba",
  "#cef2de",
  "#dfdf94",
  "#c2e3c8",
  "#dce3e6",
  "#7994d1",
  "#242233",
  "#f3ebe0",
  "#81b2ee",
  "#26283a",
  "#ebe0c8",
  "#f7f2dd",
];

// The featured psychology shelf is read at arm's length. Wrap individual
// volumes with a single atlas of vertical spines, call labels and shelf marks.
function bookSpines() {
  return paint(titles.length * 80, 640, (ctx) => {
    ctx.textAlign = "center";
    titles.forEach((title, i) => {
      const x = i * 80 + 40;
      ctx.fillStyle = covers[i]!;
      ctx.fillRect(x - 40, 0, 80, 640);
      ctx.fillStyle = "#382a241f";
      ctx.fillRect(x - 40, 0, 7, 640);
      ctx.fillStyle = "#f4f1ec";
      ctx.fillRect(x - 40, 461, 80, 92);
      ctx.fillStyle = "#252634";
      ctx.font = "18px serif";
      ctx.fillText("B84-" + i, x, 498);
      ctx.fillText("41." + i, x, 527);
      ctx.fillStyle = i === 12 || i === 15 ? "#f0eed8" : i === 8 ? "#b73726" : "#2d2430";
      ctx.font = "bold 32px serif";
      [...title].forEach((letter, j) => ctx.fillText(letter, x, 141 + 32 * j));
      ctx.fillStyle = "#fffafc";
      ctx.strokeStyle = "#44325d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, 64, 36, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#44325d";
      ctx.fillText("♡", x, 68);
      ctx.font = "12px serif";
      ctx.fillText("心灵专架", x, 86);
    });
  });
}

function psychology(r: Room) {
  r.frame(6.59, 1);
  // Place each front panel in its own atlas interval in a shared mesh.
  const positions: number[] = [],
    uv: number[] = [];
  const base = 1.316;
  r.box(0, 1, -0.14, 0.657, 1.9, 0.038, oak);
  for (const s of sides) r.box(s * 0.318, 1, 0, 0.028, 1.9, 0.281, birch);
  for (let k = 0; k <= 6; k++) r.box(0, base - 0.011 + (k - 4) * 0.298, 0, 0.61, 0.027, 0.314, oak);
  r.solid(0, 0, 0.657, 0.32, 1.96);
  for (let j = 0; j < titles.length; j++) {
    const x = (j - 8.5) * 0.0335,
      h = 0.212 + r.rnd() * 0.067,
      z = 0.155 - r.rnd() * 0.009;
    r.box(x, base + 0.5 * h, z - 0.101, 0.0331, h, 0.201, covers[j]!);
    for (const k of [0, 1, 3, 0, 3, 2]) {
      const a = k % 2,
        b = k >> 1;
      positions.push(x + (a - 0.5) * 0.0331, base + b * h, z);
      uv.push((j + a) / titles.length, b);
    }
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  r.add(r.printed(bookSpines, shape), 0, 0, 0, 1, 1, 1, cream);
  r.sign("心 灵 专 架", 0, 1.911, 0.169, 0.51, 0.082, "#e6d4ad", "#49364c");
  r.frame();
}

function readingBays(c: Campus, r: Room) {
  const rail = r.printed(
    paint(768, 192, (ctx) => {
      for (let i = 0; i < 25; i++) {
        const x = i * 30.72 + 1,
          h = 134 + r.rnd() * 56;
        ctx.fillStyle = covers[Math.floor(r.rnd() * covers.length)]!;
        ctx.fillRect(x, 192 - h, 29, h);
        ctx.fillStyle = "#f9f2ed";
        ctx.fillRect(x, 142, 29, 31);
        ctx.fillStyle = "#3c3848";
        ctx.fillRect(x + 5, 153, 16, 4);
        for (let j = 0; j < 6; j++) ctx.fillRect(x + 9, 202 - h + j * 13, 11, 9);
      }
    }),
  );
  const niche = r.printed(
    paint(256, 128, (ctx) => {
      ctx.fillStyle = "#b78d65";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 2; i++) {
        const u = 64 + 128 * i;
        const glow = ctx.createRadialGradient(u, 0, 1, u, 32, 86);
        glow.addColorStop(0, "#ffd492");
        glow.addColorStop(1, "#ffcc7d00");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 256, 128);
      }
      for (let i = 0; i < 128; i++) {
        ctx.fillStyle = i % 2 ? "#ffe4aa11" : "#ae754c11";
        ctx.fillRect(0, Math.floor(r.rnd() * 128), 256, 1);
      }
    }),
  );
  const curtain = r.printed(
    paint(256, 512, (ctx) => {
      for (let i = 0; i < 256; i++) {
        const v = 182 + 35 * Math.cos(i * 0.371) + 21 * Math.sin(i * 0.078);
        ctx.fillStyle = "rgb(" + Math.floor(v * 0.91) + "," + v + "," + v + ")";
        ctx.fillRect(i, 0, 1, 512);
      }
    }),
  );
  const apothem = 11.5,
    pitch = Math.PI / 10,
    width = 2 * apothem * Math.tan(pitch / 2);
  for (let i = 0; i < 20; i++) {
    const a = i * pitch;
    r.frame(apothem * Math.sin(a), apothem * Math.cos(a), a + Math.PI);
    c.place(r.ox, r.oz, r.axis);
    c.box(0, 4.22, -0.05, width + 0.12, 0.52, 0.44, cream);
    if (!i) {
      for (const s of sides) {
        c.box(s * 1.54, 2, 0, 0.53, 4, 0.38, cream);
        c.solid(s * 1.54, 0, 0.53, 0.38, 4.5);
      }
      c.box(0, 3.55, -0.58, width + 0.37, 0.33, 2.01, cream);
      c.sign("海韵学生公寓图书馆", 0, 3.28, -1.615, 3.82, 0.48, "#71583c", "#ffecbe", Math.PI);
      continue;
    }
    c.box(0.855, 2.02, 0, 1.956, 4.04, 0.27, cream);
    c.box(-0.97, 0.48, 0, 1.69, 0.96, 0.23, stone);
    c.box(-0.97, 2.43, -0.062, 1.695, 0.067, 0.075, steel);
    c.box(-0.97, 2.48, -0.062, 0.059, 3.04, 0.076, steel);
    r.add(glass, -0.97, 2.48, 0, 1.69, 3.04, 1, "#b3edf4");
    r.solid(0, 0, width, 1.02, 4.45);
    r.box(0.855, 2.01, 0.17, 1.956, 3.99, 0.084, oak);
    r.box(0.855, 1.33, 0.244, 1.85, 2.51, 0.082, "#573628");
    for (const x of [-0.07, 1.781]) r.box(x, 2, 0.49, 0.092, 4, 0.537, oak);
    r.box(0.855, 3.905, 0.49, 1.86, 0.185, 0.537, oak);
    r.add(niche, 0.855, 3.194, 0.252, 1.804, 1.182, 1, "#ffe8d0");
    for (const s of sides) {
      r.add(lamp, 0.855 + s * 0.42, 3.809, 0.606, 0.037, 0.013, 0.037, "#ffe992");
      r.add(curtain, -0.969 + s * 0.508, 2.496, 0.284, 0.655, 3.03, 1, "#dbefea");
    }
    for (let n = 0; n < 7; n++) {
      const y = 0.148 + n * 0.398;
      const count = n < 2 ? 4 : 2;
      r.box(0.865 - (count === 4 ? 0.882 : 0), y, 0.512, count * 0.881, 0.064, 0.47, oak);
      if (n === 6) break;
      for (let j = 0; j < count; j++) {
        const x = 1.297 - j * 0.881;
        r.box(x, y + 0.199, 0.48, 0.856, 0.325, 0.34, "#3c2d29");
        r.add(rail, x, y + 0.198, 0.659, 0.846, 0.313, 1, (i + j + n) % 3 ? "#e5dad7" : "#cccdd6");
        r.box(x - 0.438, y + 0.199, 0.502, 0.032, 0.331, 0.453, oak);
      }
    }
    if (i % 3 === 1) {
      r.box(-0.954, 0.56, 1.03, 0.5, 0.08, 0.422, i % 2 ? red : blue);
      r.box(-0.954, 0.764, 1.221, 0.485, 0.36, 0.039, i % 2 ? red : blue);
      for (const s of sides) {
        for (const n of sides)
          r.box(-0.954 + s * 0.21, 0.32, 1.03 + 0.17 * n, 0.022, 0.48, 0.022, steel);
        r.box(-0.954 + s * 0.21, 0.086, 1.03, 0.022, 0.022, 0.364, steel);
      }
    }
  }
  c.place(r.x, r.z);
  r.frame();
}

function piano(r: Room) {
  r.frame(-0.95, -8.32);
  r.solid(0, 0.37, 1.58, 1.35, 1.34);
  r.box(0, 0.112, 0.48, 1.63, 0.04, 1.42, "#24202b");
  r.box(0, 0.728, 0, 1.516, 1.214, 0.45, "#18171c");
  r.box(0, 1.343, 0.012, 1.57, 0.035, 0.494, "#342d30");
  r.box(0, 1.05, 0.239, 1.425, 0.405, 0.03, "#141516");
  r.add(glass, 0, 1.05, 0.257, 1.425, 0.405, 1, "#605f69");
  r.sign("◎", 0, 1.143, 0.261, 0.096, 0.113, "transparent", "#f5eee9");
  r.sign("厦", 0, 1.143, 0.265, 0.036, 0.031, "transparent", "#edeacf");
  r.box(0, 0.8, 0.342, 1.54, 0.135, 0.347, "#151418");
  r.box(0, 0.865, 0.393, 1.505, 0.009, 0.069, gold);
  r.box(0, 0.481, 0.843, 0.68, 0.122, 0.406, "#3a3332");
  for (let j = -7; j <= 7; j++) r.box(j * 0.1, 0.831, 0.523, 0.099, 0.024, 0.013, "#615c59");
  r.box(0, 0.504, 0.845, 0.698, 0.088, 0.42, "#49433f");
  r.sign("MOSEN", 0, 0.445, 1.052, 0.121, 0.028, "transparent", "#ffdfa0");
  for (const s of sides) {
    r.box(s * 0.725, 0.465, 0.407, 0.075, 0.673, 0.115, dark);
    for (const n of sides) r.box(s * 0.286, 0.293, 0.843 + n * 0.159, 0.058, 0.357, 0.055, dark);
    const x = s * 0.151,
      fur = s < 0 ? "#ecb22b" : "#ffefb5";
    const ball = (u: number, y: number, z: number, size: number, h: number, tint: string) =>
      r.add(ridge, x + u, y, z, size, h, size, tint);
    ball(0, 0.705, 0.84, 0.121, 0.151, dark);
    ball(0, 0.855, 0.852, 0.102, 0.101, fur);
    ball(0, 0.826, 0.929, 0.054, 0.041, "#f8e4aa");
    ball(0, 0.84, 0.978, 0.014, 0.009, dark);
    r.box(x, 0.721, 0.952, 0.075, 0.153, 0.021, cream);
    for (const b of sides) {
      ball(b * 0.08, 0.921, 0.836, 0.039, 0.043, fur);
      ball(b * 0.038, 0.858, 0.947, 0.008, 0.01, dark);
      ball(b * 0.126, 0.718, 0.846, 0.044, 0.091, dark);
      ball(b * 0.132, 0.658, 0.871, 0.04, 0.038, fur);
      ball(b * 0.065, 0.594, 0.922, 0.061, 0.061, dark);
      ball(b * 0.065, 0.59, 0.962, 0.051, 0.041, fur);
      ball(b * 0.065, 0.585, 0.999, 0.017, 0.016, dark);
      r.box(
        x + b * 0.057,
        0.736,
        0.934,
        0.048,
        0.123,
        0.03,
        s > 0 ? "#ab3432" : "#5b2821",
        0,
        b * 0.42,
      );
    }
  }
  r.frame();
}
function library(c: Campus) {
  // Preserve the source schedule when rebuilding the Blender reference.
  // In play the translated GLB, furniture, collisions and sign move together.
  const { x, z } = c.scene.userData.recordLot ? referenceBranch : branch;
  const r = new Room(c, x, z);
  c.add(disk, 0, -0.017, 0, 11.79, 0.162, 11.79, stone);
  c.add(disk, 0, 4.375, 0, 12.15, 0.41, 12.15, cream);
  c.add(disk, 0, 4.633, 0, 12.19, 0.14, 12.19, stone);
  c.add(disk, 0, 4.978, 0, 9.5, 0.64, 9.5, cream);
  c.add(disk, 0, 5.39, 0, 9.93, 0.27, 9.93, "#ad5744");
  readingBays(c, r);
  r.floor(0, 0, 23.5, 23.5, 0.84, 0.84, ["#686363", "#c8bfb4", "#c6bcac", "#cbc3b7"], 0.072, true);
  r.add(disk, 0, 4.085, 0, 11.56, 0.149, 11.56, "#262428");
  for (let i = -58; i <= 58; i++) {
    const x = i * 0.19,
      d = 2 * Math.sqrt(11.36 ** 2 - x * x);
    r.box(0, 3.989, x, d, 0.086, 0.055, Math.abs(i) < 24 ? "#8d6543" : "#64636a");
  }
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) {
      const x = i * 2.26,
        z = j * 2.26;
      if (Math.hypot(x, z) > 10.5) continue;
      r.box(x, 3.922, z, 1.46, 0.066, 0.244, iron);
      r.add(light, x, 3.877, z, 1.35, 0.028, 0.139, Math.abs(i) < 2 ? "#ffe1b7" : "#f4feff");
    }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      x = Math.sin(a) * 5.88,
      z = Math.cos(a) * 5.88;
    if (x < -4 && z > 0) continue;
    r.add(shadow, x, 0.081, z, 2.3, 1, 2.3, "white");
    r.add(disk, x, 2, z, 0.361, 4, 0.361, "#f1f1ed");
    r.add(disk, x, 0.156, z, 0.369, 0.158, 0.369, steel);
    r.solid(x, z, 0.702, 0.702, 4);
  }
  for (const s of sides) {
    for (let i = -1; i <= 1; i++) {
      const z = i * 3.78 + 0.12;
      table(r, s * 4.97, z, "study", i + 2);
      r.box(s * 4.015, 0.641, z, 0.113, 1.123, 2.771, oak);
      r.box(s * 4.015, 1.19, z, 0.139, 0.075, 2.814, birch);
      r.solid(s * 4.015, z, 0.113, 2.771, 1.22);
    }
    for (const i of sides) table(r, s * 3.89 * i, 6.89 * s, "study", i + 2);
    for (let i = 0; i < 4; i++) {
      const z = -3.6 + i * 2.41;
      r.add(disk, s * 0.87, 0.328, z, 0.47, 0.48, 0.47, i % 2 ? "#922833" : "#344778");
      r.box(s * 1.158, 0.646, z, 0.273, 0.53, 0.781, i % 2 ? "#862731" : "#33407a");
      r.solid(s * 0.87, z, 0.9, 0.89, 0.93);
    }
  }
  piano(r);
  psychology(r);
  r.finish();
}

export function haiyunLife(c: Campus) {
  c.lot = "学生公寓第一餐厅";
  firstHall(c);
  c.lot = "学生公寓第二餐厅";
  secondHall(c);
  c.lot = "海韵图书馆";
  library(c);
}
