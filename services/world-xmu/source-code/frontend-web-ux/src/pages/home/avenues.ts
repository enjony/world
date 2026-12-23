import { campusPaving } from "./campus-paving";
import { westSquare, southSquare } from "./science-plan";
import { platforms } from "./transit-stops";
import { distantShapes } from "./detail-shapes";
import * as T from "three";
import { Campus, post, disk } from "./campus";
import { canopy } from "./plants";
import { inside, map, span, furong, furongIslands, underBridge, type Outline } from "./geography";
import { segments } from "./terrain";
import { graded, terrainHeight } from "./relief";
import { crossesRoad } from "./paving";
import { inGateApproach } from "./gate-clearance";

const covers = new T.CylinderGeometry(0.32, 0.32, 0.012, 28);
const tuft = new T.BufferGeometry();
const blades: number[] = [];
for (let j = 0; j < 52; j++) {
  const theta = j * 2.39996,
    radius = 0.61 * Math.sqrt(j / 52);
  const x = Math.cos(theta) * radius,
    z = Math.sin(theta) * radius;
  const h = 0.17 + 0.108 * Math.sin(j * 4.522);
  blades.push(x - 0.017, 0, z - 0.012, x + 0.017, 0, z + 0.012, x + z * 0.19, h, z + x * 0.19);
  blades.push(x + 0.017, 0, z + 0.012, x - 0.017, 0, z - 0.012, x + z * 0.19, h, z + x * 0.19);
}
tuft.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
tuft.computeVertexNormals();
// Preserve the verge silhouette with a few wider blades at distance.
const clump = new T.BufferGeometry();
const tips: number[] = [];
for (let i = 0; i < 8; i++) {
  const a = i * 2.4,
    x = Math.cos(a) * 0.4,
    z = Math.sin(a) * 0.4;
  const u = [x - 0.095, 0, z + 0.054],
    v = [x + 0.095, 0, z - 0.054];
  const w = [x + z * 0.19, 0.21, z + x * 0.19];
  tips.push(...u, ...v, ...w, ...v, ...u, ...w);
}
clump.setAttribute("position", new T.Float32BufferAttribute(tips, 3));
clump.computeVertexNormals();
distantShapes.set(tuft, clump);

// Leave the shoulder open for each waiting area. The small patch of
// kerbside planting uses physical meshes independent of the lawn shader.
// Use only the anchors while the district loads, not the routes or fleet.
const stops = Object.values(platforms);
function waitingArea(x: number, z: number) {
  return stops.some(([, , u, v, offset]) => (u - x) ** 2 + (v - z) ** 2 < (offset > 0 ? 110 : 34));
}
function verge(c: Campus, length: number, w: number, road: number) {
  const court = road === 152570698 ? westSquare : road === 152570675 ? southSquare : undefined;
  const entrance = (at: { x: number; z: number }) => court && inside(court, at.x, at.z);
  for (const s of [-1, 1]) {
    const border = s * (w * 0.5 + 0.06);
    const step = length / Math.ceil(length / 2.16);
    for (let u = 0.5 * step; u < length; u += step) {
      const x = u - length / 2;
      const at = c.project(x, border);
      if (!entrance(at) && !crossesRoad(at.x, at.z, road, 1.1))
        c.box(x, 0.046, border, step - 0.023, 0.122, 0.158, u % 3 > 2 ? "#ada596" : "#bcb2a5");
      if (u % 4 >= 2 || Math.hypot(c.ox + 1179, c.oz + 317) <= 49) continue;
      const z = border + s * (1.48 + 0.39 * c.rnd());
      const h = 0.59 + c.rnd() * 0.39;
      const plant = c.project(x, z);
      if (
        !entrance(plant) &&
        !crossesRoad(plant.x, plant.z, road, 1.6) &&
        !inGateApproach(plant, 0.7) &&
        !waitingArea(plant.x, plant.z)
      )
        c.add(tuft, x, -0.061, z, 1.54, h, 1.41, "#62702f", u);
    }
    for (let i = 4; i < length; i += 19) {
      const x = i - length / 2;
      c.box(x, 0.009, border - s * 0.248, 0.62, 0.011, 0.297, "#3f3d37");
      for (let j = -3; j <= 3; j++)
        c.box(x + j * 0.076, 0.016, border - s * 0.248, 0.041, 0.005, 0.244, "#878681");
    }
  }
  if (length < 23) return;
  c.add(covers, 0, 0.007, -1.47, 1, 1, 1, "#373a38");
  for (let i = -3; i <= 3; i++)
    c.box(i * 0.065, 0.013, -1.47, 0.031, 0.003, 0.512 - i * i * 0.015, "#676966");
}

function athletics(c: Campus) {
  // Match scenery.track for each outline. Using the other field's angle
  // put the goal nets across the sidelines and a floodlight in lane three.
  for (const [id, outline] of map.fields) {
    if (id !== 1485932619 && id !== 1485989280) continue;
    const { x, z } = span(outline);
    const north = x < -900;
    c.place(x, z, north ? 1.12 : -0.19);
    const w = north ? 40 : 51;
    for (let j = 0; j < 52; j++) {
      const a = (j * Math.PI) / 26;
      c.box(Math.sin(a) * 9.14, 0.052, Math.cos(a) * 9.14, 1.133, 0.019, 0.113, "#f6f3df", a);
    }
    for (const s of [-1, 1]) {
      c.box(s * (w - 16.45), 0.053, 0, 0.12, 0.016, 40.32, "#f1ead6");
      c.box(s * (w - 5.51), 0.053, 0, 0.12, 0.016, 18.33, "#f1ead6");
      for (const side of [-1, 1]) {
        c.box(s * (w - 8.19), 0.052, side * 20.13, 16.55, 0.016, 0.12, "#f1ead6");
        c.box(s * (w - 2.75), 0.052, side * 9.153, 5.55, 0.016, 0.11, "#f1ead6");
      }
      if (north) c.box(s * w, 0.052, 0, 0.12, 0.016, 61, "#f1ead6");
      net(c, s * w, s, north);
      bleachers(c, s, north);
    }
  }
  c.place();
}
// On Shangxian the goal frame is already part of scenery.pitch.
function net(c: Campus, x: number, s: number, north: boolean) {
  for (const side of [-1, 1]) {
    if (north) c.add(post, x, 1.243, side * 3.7, 0.062, 2.46, 0.062, "#fffde2");
    c.box(x + s * 0.98, 1.23, side * 3.71, 0.072, 3.1, 0.072, "#ede9dc", 0, s * 0.675);
  }
  if (north) c.box(x, 2.45, 0, 0.116, 0.122, 7.51, "#fffde2");
  for (let i = -17; i <= 17; i++)
    c.box(x + s * 0.96, 1.22, i * 0.213, 0.014, 3.09, 0.014, "#d4d3bb", 0, s * 0.675);
  for (let i = 0; i <= 12; i++)
    c.box(x + s * (1.94 - i * 0.16), 0.051 + 0.2 * i, 0, 0.017, 0.017, 7.32, "#bdbca6");
}
function bleachers(c: Campus, s: number, north: boolean) {
  // Stay between the home straight and the first row as it starts to bend.
  const homeStraight = !north && s < 0;
  const z = s * (north ? 38.88 : homeStraight ? 41.64 : 42.45);
  if (north || s > 0) {
    for (let j = -12; j <= 12; j++) c.add(post, j * 3.6, 1.16, z, 0.038, 2.32, 0.038, "#3d685c");
    for (const h of [0.43, 1.22, 2.23]) c.box(0, h, z, 86.5, 0.04, 0.047, "#40594e");
  }
  for (const end of [-1, 1]) {
    const x = end * (north ? 49 : homeStraight ? 56 : 64);
    c.add(post, x, 9.5, z, 0.139, 19, 0.139, "#737b80");
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 2; j++) {
        c.box(x + i * 0.63 - 1.26, 18.8 + j * 0.62, z, 0.59, 0.56, 0.24, "#383c3c");
        c.box(
          x + i * 0.63 - 1.26,
          18.8 + j * 0.62,
          z - s * 0.154,
          0.52,
          0.46,
          0.102,
          "#f4f4df",
          0,
          0,
          -s * 0.36,
        );
      }
    }
  }
}
function promenade(c: Campus) {
  // The field faces the tree belt and the elevated seafront expressway.
  c.place(-730, 199, -0.144);
  for (let i = -12; i <= 12; i++) {
    const x = i * 9;
    c.add(post, x, 2.4, 0, 0.26, 4.81, 0.26, "#503728");
    for (let j = 0; j < 8; j++)
      c.add(
        canopy,
        x + 2.8 * Math.sin(j * 2.4),
        5.1 + c.rnd() * 2,
        2.7 * Math.cos(j * 2.4),
        9.4,
        7.74,
        1,
        "#6b8658",
        j * 2.41,
        0,
        j * 0.2,
      );
  }
  c.place();
}

function busStop(c: Campus, x: number, z: number, angle: number) {
  c.lot = "公交候车亭";
  c.place(x, z, angle);
  for (const s of [-1, 1]) {
    c.add(post, s * 3, 1.52, 0, 0.089, 3.04, 0.089, "#343c45");
    c.box(s * 1.67, 1.64, 0, 2.76, 1.93, 0.109, "#658890");
    c.box(s * 1.68, 0.61, 1.06, 2.41, 0.107, 0.53, "#906749");
    for (const a of [-1, 1]) c.box(s * 1.68 + a * 0.83, 0.29, 1.06, 0.069, 0.58, 0.48, "#535753");
  }
  c.box(0, 3.12, 0.97, 7.86, 0.24, 2.79, "#405852", 0, 0, -0.079);
  c.sign("厦 门 大 学", 0, 2.81, 0.16, 3.41, 0.51, "#214933", "#faf4eb");
  c.place();
  c.lot = "";
}
export function avenues(c: Campus) {
  if (!c.scene.userData.recordLot) campusPaving(c);
  for (const [id, w, bridge, path] of map.roads) {
    if (bridge || w < 8 || graded.has(id) || id === 151338217) continue;
    segments(path, (x, z, len, a) => {
      if (len < 8) return;
      c.place(x, z, a);
      if (c.high) verge(c, len, w, id);
      if (x < -1160 || id === 183328694) streetTrees(c, len, w, id);
      c.place();
    });
  }
  if (!c.high) return;
  athletics(c);
  promenade(c);
  busStop(c, -1278, -115, -1.08);
  seaside(c);
  plazaGarden(c);
  waterline(c);
}
function streetTrees(c: Campus, len: number, w: number, id: number) {
  for (const s of [-1, 1]) {
    for (let j = 6; j < len; j += 11.68) {
      const x = j - len / 2,
        z = s * (w / 2 + 2.82);
      const at = c.project(x, z);
      if (c.game.solid(at.x, at.z, 2.5)) continue;
      if (Math.hypot(at.x + 1174, at.z + 315) < 31 || Math.hypot(at.x + 1211, at.z + 85) < 36)
        continue;
      if (Math.hypot(at.x + 283, at.z - 155) < 22) continue;
      // Sample before culling so the rest of campus keeps the same seed.
      const heights = Array.from({ length: 8 }, () => 4.65 + c.rnd() * 1.82);
      // A tree eight metres from one centreline can be in the other
      // carriageway on a divided road. Test the lamp position as well.
      const light = c.project(x + 4, z);
      const honeyTurn = id === 436816940 && Math.hypot(at.x + 1776.4, at.z + 626.4) < 11;
      if (
        honeyTurn ||
        inGateApproach(at, 2) ||
        crossesRoad(at.x, at.z, id, 0.7) ||
        crossesRoad(light.x, light.z, id, 0.32)
      )
        continue;
      // Keep the trunk, crown and lamp clear of pedestrian decks. A tall
      // viaduct can still have an avenue running underneath it.
      const decks = c.game.bridges;
      if (
        decks &&
        (decks.blocked(at.x, at.z, -Infinity, terrainHeight(at.x, at.z) + 9.2) ||
          decks.blocked(light.x, light.z, -Infinity, terrainHeight(light.x, light.z) + 8.2))
      )
        continue;
      // The inland avenue passes below the two main decks and the northern
      // approach. Check the crown and neighbouring light, not only the trunk.
      if (
        !c.scene.userData.recordLot &&
        at.x > -490 &&
        at.x < -340 &&
        at.z > 140 &&
        at.z < 184 &&
        (underBridge(at.x, at.z) ||
          underBridge(at.x, at.z - 4) ||
          underBridge(at.x, at.z + 4) ||
          underBridge(at.x - 4, at.z) ||
          underBridge(at.x + 4, at.z))
      )
        continue;
      c.solid(x, z, 0.42, 0.42, 4.56);
      c.support(x, 2.28, z, 0.21, 4.56, 0.21, "#58483a", 0, post);
      for (const [k, height] of heights.entries()) {
        const a = 2.4 * k + j;
        c.add(
          canopy,
          x + 1.75 * Math.cos(a),
          height,
          z + 1.75 * Math.sin(a),
          6.34,
          5.42,
          1,
          "#7a9057",
          a,
          0,
          Math.sin(a),
        );
      }
      c.add(disk, x, 0.053, z, 0.744, 0.139, 0.746, "#767256");
      if (c.high && j % 3 > 1.6) {
        c.add(post, x + 4, 4, z, 0.112, 8, 0.112, "#616867");
        c.box(x + 4, 8, z - s * 1.12, 0.128, 0.113, 2.76, "#60686a");
        c.box(x + 4, 7.91, z - s * 2.36, 0.483, 0.134, 1.03, "#b9c3cb");
      }
    }
  }
}

function seaside(c: Campus) {
  c.place(-232, 232, -0.412);
  for (let j = 0; j < 40; j++) {
    const x = 5.4 * j - 14;
    if (j % 9 === 1) continue;
    c.add(post, x, 0.633, 7.56, 0.064, 1.244, 0.064, "#747b81");
    for (const y of [0.292, 0.855, 1.215]) c.box(x + 2.71, y, 7.56, 5.48, 0.051, 0.051, "#71767b");
    for (let k = 1; k < 14; k++)
      c.add(post, x + k * 0.387, 0.73, 7.56, 0.019, 0.88, 0.019, "#ced3d1");
  }
  for (const j of [13, 57, 133]) {
    for (const s of [-1, 1]) c.add(post, j + s * 1.91, 2.44, 3, 0.068, 4.87, 0.068, "#697587");
    c.box(j, 4.28, 3, 5.64, 2.65, 0.127, "#f5f7ec");
    for (let i = 0; i < 3; i++) {
      const text = ["↑   环岛南路", "←   厦门大学", "→   白城沙滩"][i]!;
      c.sign(text, j, 5.12 - i * 0.84, 2.923, 5.52, 0.794, "#2453a0", "#f9fcff", Math.PI);
    }
  }
  c.place();
}
function plazaGarden(c: Campus) {
  c.place(-492, -141, 0.25);
  for (const s of [-1, 1]) {
    const x = 17.54 * s;
    for (let j = 0; j < 23; j++)
      c.add(canopy, x + Math.sin(j), 0.71, 11 - j * 0.829, 3.32, 2.07, 1, "#758948", j * 1.4);
    for (const z of [-7.3, 6.1, 11.92]) {
      const px = x + (z < 0 ? s * 1.7 : 0) + (s > 0 ? 7.84 : 0);
      const at = c.project(px, z);
      if (!c.game.solid(at.x, at.z, 1.56))
        c.tree(px, z, false, s > 0 ? 1.63 : z > 10 ? 1.96 : 1.76);
    }
  }
  c.place();
}

// Low coping stones, grasses and intermittent stands of rushes follow the actual lake edge.
// Leave open water in front of the swans and clear sightlines across to Song'en.
function waterline(c: Campus) {
  shore(c, furong);
  // Keep the original random stream for the rest of campus.
  const seed = c.seed;
  for (const ring of furongIslands) shore(c, ring);
  c.seed = seed;
}
function shore(c: Campus, ring: Outline) {
  segments([...ring, ring[0]!], (cx, cz, length, angle) => {
    c.place(cx, cz, angle);
    const pieces = Math.ceil(length / 1.23);
    const step = length / pieces;
    for (let i = 0; i < pieces; i++) {
      const u = (i + 0.5) * step - length / 2;
      const at = c.project(u, 0);
      const near = Math.hypot(at.x + 545, at.z + 247);
      const height = 0.095 + c.rnd() * 0.048;
      c.box(u, 0.022, 0, step - 0.012, height, 0.398, c.rnd() < 0.49 ? "#807765" : "#99947d");
      const patch = Math.sin(at.x * 0.54 + at.z * 0.37) + 0.7 * Math.cos(at.z * 0.65);
      if (near < 4.3 || patch < -0.38) continue;
      const green = patch > 0.4 ? "#627736" : "#8c994d";
      c.add(tuft, u, -0.046, -0.47, 1.46, 0.68 + c.rnd() * 0.85, 1, green, c.rnd() * 6);
      if (patch > 0.54) {
        c.add(tuft, u, -0.017, 0.27, 1.09, 1.44 + c.rnd() * 1.63, 1, green, c.rnd() * 6);
        c.add(tuft, u - 0.28, -0.015, 0.32, 0.91, 1.18 + c.rnd() * 0.7, 1, "#8b883f", c.rnd() * 6);
      }
    }
    c.place();
  });
}
