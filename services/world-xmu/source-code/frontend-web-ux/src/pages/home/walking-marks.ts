import * as T from "three";
import type { WalkPoint } from "./walking-exit";
import { groundLevel, type Game } from "./game";
import { tunnelFloor, inPassage } from "./relief";

// Only the short stretch the walker can use right now. Each paint stroke
// follows the terrain independently and is occluded by people and vehicles.
const spacing = 3.6;
const count = 5;
const border = new T.Color(0x064450);
const mint = new T.Color(0x60f5df);
const shape = [
  [-0.54, -0.32],
  [0, 0.12],
  [0.54, -0.32],
  [-0.54, -0.04],
  [0, 0.4],
  [0.54, -0.04],
] as const;

// The tip can lie over a different flight with the same plan coordinates.
// Only the surface matters here. Retesting clearances against moving traffic
// or the edge of a rail must never project a mark onto the ground below.
function surfaceAt(game: Game, from: WalkPoint, to: WalkPoint, t: number) {
  const walks = game.walks;
  if (!walks) return;
  const dx = (to.x - from.x) * t,
    dz = (to.z - from.z) * t;
  if ((from.floor ?? 0) === (to.floor ?? 0))
    return walks.sample(from.x + dx, from.z + dz, from.floor);
  let surface = walks.sample(from.x, from.z, from.floor);
  const count = Math.ceil(Math.hypot(dx, dz) / 0.12);
  for (let i = 1; i <= count; i++)
    surface = walks.sample(
      from.x + (dx * i) / count,
      from.z + (dz * i) / count,
      surface?.floor,
      surface?.y,
    );
  return surface;
}

export class WalkingMarks {
  private position = new T.BufferAttribute(new Float32Array(count * 12 * 3), 3);
  private material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    toneMapped: false,
    forceSinglePass: true,
  });
  private geometry = new T.BufferGeometry();
  readonly mesh = new T.Mesh(this.geometry, this.material);
  constructor(scene: T.Scene) {
    const indices: number[] = [];
    const colors: number[] = [];
    for (let i = 0; i < count; i++) {
      for (const color of [border, mint]) {
        const n = colors.length / 3;
        for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
        for (const v of [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]) indices.push(n + v);
      }
    }
    this.position.setUsage(T.DynamicDrawUsage);
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    this.geometry.setIndex(indices);
    this.geometry.setDrawRange(0, 0);
    this.mesh.frustumCulled = false;
    this.mesh.name = "步行导航";
    scene.add(this.mesh);
  }

  draw(game: Game, line: WalkPoint[], start: number, remaining: number) {
    // Anchor the spacing at the destination so the marks stay on the ground
    // while the player moves, including across a change of direction.
    let offset = 1.8 + ((((remaining - 1.8) % spacing) + spacing) % spacing);
    let n = 0;
    let from: WalkPoint = { ...game.subject, floor: game.footSupport?.floor };
    for (let i = start; n < count && i < line.length; i++) {
      const to = line[i]!;
      const dx = to.x - from.x,
        dz = to.z - from.z,
        d = Math.hypot(dx, dz);
      while (n < count && d > 0 && offset <= d) {
        const ux = dx / d,
          uz = dz / d;
        const cx = from.x + ux * offset,
          cz = from.z + uz * offset;
        const tunnel = inPassage(cx, cz) && (game.underground || d > 80);
        // Sample the centre on the travelled storey. An arrow wing can
        // overhang a rail into a stairwell or touch a different landing.
        const support = tunnel ? undefined : surfaceAt(game, from, to, offset / d);
        for (let layer = 0; layer < 2; layer++) {
          const scale = layer === 0 ? 1.24 : 1;
          for (const [k, [side, along]] of shape.entries()) {
            const x = cx + scale * (uz * side + ux * along);
            const z = cz + scale * (uz * along - ux * side);
            const y = tunnel
              ? tunnelFloor
              : support
                ? (game.walks!.sample(x, z, support.floor, support.y)?.y ?? support.y)
                : (game.kerbHeight?.(x, z) ?? groundLevel(x, z));
            this.position.setXYZ(12 * n + layer * 6 + k, x, y + 0.096 + layer * 0.006, z);
          }
        }
        offset += spacing;
        n++;
      }
      offset -= d;
      from = to;
    }
    this.geometry.setDrawRange(0, n * 24);
    this.position.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
