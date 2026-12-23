import * as T from "three";
import type { Light } from "./light";

// Draw category headings for the illuminated fasciae. These are illustrative
// menus, not a directory of vendors. The six designs share one small atlas.
const menus = [
  ["饮品", "MINUMAN", "#3b7568"],
  ["面食", "MI & BIHUN", "#7d422b"],
  ["点心", "DIM SUM", "#48566b"],
  ["中式小炒", "MASAKAN CINA", "#953b2c"],
  ["泰式料理", "MASAKAN THAI", "#c17a28"],
  ["经济饭", "NASI CAMPUR", "#735039"],
] as const;
function print() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 128 * menus.length;
  const c = canvas.getContext("2d")!;
  c.textBaseline = "middle";
  menus.forEach(([name, caption, colour], i) => {
    c.fillStyle = colour;
    c.fillRect(0, 0, 384, 128);
    c.fillStyle = "#fff7db";
    c.fillRect(0, 56, 384, 68);
    c.font = "bold 32px sans-serif";
    c.fillText(name, 26, 29);
    c.font = "bold 18px sans-serif";
    c.textAlign = "right";
    c.fillText(caption, 356, 30);
    c.textAlign = "left";
    for (let j = 0; j < 5; j++) {
      const x = 38 + j * 77;
      c.fillStyle = colour;
      c.fillRect(x - 18, 112, 36, 3);
      if (i === 0) {
        c.fillStyle = ["#a35421", "#b5cb42", "#4e875f", "#dfa440", "#794839"][j]!;
        c.fillRect(x - 11, 69, 22, 35);
        c.fillStyle = "#25221c";
        c.fillRect(x - 14, 68, 28, 5);
        c.fillRect(x + 4, 59, 4, 14);
        continue;
      }
      c.beginPath();
      c.arc(x, 84, 21, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = "#fffefd";
      c.beginPath();
      c.arc(x, 84, 19, 0, 2 * Math.PI);
      c.fill();
      for (let n = 1; n <= 25; n++) {
        const angle = n * 2.4 + i + j;
        c.fillStyle = ["#a84916", "#c47517", "#ffe89d", "#6b8934"][
          (i + j + n * n * 3 + (n % 3)) % 4
        ]!;
        c.beginPath();
        c.arc(
          x + Math.cos(angle) * Math.sqrt(n) * 2.53,
          84 + Math.sin(angle) * Math.sqrt(n) * 2.5,
          4.5,
          0,
          2 * Math.PI,
        );
        c.fill();
      }
    }
    c.translate(0, 128);
  });
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}
let atlas: T.CanvasTexture | undefined;
export function menuBoards(round: boolean, light: Light, width: number, count: number) {
  const positions: number[] = [],
    uv: number[] = [];
  for (const sign of round ? [1, -1] : [1]) {
    for (let i = 0; i < count; i++) {
      const x = sign * (i - (count - 1) / 2) * width;
      const z = sign * (round ? 1.87 : 11.24);
      const row = (i + (sign === 1 && round ? 1 : 0)) % menus.length;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        positions.push(x + sign * (u - 0.5) * (width - 0.26), 1.97 + v * 1.11, z);
        uv.push(u, 1 - (row + 1 - v) / menus.length);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const material = new T.ShaderMaterial({
    uniforms: { uMenu: { value: (atlas ??= print()) }, uLayer: light.uniforms.uLayer },
    vertexShader: `varying vec2 tc;void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D uMenu;uniform int uLayer;varying vec2 tc;
   void main(){
    vec3 printColour=texture2D(uMenu,tc).rgb;
    if(uLayer==2||uLayer==3||uLayer==4) printColour=vec3(.74);
    gl_FragColor=vec4(printColour,1.);
   }`,
  });
  const result = new T.Mesh(geo, material);
  result.name = "Canteen signs";
  return result;
}
