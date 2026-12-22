/** Emit editable Sculta-Pipe solids in metres. The source of truth for this
 * family is the reviewed survey, not the material reference or generated GLB. */
import {
  localPlan as plan,
  bank,
  terrace,
  linkEdge,
  linkLevel,
  upperEast,
  decks,
  canopyX,
  canopyT,
  canopyLimits,
  crestAt,
  canopy,
  bronzeAt,
  base,
  barrel,
  tip,
  roof,
  inlayTop,
  shaftLevel,
  serviceBands,
  vaultDepth,
  setback,
  wingEdge,
} from "../../frontend-web-ux/src/region/gate-plan";
import { deliver } from "./detail";
import { hallHalf, westEntry } from "../../frontend-web-ux/src/region/gate-axis";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  podiumWings,
  podiumDeck,
  eave,
  gallerySpan,
  galleryEdge,
  galleryBack,
  podiumSpring,
  vaultSteps,
  vaultV,
  vaultY,
} from "../../frontend-web-ux/src/region/gate-podium";
import { gardens } from "../../frontend-web-ux/src/region/gate-gardens";
import { promenade, skylight, arcade } from "../../frontend-web-ux/src/region/gate-shore";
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
  }
  function vault(name: string, stations: number[], passage = false) {
    const rings: [number, number[][]][] = stations.map((u) => {
      const v = galleryEdge(u);
      // The wing starts at the rear face of the tower, the middle
      // section starts above the bridge. Leave daylight over the court.
      const first = passage ? (galleryBack(u) - podiumSpring) / (v - podiumSpring) : 0;
      const n = passage ? 5 : vaultSteps;
      const profile = Array.from({ length: n + 1 }, (_, j) => {
        const t = first + ((1 - first) * j) / n;
        return [-vaultY(t), vaultV(u, t)];
      });
      return [u, [[-eave + 0.1, vaultV(u, first)], ...profile, [-eave + 0.1, v]]];
    });
    s.loft(name + "Vault", rings, 0x928f88, true);
  }
  for (const [index, { ring, street, stations, rear }] of podiumWings.entries()) {
    const name = index ? "south" : "north";
    s.floor(name + "Podium", ring, 0, podiumDeck, 0x485f6b);
    s.floor(name + "Foot", street, podiumDeck, base, 0x415764);
    s.floor(name + "Setback", rear, podiumDeck, eave, 0x465e5e);
    vault(name, stations);
  }
  vault("central", gallerySpan, true);
  const arch = [
    ...band,
    ...mirror(band.slice().reverse()),
    ...mirror(opening),
    ...opening.slice(0, -1).reverse(),
  ];
  s.elevation("reveal", arch, setback - 20.92, setback + 20.92, 0x455b6e);
  // Three connected lofts. The central metallic band narrows around the
  // vault. Only the two corner masts reach the architectural tip height.
  for (const side of [-1, 0, 1]) {
    const inset = side === 0;
    const top = inset ? inlayTop : roof;
    const rings: [number, number[][]][] = [];
    for (let j = 0; j <= 14; j++) {
      const y = barrel + (top - barrel) * Math.sin((j * Math.PI) / 28);
      const half = vaultDepth(y, inset);
      const seam = bronzeAt(y);
      const left = side < 0 ? -wingEdge : side > 0 ? seam : -seam - 0.05;
      const right = side > 0 ? wingEdge : side < 0 ? -seam : seam + 0.05;
      rings.push([
        y,
        [
          [left, setback - half],
          [right, setback - half],
          [right, setback + half],
          [left, setback + half],
        ],
      ]);
    }
    s.loft(
      inset ? "crownInlay" : side > 0 ? "southCrown" : "northCrown",
      rings,
      inset ? 0x637284 : 0x789ab8,
    );
    if (inset) continue;
    const label = side === 1 ? "south" : "north";
    const mast = side * (wingEdge - 0.85);
    s.loft(
      label + "Spire",
      [
        [roof - 0.3, 0.52],
        [roof + 3.2, 0.36],
        [tip, 0.13],
      ].map(([h, r]) => [
        h!,
        Array.from({ length: 8 }, (_, i) => [
          mast + r! * Math.cos((i * Math.PI) / 4),
          setback + r! * Math.sin((i * Math.PI) / 4),
        ]),
      ]),
      0x425462,
    );
  }
  // Curved glazed galleria at the *western* end of the podium. Raised 24 m
  // above grade. Its depth is independently visible in an oblique or top view.
  const ends = [-30.6, ...gallerySpan, 30.6];
  const front = ends.map((u) => [u, galleryEdge(u)]);
  const back = ends.map((u) => [u, galleryBack(u)]).reverse();
  s.floor("passage", [...front, ...back], 24, eave, 0x577381);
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
    for (const [i, course] of serviceBands.entries()) {
      const h = shaftLevel(course);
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
  for (const [i, y] of [24.1, 31.4, eave - 0.4].entries()) {
    const lip = Array.from({ length: 11 }, (_, j) => {
      const u = (j - 5) * 6.1;
      return [u, galleryEdge(u) + 0.57];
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
      return [-setback + 22.78 * Math.cos(a), barrel + (roof - barrel - 0.01) * Math.sin(a)];
    });
    const inner = Array.from({ length: 25 }, (_, i) => {
      const a = ((24 - i) * Math.PI) / 24;
      return [-setback + 22.36 * Math.cos(a), barrel + (roof - barrel - 0.44) * Math.sin(a)];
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
  // Step both wings inwards from the roof of the three-storey base.
  // Separate plates allow edits to one terrace without moving the next.
  for (const { sign, levels } of gardens) {
    const name = sign < 0 ? "northGarden" : "southGarden";
    for (let i = 1; i < levels.length; i++) {
      const { edge, y } = levels[i]!;
      s.floor(name + i, edge, levels[i - 1]!.y, y, i === 4 ? 0x38747a : 0x476368);
    }
  }
  // Built photo pairs (see east.md). The doors are recessed between the
  // curved shopfronts. Upper halls step further back, behind a terrace.
  const a = hallHalf;
  s.floor(
    "atrium",
    [
      ...Array.from({ length: 13 }, (_, j) => {
        const u = (a * (j - 6)) / 6;
        return [u, upperEast(u)];
      }),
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
    const ridge = crestAt(u, east, west);
    const span = Array.from({ length: 13 }, (_, i) => {
      const v = 164 + (34 * i) / 12;
      return [-v, canopy(u, 0.55 + (0.45 * (v - ridge)) / (west - ridge))[1] - 0.26];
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
    if (!v.outline || v.kind === "shore") continue;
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
  // Two separate commercial buildings on the quay and the independent
  // service hall. Higher levels leave the terraces and through path open.
  for (const { key, ring, lo, top, color } of promenade)
    s.floor("shore" + key, ring, lo, top, color);
  s.sheet(
    "shoreArcade",
    arcade.map((row) => row.map((pt) => xyz(...pt))),
    0.16,
    0x619799,
  );
  s.floor("shoreOculus", skylight(9.35), 15.4, 15.76, 0x94a9ad);
  s.loft(
    "shoreLantern",
    [
      [15.76, skylight(3.29)],
      [25.3, skylight(0.84)],
    ],
    0x71b6b3,
  );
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
