import { floodlights } from "./dusk-floodlights";
import * as T from "three";
import { type Campus, post, disk } from "./campus";
import { map, span } from "./geography";
import { studyLight } from "./light-study";
import { branch } from "./postcard-garden";
import { terrainHeight } from "./relief";

type Point = [number, number, number];

// Emit only from selected panes. Avoid hundreds of real-time point lights.
// The sky controls them in the viewfinder, reflections and free exploration.
class Glazing {
  private points: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  constructor(private campus: Campus) {}

  quad(a: Point, b: Point, c: Point, d: Point, color: T.Color) {
    const i = this.points.length / 3;
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    for (const [x, y, z] of [a, b, c, d]) {
      const p = this.campus.project(x, z);
      this.points.push(p.x, y + (this.campus.base ?? terrainHeight(p.x, p.z)), p.z);
      this.colors.push(color.r, color.g, color.b);
    }
  }

  pane(x: number, y: number, z: number, w: number, h: number, color: T.Color) {
    this.quad(
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
      color,
    );
  }

  finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.points, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    });
    mat.forceSinglePass = true;
    mat.onBeforeRender = () => {
      mat.opacity = 0.79 * studyLight.amberWeight.value + 0.91 * studyLight.nightWeight.value;
    };
    this.campus.scene.add(new T.Mesh(geometry, mat));
  }
}

// The exported towers use 66 stacked 24-sided ellipses. Interpolate along
// their actual chords so the coloured bands sit immediately outside the
// glass, even where the cross section narrows rapidly below the crown.
function sails(c: Campus) {
  const windows = new Glazing(c);
  for (const [id, height, p] of map.buildings) {
    if (id !== 564921671 && id !== 564921672) continue;
    const { x, z } = span(p);
    c.place(x, z, 1.17);
    c.base = terrainHeight(x, z);
    const storey = height / 66;
    for (let i = 5; i < 66; i++) {
      const r = 37 * Math.sqrt(1 - (i / 66) ** 4);
      const edge = (j: number): Point => [
        37 - r + (r + 0.135) * Math.sin((j * Math.PI) / 12),
        storey * i,
        28.135 * Math.cos((j * Math.PI) / 12),
      ];
      for (let j = 0; j < 24; j++) {
        const a = edge(j),
          b = edge(j + 1);
        const at = (t: number, h: number): Point => [
          a[0] * (1 - t) + b[0] * t,
          a[1] + h,
          a[2] * (1 - t) + b[2] * t,
        ];
        // Oblique bands of turquoise on one sail and deep blue on the
        // other. Warm, irregularly occupied rooms break the continuous run.
        const phase = ((j + 0.116 * i) * Math.PI) / 6;
        const teal = Math.max(0, Math.cos(phase));
        const glint = c.rnd();
        const tint = new T.Color("#19347c")
          .lerp(new T.Color(id === 564921671 ? "#3ededa" : "#5451e9"), teal * teal)
          .multiplyScalar(0.68 + 0.54 * glint);
        const occupied = glint > 0.966;
        if (occupied) tint.set("#ffd998");
        if ((i + j * 2) % 29 === 1) tint.set("#54a9d4");
        const left = occupied ? 0.21 : 0.029,
          right = occupied ? 0.65 : 0.968;
        const sill = occupied ? 0.77 : 0.24;
        windows.quad(
          at(left, sill),
          at(right, sill),
          at(right, storey - sill),
          at(left, storey - sill),
          tint,
        );
      }
    }
  }
  windows.finish();
}

// Clipped corners, tile ridges and a small raised metal frame on the red
// hip roof. The four corner turrets below it share the same eave profile.
function crown(c: Campus) {
  const sill = "#d1c2ad",
    frame = "#566765";
  c.place(-757, -337, 1.16);
  c.add(disk, 0, 85.19, 0, 2.11, 0.25, 2.11, frame);
  c.add(post, 0, 86.51, 0, 0.09, 4.91, 0.09, frame);
  for (let face = 0; face < 4; face++) {
    c.place(-757, -337, 1.16 + (face * Math.PI) / 2);
    branch(c, 13.72, 78.03, 13.72, -9.32, 6.36, -9.32, 0.178, "#ab5136");
    c.box(0, 77.71, 13.84, 27.92, 0.135, 0.31, "#8b5744");
    c.box(0, 84.85, 2.76, 5.98, 0.47, 0.48, frame);
    branch(c, 2.74, 84.97, 2.79, 1.41, 0.74, 1.33, 0.16, frame);
    branch(c, 0, 85.06, 2.79, 0, 1.71, -2.69, 0.08, frame);
    c.box(0, 77.3, 13.36, 26.61, 0.14, 0.72, sill);
    c.box(12.31, 69.36, 15.73, 7.19, 0.26, 0.33, sill);
    c.box(12.31, 69.15, 15.57, 6.98, 0.16, 0.33, "#995643");
    for (const side of [-1, 1]) {
      c.box(12.31 + side * 2.22, 66.58, 15.31, 0.23, 4.91, 0.21, sill);
      for (let j = 0; j < 4; j++) {
        const x = side * (4.79 + j * 0.84);
        c.box(x, 73.1, 14.29, 0.29, 0.46, 0.77, "#5a5a50");
        c.box(x, 72.62, 14.37, 0.43, 0.15, 0.81, sill);
      }
    }
  }
}

function songen(c: Campus) {
  const outline = map.buildings.find(([id]) => id === 156122776)![2];
  const { x, z } = span(outline);
  c.base = terrainHeight(x, z);
  crown(c);
  const windows = new Glazing(c);
  const warm = new T.Color("#e3b585"),
    cool = new T.Color("#aec8cd");
  for (let face = 0; face < 4; face++) {
    c.place(-757, -337, 1.16 + (face * Math.PI) / 2);
    for (let j = 0; j < 10; j++) {
      const y = 17.76 + 3.86 * j;
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const roll = c.rnd();
          if (roll < 0.79) continue;
          const x = s * (2.16 + i * 1.51);
          windows.pane(x, y, 14.573, 1.24, 2.04, roll > 0.898 ? cool : warm);
        }
        if (c.rnd() > 0.82) windows.pane(s * 12.15, y, 15.794, 0.77, 1.23, warm);
      }
    }
    for (let i = -6; i <= 6; i++) {
      if (c.rnd() > 0.72) windows.pane(i * 1.51, 76.36, 10.68, 0.82, 1.44, warm);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        windows.pane(side * (4.49 + 1.33 * i), 66.45, 14.105, 1.22, 1.57, i % 3 ? warm : cool);
      }
    }
  }
  windows.finish();
  floodlights(c, c.base);
}

export function skyline(c: Campus) {
  sails(c);
  songen(c);

  c.base = undefined;
  c.place();
}
