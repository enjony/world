/** Emit editable Sculta-Pipe solids in metres. The source of truth for this
 * family is the reviewed survey, not the material reference or generated GLB. */
import {
  localPlan as plan,
  bank,
  terrace,
  linkEdge,
  linkLevel,
  eastFace,
  decks,
  canopyX,
  canopyT,
  canopyLimits,
  canopy,
  capAt,
  bronzeAt,
  base,
  barrel,
  tip,
  setback,
  wingEdge,
} from "../../frontend-web-ux/src/region/gate-plan";
import { deliver } from "./detail";
import { hallHalf, westEntry } from "../../frontend-web-ux/src/region/gate-axis";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { source, xyz } from "./profiles";

export function gateSource() {
  const s = source();
  const band = plan.seam.filter((p) => p[0]! <= barrel).map(([y, u]) => [u!, y!]);
  const opening = plan.opening.map(([h, u]) => [u!, h!]);
  const mirror = (pts: number[][]) => pts.map(([x, y]) => [-x!, y!]);
  // Each wing and the recessed linking solid carries its own complete profile.
  const shaft = [[wingEdge, base], [wingEdge, barrel], ...band.slice().reverse()];
  for (const side of [-1, 1]) {
    const name = side === 1 ? "south" : "north";
    s.elevation(
      name + "Glass",
      side === 1 ? shaft : mirror(shaft),
      setback - 22.8,
      setback + 22.8,
      0x8daabe,
    );
    const podium = plan.podiums[side < 0 ? 0 : 1]!;
    s.floor(name + "Podium", podium, 0, base, 0x485f6b);
    // The soffit falls towards the west edge of each podium. The light grey
    // vault covers the low western wing, not the space between both wings.
    const vault = Array.from({ length: 15 }, (_, i) => {
      const v = -2.7 + (45.2 * i) / 14;
      return [-v, capAt(v)];
    });
    s.elevation(
      name + "Vault",
      [[2.7, 45.75], ...vault, [-42.5, 45.75]],
      side < 0 ? -91 : 29.7,
      side < 0 ? -30 : 77.45,
      0x85989e,
      true,
    );
  }
  const arch = [
    ...band,
    ...mirror(band.slice().reverse()),
    ...mirror(opening),
    ...opening.slice(0, -1).reverse(),
  ];
  s.elevation("reveal", arch, setback - 20.92, setback + 20.92, 0x455b6e);
  const cap = (w: number, h: number) =>
    Array.from({ length: 31 }, (_, i) => {
      const a = (i * Math.PI) / 30;
      return [-setback + w * Math.cos(a), barrel + h * Math.sin(a)];
    });
  const crownSeam = bronzeAt(barrel);
  s.elevation("southCrown", cap(22.8, tip - barrel), crownSeam, wingEdge, 0x789ab8, true);
  s.elevation("northCrown", cap(22.8, tip - barrel), -wingEdge, -crownSeam, 0x789ab8, true);
  s.elevation("crownInlay", cap(20.92, tip - barrel - 1.85), -crownSeam, crownSeam, 0x556b80, true);
  // Curved glazed galleria at the *western* end of the podium. Raised 24 m
  // above grade. Its depth is independently visible in an oblique or top view.
  const front = Array.from({ length: 11 }, (_, i) => {
    const u = (i - 5) * 6.2;
    return [u, 42.8 - 2.2 * (u / 31) ** 2];
  });
  const back = front.map(([u, v]) => [u!, v! - 11]).reverse();
  s.floor("passage", [...front, ...back], 24, 44.5, 0x577381);
  return s.finish();
}

// The reviewed, guided second plate shows the pale borders against the blue
// outer glass, the dark blue returns and the multi-storey glazed gallery.
// Use it for finishes only. The reveal and deck stay on the calibrated profiles.
export function gateDetails() {
  const s = source();
  const arch = plan.seam.filter((p) => p[0]! <= barrel);
  for (const sign of [-1, 1]) {
    const leaf = sign < 0 ? "north" : "south";
    const outer = arch.map(([y, u]) => [sign * (u! + 0.38), y!]);
    const inner = arch.map(([y, u]) => [sign * (u! - 0.15), y!]).reverse();
    for (const v of [-1, 1]) {
      const name = leaf + (v < 0 ? "Lake" : "City");
      const lip = setback + v * 22.8;
      s.elevation(name + "Rim", [...outer, ...inner], lip - 0.27, lip + 0.27, 0xc1ccd1);
      const r = sign * wingEdge;
      s.elevation(
        name + "Edge",
        [
          [r, base],
          [r + sign * 0.22, base],
          [r + sign * 0.22, barrel],
          [r, barrel],
        ],
        lip - 0.23,
        lip + 0.23,
        0x99b7c4,
      );
    }
    // The narrow tower return has four solid service belts and a rounded
    // glass cap. A light inset panel sits above the side entrance.
    for (const [i, h] of [54.1, 114.9, 175.5, 236.4].entries()) {
      const v = sign * wingEdge;
      s.elevation(
        leaf + "Return" + i,
        [
          [3, h],
          [47.95, h],
          [47.95, h + 3.9],
          [3, h + 3.9],
        ],
        v - 0.155,
        v + 0.155,
        0xb8ac9f,
        true,
      );
    }
  }
  // CVU exterior photographs 84438 / 54935 show the dark overhanging
  // horizontal ledge returning round both corners within the opening. Use
  // one closed, folded section per jamb and one over the crown. Local u is
  // a fraction of the reveal, v is metric depth from its centre. Keep the
  // components separate from the massing used by a distant view.
  s.floor(
    "JambFin",
    [
      [0, -22.41],
      [1, -22.41],
      [1, -20.74],
      [0.25, -20.74],
      [0.25, 20.74],
      [1, 20.74],
      [1, 22.41],
      [0, 22.41],
    ],
    0.09,
    0.83,
    0x1e3144,
  );
  s.floor(
    "ArchFin",
    [
      [-1, 20.72],
      [1, 20.72],
      [1, 22.41],
      [-1, 22.41],
    ],
    0.09,
    0.83,
    0x253b4d,
  );
  // Window surrounds and projecting profile at the two level changes of the
  // recessed west gallery. Keep the ground, and the air above the link, open.
  for (const [i, y] of [24.1, 31.4, 44.1].entries()) {
    const lip = Array.from({ length: 11 }, (_, j) => {
      const u = (j - 5) * 6.1;
      return [u, 43.37 - 2.2 * (u / 31) ** 2];
    });
    s.floor(
      "galleryRim" + i,
      [...lip, ...lip.map(([u, v]) => [u!, v! - 0.93]).reverse()],
      y,
      y + 0.48,
      0xadbbbf,
    );
  }
  // The r2 end elevation resolves the contrast between light transoms and
  // the navy, recessed junctions on the curved north and south ends.
  for (const sign of [-1, 1]) {
    const x = sign * wingEdge;
    const outer = Array.from({ length: 25 }, (_, i) => {
      const a = (i * Math.PI) / 24;
      return [-setback + 22.78 * Math.cos(a), barrel + 20.69 * Math.sin(a)];
    });
    const inner = Array.from({ length: 25 }, (_, i) => {
      const a = ((24 - i) * Math.PI) / 24;
      return [-setback + 22.36 * Math.cos(a), barrel + 20.26 * Math.sin(a)];
    });
    s.elevation(
      sign === 1 ? "southCove" : "northCove",
      [...outer, ...inner],
      x - 0.1,
      x + 0.21,
      0xaec8cd,
      true,
    );
  }
  return s.finish();
}

export function mallSource() {
  const s = source();
  for (const [i, wing] of plan.plaza.entries())
    s.floor("hall" + i, wing, 0, i === 2 ? terrace : 18.5, i === 2 ? 0x425764 : 0x526f76);
  // Built photo pairs (see east.md). The doors are recessed between the
  // curved shopfronts. Upper halls step further back, behind a terrace.
  const a = hallHalf;
  s.floor(
    "atrium",
    [
      [-a, eastFace(-a)],
      [a, eastFace(a)],
      [a, 164],
      [-a, 164],
    ],
    terrace,
    35.3,
    0x3d4f59,
  );
  s.floor(
    "balcony",
    [
      [-a, westEntry - 0.08],
      [a, westEntry - 0.08],
      [a, bank.top],
      [-a, bank.top],
    ],
    terrace - 1.42,
    terrace,
    0x9fa9a6,
  );
  for (const [i, { west, outline, y }] of decks.entries()) {
    s.floor((west ? "returnDeck" : "streetDeck") + i, outline, y, y + 0.74, 0xafafa8);
  }
  // Close the side of the recessed atrium above the last shop level.
  // Each wall follows its own roof section. The overhang is not symmetric.
  for (const side of [-1, 1]) {
    const u = side * hallHalf;
    const [east, west] = canopyLimits(u);
    const span = Array.from({ length: 13 }, (_, i) => {
      const v = 164 + (34 * i) / 12;
      return [-v, canopy(u, (v - east) / (west - east))[1] - 0.26];
    });
    s.elevation(
      side < 0 ? "northReturn" : "southReturn",
      [[-164, 18.4], ...span, [-198, 18.4]],
      u + (side < 0 ? -0.44 : 0.04),
      u + (side < 0 ? -0.04 : 0.44),
      0x334751,
      true,
    );
  }
  // The bank of three escalators is an exterior landmark only. Its bed and
  // footprint share their endpoints with the handrails and ground collision.
  s.elevation(
    "escalator",
    [
      [-bank.top, terrace],
      [-bank.foot, 0.16],
      [-bank.foot, 0],
      [-(bank.foot - 2.1), 0],
      [-bank.top, terrace - 1.38],
    ],
    bank.left,
    bank.right,
    0x4c5556,
    true,
  );
  for (const v of plan.volumes) {
    if (!v.outline) continue;
    const { kind, way, outline, height } = v;
    const top = height ?? (kind === "gallery" ? 14.4 : kind === "base" ? 20 : 8);
    s.floor(
      "w" + way,
      outline,
      kind === "gallery" ? 9.4 : 0,
      top,
      kind === "tower" ? 0x4b7485 : 0x676e70,
    );
  }
  for (const i of [0, 1, 2]) {
    const q = Array.from({ length: 9 }, (_, j) => {
      const u = ((j - 4) * a) / 4;
      return [u, linkEdge(i, u)];
    });
    s.floor(
      "link" + i,
      [...q, [a, 163.95], [-a, 163.95]],
      linkLevel(i),
      linkLevel(i) + 5.97,
      0x655a55,
    );
  }
  return s.finish();
}

export function roofSource() {
  const s = source();
  s.sheet(
    "wing",
    canopyX.map((u) => canopyT.map((t) => xyz(...canopy(u, t)))),
    0.28,
    0x789b9f,
  );
  return s.finish();
}
export const gateRecipes = {
  orient: gateSource,
  "gate-trim": gateDetails,
  plaza: mallSource,
  wing: roofSource,
};
export async function makeGate(dest: string) {
  const output = [];
  for (const [name, f] of Object.entries(gateRecipes)) {
    const report = await deliver(name, f(), dest);
    output.push(report);
    console.log(report.key, report.parts, report.triangles, report.length);
  }
  await writeFile(resolve(dest, "audit.json"), JSON.stringify(output, null, 2) + "\n");
}
if (import.meta.main) {
  if (!Bun.argv[2]) throw Error("Use orient.ts <offline output directory>");
  await makeGate(Bun.argv[2]);
}
