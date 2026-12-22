import { lawApproach } from "./law-approach";
import { lawSteps } from "./haibin-plan";
import { coveredHall } from "./arts-passage";
import { artsSeafront } from "./sea-front";
import { artsCourt, artsSteps, artsPassage } from "./arts-plan";
import * as T from "three";
import { daylight, surroundings } from "./daylight";
import { studyLight } from "./light-study";
import { Campus, post, disk, ridge } from "./campus";
import { canopy, flowers } from "./plants";
import { coastalHousing } from "./east-plan";
import { terrainHeight } from "./relief";
const plaster = "#f1efe8",
  sill = "#c4c8c8",
  glass = "#324957",
  alloy = "#455259";
// Entrance-scale glazing needs to show the sky between real mullions. Use
// the same sky, cloud and night weights as the rest of the game and shift
// reflected light slightly at each insulated glass unit.
function entranceGlass(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tint: string,
  bays: number,
) {
  const material = new T.ShaderMaterial({
    uniforms: {
      ...daylight,
      ...studyLight,
      tint: { value: new T.Color(tint) },
      bays: { value: bays },
    },
    vertexShader: `
      varying vec3 worldPoint;
      varying vec3 face;
      varying vec2 panel;
      void main(){
        worldPoint=(modelMatrix*vec4(position,1.)).xyz;
        face=normalize(mat3(modelMatrix)*normal);
        panel=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
      }`,
    fragmentShader:
      surroundings +
      `
      uniform float nightWeight;
      uniform float cloudWeight;
      uniform float amberWeight;
      uniform vec3 tint;
      uniform float bays;
      varying vec3 worldPoint;
      varying vec3 face;
      varying vec2 panel;
      void main(){
        vec3 view=normalize(worldPoint-cameraPosition);
        vec2 cell=floor(panel*vec2(bays,4.));
        float tilt=sin(dot(cell,vec2(31.,27.43)));
        vec3 ray=reflect(view,normalize(face+vec3(tilt*.014,tilt*.007,0.)));
        vec3 sky=skyColor(ray,vec3(.28,.50,.74));
        sky=mix(sky,vec3(.73,.8,.87),cloudWeight*.56);
        sky=mix(sky,vec3(.95,.517,.21),amberWeight*.41);
        float rim=pow(1.+dot(face,view),3.);
        float gloss=.19+.28*rim+.075*tilt;
        vec3 col=tint*(.67+.13*tilt)+sky*gloss;
        col=mix(col,mix(vec3(.025,.033,.058),vec3(.63,.43,.19),step(.49,tilt)),nightWeight);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const pane = new T.Mesh(new T.PlaneGeometry(w, h), material);
  const point = c.project(x, z);
  pane.position.set(point.x, (c.base ?? terrainHeight(point.x, point.z)) + y, point.z);
  pane.rotation.y = c.axis;
  c.scene.add(pane);
}
function steps(c: Campus, x: number, z: number, w: number, count: number) {
  for (let i = 0; i < count; i++) {
    c.box(x, 0.083 + i * 0.165, z - i * 0.312, w, 0.176, 0.334, "#a8a29e");
    for (const s of [-1, 1])
      c.box(x + s * (w * 0.5 - 0.16), 0.29 + i * 0.165, z - i * 0.312, 0.32, 0.58, 0.334, plaster);
  }
}
function law(c: Campus) {
  c.place(lawSteps.x, lawSteps.z, Math.PI);
  c.box(0, 10.4, -16, 57, 20.8, 32, plaster);
  c.box(0, 10.2, 0.11, 33, 20.4, 0.42, "#d5b7a7");
  c.box(-15.67, 11.94, -2.9, 10.17, 23.88, 8.6, plaster);
  c.box(-13.48, 22.02, 1.44, 4.33, 1.71, 0.15, glass);
  for (let k = -2; k <= 2; k++) c.box(-13.48 + k * 0.83, 22.02, 1.55, 0.056, 1.74, 0.067, sill);
  c.add(post, -16.72, 25.37, -0.11, 0.033, 3.1, 0.033, alloy);
  for (let j = 0; j < 7; j++)
    c.sign(
      "厦门大学法学院"[j]!,
      -18.23,
      21.65 - j * 1.53,
      1.46,
      1.37,
      1.47,
      "transparent",
      "#926e35",
    );
  c.box(17.45, 14, 1.1, 6.12, 10.14, 1.31, plaster);
  for (let k = 0; k < 4; k++) c.box(17.45, 10.08 + 2.02 * k, 1.777, 6.08, 0.038, 0.064, sill);
  for (let i = -6; i <= 6; i++) {
    if (Math.abs(i) < 2) continue;
    for (let j = 0; j < 5; j++) {
      const x = i * 3.97,
        y = 2.03 + j * 4;
      c.box(x, y, 0.37, 3.46, 2.06, 0.26, glass);
      c.box(x, y + 1.11, 0.58, 3.73, 0.2, 0.61, sill);
      for (const t of [-1, 1]) c.box(x + t * 0.59, y, 0.58, 0.083, 2.08, 0.08, plaster);
    }
    c.box(i * 3.97 + 1.97, 10.3, 0.43, 0.34, 20.6, 0.84, plaster);
  }
  c.box(0, 10, 0.47, 12.74, 19.8, 0.58, "#d4c5b2");
  entranceGlass(c, 0, 10.13, 0.916, 10.38, 8.82, "#197f77", 6);
  for (const x of [-3.46, 0, 3.46]) {
    c.box(x, 10.21, 0.82, 3.28, 8.78, 0.17, "#6ca99c");
    c.box(x, 16.71, 0.81, 3.3, 1.94, 0.16, "#345d57");
    for (const s of [-1, 1]) {
      c.box(x + s * 1.665, 10.13, 0.952, 0.109, 9.39, 0.143, alloy);
      c.box(x + s * 0.827, 14.711, 0.947, 1.75, 0.225, 0.17, plaster, 0, -s * 0.212);
      c.box(x + s * 0.61, 16.73, 0.973, 0.087, 1.94, 0.121, sill);
    }
    c.box(x, 10.167, 0.951, 0.079, 8.92, 0.12, alloy);
    for (let j = 0; j < 5; j++) c.box(x, 7.15 + j * 1.48, 0.94, 3.25, 0.073, 0.13, alloy);
  }
  c.box(3.31, 10, 1.071, 0.63, 10, 0.064, "#a12519");
  c.sign("法", 3.31, 14.38, 1.121, 0.53, 0.62, "transparent", "#ffe4ad");
  for (let j = 0; j < 5; j++) c.box(3.31, 13.64 - j * 0.83, 1.12, 0.392, 0.21, 0.029, "#d1a562");
  for (const s of [-1, 1]) {
    c.box(s * 13.33, 10.29, 2.4, 1.1, 20.57, 5, plaster);
    c.box(s * 6.4, 10, 1.15, 0.92, 20, 1.08, plaster);
    c.tree(s * 8.41, 13, true, 1.1);
    c.tree(s * 12.16, 22, true, 1.33);
    c.tree(s * 22.31, 13.5, false, 1.29);
    c.lamp(s * 6.17, 19.74, -s);
    for (let i = 0; i < 6; i++) {
      const x = s * (11.46 + i * 2.45),
        z = 17.33 + 2.68 * Math.sin(i * 1.83);
      for (let j = 0; j < 4; j++)
        c.add(
          canopy,
          x + j * 0.24,
          1.02,
          z,
          3.28,
          2.64,
          1,
          i % 2 ? "#577a38" : "#719744",
          j * 0.917,
          0,
          0.535,
        );
    }
  }
  c.box(0, 20.56, 3.26, 32, 1.46, 7.56, plaster);
  for (let j = -8; j <= 8; j++) c.box(j * 1.82, 19.73, 3.68, 0.12, 0.37, 6.2, sill);
  for (let j = 1; j <= 4; j++) c.box(0, 19.73, j * 1.51, 29, 0.28, 0.13, sill);
  c.box(0, 5.44, 1.45, 5.58, 3.86, 1.09, "#1a272e");
  for (const s of [-1, 1]) {
    c.box(s * 2.69, 5.5, 2.56, 0.32, 3.84, 1.67, plaster);
    c.box(s * 1.11, 5.5, 2.01, 2.08, 3.54, 0.15, "#2d4342");
    c.box(s * 0.154, 5.2, 2.19, 0.055, 0.72, 0.083, "#b69557");
  }
  c.box(0, 7.44, 2.34, 6.47, 0.34, 3.89, plaster);
  c.add(disk, 0, 7.75, 4.33, 0.49, 0.15, 0.49, "#bc9954", 0, 0, Math.PI / 2);
  c.box(0, 1.89, 2.94, 7.32, 3.78, 5.14, plaster);
  steps(c, 0, lawSteps.first, lawSteps.width, lawSteps.count);
  // The side strings and closed doors bound the flight. Leave the centre
  // and the landing open in both directions.
  for (const sign of [-1, 1]) c.solid(sign * (lawSteps.width / 2 - 0.16), 7.25, 0.32, 10.45, 4.26);
  c.solid(0, 1.1, lawSteps.width, 2.2, 7.44);
  c.box(0, 0.002, 15.65, 14, 0.048, 31, "#c2b9ad");
  for (const s of [-1, 1])
    for (let j = 0; j < 12; j++) {
      const y = 0.55 + j * 0.33;
      c.add(canopy, s * 3.47, y, 12 - j * 0.62, 1.12, 0.86, 1, "#649440");
      c.add(flowers, s * 3.47, y + 0.3, 12 - j * 0.62, 1, 0.71, 1, "#f08049");
    }
  // Recessed side windows return around the lecture block onto the court.
  for (const s of [-1, 1]) {
    c.place(245 + s * 28.5, 270, (s * Math.PI) / 2);
    for (let i = -3; i <= 3; i++) {
      const x = i * 4.29;
      for (let j = 0; j < 5; j++) {
        const y = 2.12 + j * 4;
        c.box(x, y, 0.036, 3.18, 1.94, 0.181, glass);
        c.box(x, y, 0.148, 0.067, 1.95, 0.062, sill);
        c.box(x, y - 0.99, 0.193, 3.35, 0.093, 0.495, sill);
      }
      c.box(x + 1.96, 10.26, 0.2, 0.27, 20.51, 0.514, plaster);
    }
  }
  // The extension has a deep external grid of white fins around brick bays.
  c.place(316, 294, Math.PI);
  c.box(0, 12, -13, 60, 24, 26, "#a25843");
  c.solid(0, -13, 60, 26, 24);
  c.box(0, 24.1, -13, 62, 0.8, 29, plaster);
  for (const s of [-1, 1]) {
    c.box(s * 12, 25.75, -14, 16, 3.12, 9, "#a95b47");
    c.box(s * 12, 27.33, -14, 16.53, 0.27, 9.33, sill);
    for (let j = -3; j <= 3; j++) c.box(s * 12 + 2 * j, 25.75, -9.43, 0.22, 3, 0.29, "#c0785d");
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      half = i % 2 ? 30 : 13,
      w = i % 2 ? 26 : 60;
    c.place(316 + Math.sin(a) * half, 307 + Math.cos(a) * half, a);
    // The entrance is a break in the projecting brise-soleil. Behind the
    // blades, run a mullioned curtain wall through the middle two floors.
    c.box(0, 8.99, 0.139, w, 9.27, 0.289, "#3b5264");
    for (let j = 0; j < 6; j++) c.box(0, 4.88 + 1.57 * j, 0.301, w, 0.062, 0.081, alloy);
    const n = Math.round(w / 4.35);
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) / n - 0.5) * w;
      for (const y of [1.91, 15.42, 19.12, 22.46]) {
        const h = y > 21 ? 1.72 : 2.66;
        c.box(x, y, 0.127, w / n - 0.41, h, 0.272, glass);
        c.box(x, y, 0.294, 0.073, h, 0.103, sill);
      }
      for (const offset of [-1, 1])
        c.box(x + offset * 0.977, 9.05, 0.312, 0.091, 9.21, 0.121, alloy);
      c.box(x, 17.21, 0.439, w / n, 0.341, 1.12, plaster);
      c.box(x, 13.68, 0.487, w / n, 0.39, 1.31, plaster);
    }
    const inset = i === 2 ? 7.04 : 0;
    for (let j = 0; j < 16; j++)
      for (const s of [-1, 1]) {
        const l = w * 0.5 - inset;
        c.box(
          s * (inset + 0.5 * l),
          4.81 + j * 0.536,
          0.851,
          l,
          0.108,
          0.93,
          "#455052",
          0,
          0,
          0.196,
        );
      }
    for (let j = 0; j <= n; j++) {
      const x = (j / n - 0.5) * w;
      if (i === 2 && Math.abs(x) < 6.9) continue;
      c.box(x, 12.18, 1.2, 0.86, 24.36, 2.58, plaster);
    }
    c.box(0, 3.79, 0.46, w, 1.04, 1, plaster);
  }
  c.place(316, 294, Math.PI);
  c.box(0, 4.39, 2.6, 15.47, 2.18, 4.8, plaster);
  c.sign("厦 门 大 学 法 学 院", 0, 4.71, 5.02, 9.56, 0.99, "transparent", "#c99730");
  c.sign("SCHOOL OF LAW   XIAMEN UNIVERSITY", 0, 3.92, 5.02, 9.56, 0.51, "transparent", "#846132");
  c.box(0, 0.014, 14, 64, 0.058, 27, "#ae6b58");
  // Under the portico, two lanterns flank the dark double entrance.
  c.box(0, 1.71, 0.46, 10.28, 3.42, 0.44, "#24333c");
  for (let j = -4; j <= 4; j++) c.box(j * 1.21, 1.65, 0.722, 0.087, 3.3, 0.126, alloy);
  c.box(0, 2.66, 0.721, 9.87, 0.091, 0.126, alloy);
  for (const s of [-1, 1]) {
    c.box(s * 5.11, 1.75, 2.17, 0.67, 3.5, 3.25, plaster);
    c.add(ridge, s * 2.73, 2.821, 2.63, 0.315, 0.335, 0.315, "#b51e16");
    c.add(post, s * 2.73, 2.389, 2.63, 0.042, 0.23, 0.042, "#c09234");
    c.add(post, s * 2.73, 3.16, 2.63, 0.041, 0.39, 0.041, "#cca84f");
    c.add(post, s * 4.67, 0.409, 4.61, 0.41, 0.831, 0.41, "#996c4d");
    for (let j = 0; j < 4; j++)
      c.add(canopy, s * 4.67, 0.983, 4.61, 1.459, 1.275, 1, "#719256", j * 0.958);
    for (let i = 0; i < 5; i++) {
      const x = s * (11.4 + i * 4.21);
      c.tree(x, 22.58, i % 2 === 1, 0.96);
      for (let j = 0; j < 4; j++)
        c.add(canopy, x + j * 0.63, 0.593, 22.83, 2.74, 1.74, 1, "#749846", j * 1.3, 0, 0.51);
    }
  }
  for (let j = 0; j < 9; j++) c.box(0, 0.052, 2.27 + j * 2.96, 63.74, 0.018, 0.331, "#d2b5a0");
  for (let j = -4; j <= 4; j++) c.box(j * 6.22, 0.053, 14, 0.138, 0.022, 26, "#d3afa0");
  // The centre bay has a flush glazed wall, unlike the louvred flanks.
  for (let i = 0; i < 5; i++) {
    const y = 6.09 + i * 1.41;
    for (let j = -4; j <= 4; j++) {
      const x = j * 1.56;
      c.box(x, y, 0.439, 1.54, 1.386, 0.151, (i + j) % 3 ? "#617681" : "#526f82");
      c.box(x + 0.771, y, 0.537, 0.054, 1.399, 0.085, "#252c32");
      c.box(x, y + 0.69, 0.537, 1.559, 0.096, 0.087, "#283441");
      c.box(x + 0.278, y + 0.302, 0.535, 0.054, 0.716, 0.013, "#e4e5d7", 0, 0.337);
    }
  }
  entranceGlass(c, 0, 8.961, 0.52, 14, 6.762, "#374c59", 9);
  c.box(0, 5.61, 2.61, 15.5, 0.18, 4.84, sill);
  c.box(0, 3.319, 2.59, 15.5, 0.135, 4.88, sill);
  for (let j = -3; j <= 3; j++) c.box(j * 1.98, 3.228, 2.6, 0.062, 0.051, 4.81, "#a5a9a6");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) c.tree(s * 26.78, 4.98 + i * 3.72, true, 0.719);
  }
  c.place();
}
function arts(c: Campus) {
  artsSeafront(c);
  c.place(artsCourt.x, artsCourt.z, artsCourt.yaw);
  // Flight and roof views show the rounded top of the performance hall.
  c.add(disk, 4.35, 17.8, -15.9, 18.6, 1.32, 14.6, "#ccc5b8", 0.68 - artsCourt.yaw);
  c.add(disk, 4.35, 18.51, -15.9, 18.75, 0.18, 14.74, sill, 0.68 - artsCourt.yaw);
  c.add(disk, 4.35, 18.64, -15.9, 18.14, 0.13, 14.15, "#bdb6a8", 0.68 - artsCourt.yaw);
  coveredHall(c);
  c.place(artsCourt.x, artsCourt.z, artsCourt.yaw);
  // Gently curving gallery with separated horizontal ribbon windows.
  const rise = (x: number) => 2.86 * Math.cos(x * 0.069);
  for (let k = -15; k <= 12; k++) {
    const x = k * 1.55,
      z = rise(x),
      a = Math.atan(0.197 * Math.sin(x * 0.069));
    const opening = Math.abs(x - artsPassage.u) < artsPassage.width / 2 + 0.85;
    const bottom = opening ? artsPassage.height : 0;
    c.box(x, 8.45 + bottom / 2, z - 2, 1.64, 16.9 - bottom, 4, glass, a);
    for (let j = opening ? 1 : 0; j < 4; j++) {
      c.box(x, j * 3.75 + 0.42, z + 0.31, 1.66, 1.03, 1.02, plaster, a);
      c.box(x - 0.74, j * 3.75 + 2.33, z + 0.09, 0.077, 2.79, 0.16, alloy, a);
    }
    const top = 19.5 + 0.42 * Math.sin(k * 0.29);
    c.box(x, (top + 12.61) * 0.5, z + 0.44, 1.694, top - 12.61, 1.23, plaster, a);
    c.box(x, top + 0.026, z + 0.46, 1.696, 0.082, 1.26, sill, a);
    if ((k + 15) % 5 === 0) c.add(disk, x, 6.63, z + 1.12, 0.39, 13.26, 0.39, plaster);
  }
  {
    const side = -1;
    c.box(23.28 * side, 9.74, 0.94, 2.33, 19.48, 3.74, plaster);
    c.box(19.68 * side, 9.74, 1.3, 1.77, 19.48, 3.66, plaster);
    c.box(21.32 * side, 9.71, 2.41, 1.53, 17.75, 0.21, glass);
    for (let j = 0; j < 5; j++)
      c.box(side * 21.32, 2.17 + 3.68 * j, 2.69, 1.59, 0.62, 0.561, plaster);
  }
  c.box(19.86, 9.76, 1.12, 2.14, 19.52, 3.86, plaster);
  c.box(18.42, 8.84, 1.65, 0.86, 17.68, 2.38, glass);
  // Two levels of projecting balconies connect the round drum to the patio.
  c.box(-3.1, 6.7, 4, 40.47, 1.48, 6.34, plaster);
  c.box(-3.1, 5.19, 4, 40.47, 1.56, 6.36, "#dbd9d2");
  c.box(-3.1, 7.51, 4, 40.53, 0.191, 6.42, sill);
  c.box(-3.1, 4.45, 4, 40.53, 0.153, 6.42, sill);
  c.sign("厦 门 大 学 艺 术 学 院", 1.36, 5.39, 7.219, 15.34, 1.52, "transparent", "#535b59");
  for (let i = -3; i <= 3; i++) {
    const x = -3.12 + i * 5.96;
    c.add(disk, x, 2.17, 5.86, 0.347, 4.42, 0.347, plaster);
    c.solid(x, 5.86, 0.68, 0.68, 4.42);
    c.add(disk, x, 7.64, 6.86, 0.166, 0.128, 0.166, "#a86042");
    c.box(x, 11.83, 4.66, 0.134, 0.135, 3.58, alloy);
  }
  c.box(-11.28, 12.23, 4.36, 24.62, 0.92, 4.33, plaster);
  c.box(8.826, 12.041, 4.41, 15.731, 0.405, 4.12, plaster);
  c.box(8.826, 11.86, 6.42, 15.744, 0.165, 0.303, sill);
  c.box(6.11, 9.704, 5.18, 0.387, 4.21, 0.411, plaster);
  for (let j = -10; j <= 10; j++) {
    const x = j * 1.55;
    c.box(x, 9.75, rise(x) + 0.221, 0.067, 4.21, 0.078, alloy);
    c.box(
      x + 0.775,
      11.06,
      rise(x + 0.775) + 0.191,
      1.57,
      0.056,
      0.114,
      alloy,
      Math.atan(0.197 * Math.sin((x + 0.775) * 0.069)),
    );
  }
  c.box(-11.3, 12.77, 4.89, 24.54, 0.19, 3.13, sill);
  for (const x of [-20.46, -11.73, -0.04]) {
    c.add(disk, x, 9.71, 5.241, 0.473, 4.26, 0.473, plaster);
  }
  c.add(disk, -10.7, 18.19, -6.69, 5.42, 5.86, 5.42, "#e4dfd2");
  c.add(disk, -10.7, 21.13, -6.69, 5.48, 0.17, 5.48, sill);
  // The drive narrows at the south edge beside Huandao Road.
  c.box(-10.5, 0.003, 16.41, 63, 0.054, 29.42, "#ada99f");
  for (let i = -13; i <= 6; i++) c.box(i * 3.21, 0.034, 16.4, 0.028, 0.012, 29.38, "#928f88");
  for (let i = 0; i < 9; i++) c.box(-10.5, 0.033, 3.6 + 3.17 * i, 62.8, 0.011, 0.028, "#928f88");
  for (const x of [-6.14, 2.84, 8.43, 15.08]) {
    const paint = x < 0 ? "#30383c" : "#ddd9cf";
    c.box(x, 0.622, 9.11, 1.83, 0.592, 4.17, paint);
    c.box(x, 1.13, 8.812, 1.717, 0.571, 2.432, glass);
    c.box(x, 1.47, 8.812, 1.732, 0.118, 2.457, paint);
    c.box(x, 0.59, 11.221, 0.72, 0.18, 0.05, "#336c8f");
    for (const side of [-1, 1]) {
      c.box(x + side * 0.653, 0.689, 11.217, 0.328, 0.186, 0.087, plaster);
      for (const k of [-1, 1])
        c.add(
          post,
          x + side * 0.84,
          0.354,
          9.1 + k * 1.366,
          0.345,
          0.225,
          0.345,
          "#303339",
          0,
          Math.PI / 2,
        );
    }
    c.solid(x, 9.11, 1.855, 4.254, 1.51);
  }

  // Granite terrace and steps, with the retaining wall set back every course.
  const { u, first, width, count } = artsSteps;
  steps(c, u, first, width, count);
  c.box(-26.08, 2.628, -2.14, 13.71, 5.267, 27.31, sill);
  // The two kerbs constrain the player without sealing the flight.
  for (const side of [-1, 1]) {
    c.solid(u + side * (width / 2 - 0.16), 3.06, 0.32, 36.91, 5.85);
    c.solid(u + side * 3.21, 5.74, 0.544, 0.713, 9.28);
  }
  c.solid(u, -15.32, width, 0.96, 5.29);
  c.box(u, 5.274, 0, width, 0.04, 23.27, sill);
  for (const side of [-1, 1]) {
    const x = -26.08 + side * 12.21;
    c.box(x, 2.64, 7.51, 10.72, 5.29, 8.56, "#ae957b");
    c.solid(x, 7.51, 10.72, 8.56, 5.29);
    for (let j = 0; j < 8; j++)
      for (let k = -5; k <= 5; k++) {
        const u = x + 0.89 * k + 0.43 * (j % 2);
        c.box(
          u,
          0.371 + j * 0.621,
          11.824,
          0.874,
          0.595,
          0.136,
          ["#c8af94", "#c1a88f", "#bda58d"][(j + k + 15) % 3]!,
        );
      }
    c.box(x, 5.29, 7.48, 10.88, 0.226, 8.91, plaster);
    c.base = terrainHeight(479, 389) + 5.4;
    c.tree(x, 8.03, false, side === 1 ? 1.12 : 0.8);
    for (let j = 0; j < 6; j++)
      c.add(canopy, x - 3.93 + 1.6 * j, 0.654, 10.41, 2.58, 1.76, 1, "#637e36", j * 0.85);
    c.base = terrainHeight(479, 389);
    for (let j = 0; j < 10; j++)
      c.add(canopy, x - 4.16 + j, 0.619, 12.321, 1.82, 1.524, 1, "#608243", j * 0.613, 0, 0.37);
  }
  // Elevated studio block and enclosed bridge. The clear span reveals the
  // sky behind the terrace and a cylindrical stair core at the east abutment.
  c.box(-53.67, 12.03, -12.11, 24.57, 24.08, 25, plaster);
  c.solid(-53.67, -12.11, 24.57, 25, 24.08);
  c.box(-53.67, 24.12, -12.11, 25.18, 0.517, 25.78, sill);
  for (let j = 0; j < 6; j++) {
    c.box(-53.67, 2.55 + j * 3.88, 0.481, 23.93, 2.12, 0.29, glass);
    c.box(-53.67, 0.531 + j * 3.88, 1.77, 24.74, 0.71, 3.55, plaster);
    c.box(-53.67, 1.261 + j * 3.88, 3.48, 24.26, 0.703, 0.155, plaster);
    c.box(-53.67, 1.729 + j * 3.88, 3.48, 24.26, 0.051, 0.081, alloy);
  }
  for (let k = -3; k <= 3; k++)
    c.box(-53.67 + k * 4.016, 12.04, 3.318, 0.372, 24.13, 0.461, plaster);
  c.box(-32.29, 18.13, -1.89, 21.68, 3.51, 5.63, plaster);
  for (let k = -5; k <= 5; k++) c.box(-32.29 + k * 1.781, 18.71, 0.966, 1.571, 1.113, 0.16, glass);
  c.add(disk, -23.39, 10.49, 1.202, 1.338, 20.98, 1.338, plaster);
  c.box(-23.391, 12.98, 2.478, 0.384, 14.92, 0.166, alloy);
  c.add(disk, -22.84, 13.27, 3.532, 1.069, 15.74, 1.069, plaster);
  c.box(-22.842, 12.83, 4.593, 0.213, 14.15, 0.16, alloy);
  // Metal rails pick up the turn in the masonry and trace the stair rake.
  for (const side of [-1, 1]) {
    const u = -26.08 + side * 6.739;
    c.box(u, 3.747, 16.536, 0.089, 0.085, 11.021, alloy, 0, 0, 0.487);
    for (let i = 0; i < 8; i++)
      c.add(post, u, 0.839 + i * 0.696, 21.178 - i * 1.332, 0.049, 0.765, 0.049, alloy);
    for (let i = 0; i < 9; i++)
      c.box(u + side * (i * 1.134 + 0.314), 5.867, 11.61, 0.052, 0.953, 0.056, alloy);
    for (let j = 0; j < 4; j++)
      c.box(u + side * 5.038, 5.57 + j * 0.236, 11.61, 10.11, 0.048, 0.052, alloy);
  }
  for (let i = 0; i < 5; i++) {
    const y = 3 + i * 4.26;
    c.box(-41.3, y, -12.504, 0.251, 2.51, 19.677, glass);
    for (let j = 0; j < 7; j++) c.box(-41.13, y, -21.347 + j * 2.871, 0.128, 2.544, 0.11, sill);
  }
  c.box(-21.622, 18.46, 1.52, 8.145, 3.71, 4.23, plaster);
  for (let i = 0; i < 4; i++) c.box(-24.418 + 1.787 * i, 18.581, 3.666, 1.591, 1.59, 0.122, glass);
  for (const s of [-1, 1]) c.box(-26.08 + s * 3.21, 7.29, 5.74, 0.544, 3.989, 0.713, plaster);
  c.box(-26.08, 9.51, 5.74, 7.061, 0.712, 0.76, plaster);
  c.sign("厦 门 大 学 艺 术 学 院", -26.08, 9.54, 6.14, 5.91, 0.524, "transparent", "#6a523a");
  for (const x of [-42.37, -39.28, 17.93, 21.2]) c.tree(x, 16.2, false, 1.17);
  for (const x of [-41.25, 19.21]) {
    c.box(x, 0.21, 16.23, 12, 0.36, 4.19, "#a5a29a");
    for (let j = 0; j < 12; j++) {
      const px = x - 5.338 + j * 0.98;
      c.add(canopy, px, 0.712, 17.061, 1.94, 1.46, 1, "#6c8f49", j * 0.857);
      if (j % 3 === 1) c.add(flowers, px, 1.11, 17.4, 1.811, 1.091, 1, "#dd9964", j * 0.623);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 10.74 + i * 1.64;
    for (let j = 0; j < 3; j++) c.add(canopy, x, 0.5, 27.19, 3.45, 1.93, 1, "#658948", j * 1.091);
  }
  c.place();
}
export function faculties(c: Campus) {
  c.base = terrainHeight(266, 294);
  c.lot = "法学院 · 1486350759";
  law(c);
  lawApproach(c);
  c.base = terrainHeight(479, 389);
  c.lot = "艺术学院 · 1486350758";
  arts(c);
  // The eight schematic blocks remain in the Blender reference viewer.
  // The game uses the numbered slopeside lots and their own collisions.
  if (!c.scene.userData.recordLot) {
    c.base = undefined;
    c.place();
    return;
  }
  let block = 0;
  for (const [x, z, r, w, d] of coastalHousing) {
    c.lot = "海滨东区教工住宅 · " + ++block;
    c.place(x, z, r);
    c.base = terrainHeight(x, z);
    c.box(0, 10.7, 0, w, 22, d, "#e6e0d8");
    c.solid(0, 0, w, d, 22);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const y = j * 3.1;
        c.box(0, y + 0.38, d * 0.5 * s, w, 0.54, 0.32, "#d4aba1");
        for (let k = -3; k <= 3; k++) {
          c.box(4.94 * k, y + 1.84, d * 0.5 * s, 3.51, 1.74, 0.51, glass);
          if (k % 2 === 0) {
            c.box(4.94 * k, y + 0.53, (d * 0.5 + 0.69) * s, 4.37, 1.12, 1.72, "#c99c92");
            for (let t = -4; t <= 4; t++)
              c.box(
                4.94 * k + t * 0.47,
                y + 1.85,
                (d * 0.5 + 1.5) * s,
                0.051,
                1.55,
                0.052,
                "#846f6b",
              );
          }
        }
      }
    }
    c.base = undefined;
    c.place();
  }
}
