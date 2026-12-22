import * as T from "three";
import { groundLevel, type Game } from "./game";
import { tunnelFloor } from "./relief";
import { type Course, line } from "./trial-courses";
import { cleanWidth, type TrialRun } from "./trial-run";

// Event equipment is one vertex-coloured mesh per gate. Nothing enters
// the surveyed collision, roof, shadow or map layers.
type Vertex = [number, number, number];
const ink = "#0a3944",
  foam = "#fff8df",
  mint = "#47f7d1",
  gold = "#ffb134";
function marker(width: number, fly: boolean, finish: boolean, parking: boolean) {
  const positions: number[] = [],
    colors: number[] = [];
  const accent = finish ? gold : mint;
  const paint = new T.Color();
  function patch(tint: string, a: Vertex, b: Vertex, c: Vertex, d: Vertex = c) {
    paint.set(tint);
    for (const point of [a, b, c, c, d, a]) {
      positions.push(...point);
      colors.push(paint.r, paint.g, paint.b);
    }
  }
  if (fly) {
    // Broken elliptical bands and swept wing tips frame the open sky.
    const arc = (t: number, r: number, z: number): Vertex => [
      Math.cos(t) * width * r,
      Math.sin(t) * 9 * r,
      z,
    ];
    for (let i = 0; i < 96; i++) {
      const a = (i * Math.PI) / 48,
        b = ((i + 1) * Math.PI) / 48;
      if (i % 24 === 0 || i % 24 === 23) continue;
      patch(ink, arc(a, 1.0, 0), arc(a, 1.092, 0), arc(b, 1.092, 0), arc(b, 1, 0));
      patch(
        i % 24 < 5 ? foam : accent,
        arc(a, 1.013, 0.03),
        arc(a, 1.073, 0.03),
        arc(b, 1.073, 0.03),
        arc(b, 1.013, 0.03),
      );
      patch(accent, arc(a, 1, 0), arc(a, 1, -1.1), arc(b, 1, -1.1), arc(b, 1, 0));
    }
    // Four small brackets outline the full-credit ellipse. Its middle
    // stays open so the next wind gate remains visible through it.
    for (let i = 0; i < 96; i++) {
      if ((i + 4) % 24 >= 8) continue;
      const a = (i * Math.PI) / 48,
        b = ((i + 1) * Math.PI) / 48;
      patch(
        foam,
        arc(a, cleanWidth, 0.06),
        arc(a, cleanWidth + 0.018, 0.06),
        arc(b, cleanWidth + 0.018, 0.06),
        arc(b, cleanWidth, 0.06),
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      patch(
        foam,
        arc(a - 0.08, 1.08, 0.1),
        arc(a, 0.82, 0.1),
        arc(a + 0.08, 1.08, 0.1),
        arc(a, 1.03, 0.1),
      );
      patch(
        accent,
        arc(a - 0.085, 1.13, 0),
        arc(a, 1.08, 0),
        arc(a + 0.085, 1.13, 0),
        arc(a, 1.32, 0),
      );
    }
  } else {
    function strip(x: number, u: number, z: number, v: number, c: string, y = 0.072) {
      patch(c, [x, y, z], [u, y, z], [u, y, v], [x, y, v]);
    }
    for (const s of [-1, 1]) {
      const pos = (u: number, y: number, z = 0): Vertex => [s * (width + u), y, z];
      // A narrow race pennant, with a shaded fold and two white chevrons.
      patch(ink, pos(-0.04, 0), pos(0.055, 0), pos(0.055, 2.92), pos(-0.04, 2.92));
      patch(ink, pos(0, 0.42), pos(0.48, 0.71, -0.07), pos(0.48, 2.68, -0.15), pos(0, 2.93));
      patch(
        accent,
        pos(0.055, 0.55, 0.02),
        pos(0.43, 0.79, -0.04),
        pos(0.43, 2.64, -0.12),
        pos(0.055, 2.82, 0.02),
      );
      patch(
        foam,
        pos(0.06, 0.55, 0.04),
        pos(0.23, 0.65, 0.01),
        pos(0.43, 2.65, -0.1),
        pos(0.37, 2.69, -0.07),
      );
      for (const h of [1.4, 1.88]) {
        patch(
          ink,
          pos(0.39, h, 0.06),
          pos(0.05, h + 0.2, 0.06),
          pos(0.05, h + 0.33, 0.06),
          pos(0.39, h + 0.14, 0.06),
        );
        patch(
          ink,
          pos(0.05, h + 0.2, 0.06),
          pos(0.39, h + 0.4, 0.06),
          pos(0.39, h + 0.54, 0.06),
          pos(0.05, h + 0.33, 0.06),
        );
      }
      // The tip sits on the scoring plane, so the apparent width is honest.
      patch(accent, pos(0, 0.14, 0.04), pos(0, 0.54, 0.04), pos(-0.25, 0.34, 0.04));
      strip(
        s * (width - 0.09),
        s * (width + 0.09),
        parking ? -4.2 : -0.45,
        parking ? 4.2 : 0.55,
        accent,
      );
      if (parking) strip(-width, width, 4.2 * s, 4.04 * s, gold);
    }
    strip(-width, width, -0.18, 0.18, accent);
    // White marks span the clean scoring zone, including the stopping
    // depth of the car. The event equipment has no collision footprint.
    const center = width * cleanWidth;
    for (const s of [-1, 1]) {
      const long = parking ? 4.2 * cleanWidth : 0.51;
      strip(s * center, s * (center - 0.095), -long, long, foam, 0.095);
      strip(-center, center, long * s, (long - 0.1) * s, foam, 0.095);
    }
    const unit = width / 10;
    if (finish && !parking) {
      for (let i = -10; i < 10; i++)
        for (let row = 0; row < 2; row++)
          strip(
            unit * i,
            unit * (i + 1),
            unit * (row - 1),
            unit * row,
            (i + row) % 2 ? ink : foam,
            0.082,
          );
    } else {
      for (const s of [-1, 1]) {
        patch(
          foam,
          [0, 0.08, -0.07],
          [s * 0.57, 0.08, 0.4],
          [s * 0.57, 0.08, 0.62],
          [0, 0.08, 0.15],
        );
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

export class TrialGates {
  private readonly root = new T.Group();
  private readonly flags: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
  private readonly materials = [1, 0.46].map(
    (opacity) =>
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        toneMapped: false,
        transparent: opacity < 1,
        depthWrite: opacity === 1,
        opacity,
        forceSinglePass: true,
      }),
  );
  private readonly shapes: T.BufferGeometry[] = [];
  private readonly trace: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private age = 1;
  private last = 0;
  private previous = 0;
  constructor(scene: T.Scene, game: Game, c: Course) {
    const flying = c.id === "flight";
    this.shapes = [
      marker(c.width, flying, false, false),
      marker(c.width, flying, true, c.id === "drive"),
    ];
    for (const [i, p] of c.gates.entries()) {
      const n = line(c, i);
      const y =
        p.altitude ??
        (c.id === "tunnel" ? tunnelFloor : (game.kerbHeight?.(p.x, p.z) ?? groundLevel(p.x, p.z)));
      const mesh = new T.Mesh(this.shapes[i === c.gates.length - 1 ? 1 : 0]!, this.materials[0]!);
      mesh.position.set(p.x, y, p.z);
      mesh.rotation.y = -Math.atan2(n.x, -n.z);
      this.root.add(mesh);
      this.flags.push(mesh);
    }
    // A passing gate leaves a short expanding, fading afterimage.
    this.trace = new T.Mesh(this.shapes[0]!, this.materials[1]!.clone());
    this.trace.visible = false;
    this.root.add(this.trace);
    this.root.name = "厦园挑战";
    scene.add(this.root);
  }
  draw(run: TrialRun, t: number) {
    const dt = Math.min(0.08, t - this.previous);
    this.previous = t;
    if (this.last !== run.index) {
      const passed = this.flags[this.last];
      if (passed) {
        this.trace.position.copy(passed.position);
        this.trace.geometry = passed.geometry;
        this.trace.rotation.copy(passed.rotation);
        this.age = 0;
      }
      this.last = run.index;
    }
    this.age += dt;
    this.trace.visible = this.age < 0.48;
    if (this.trace.visible) {
      const blend = this.age / 0.48;
      this.trace.scale.set(1 + blend * 0.32, 1 + blend * 0.22, 1);
      this.trace.material.opacity = 0.91 * (1 - blend) ** 2;
    }
    for (let i = 0; i < this.flags.length; i++) {
      const mesh = this.flags[i]!;
      mesh.visible = i === run.index || i === run.index + 1;
      mesh.material = this.materials[i === run.index ? 0 : 1]!;
    }
  }
  dispose() {
    this.root.removeFromParent();
    this.trace.material.dispose();
    for (const item of [...this.materials, ...this.shapes]) item.dispose();
  }
}
