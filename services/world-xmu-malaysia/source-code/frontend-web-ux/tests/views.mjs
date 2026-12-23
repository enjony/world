// Inspect the source geometry at fixed eye positions. Does not need a user save.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
const root = fileURLToPath(new URL("../../../", import.meta.url));
if (!process.argv[2]) throw Error("Set a private photo report directory");
const output = resolve(process.argv[2]);
const select = process.argv.slice(3);
const timing = select.includes("timing");
const routes = select.includes("routes");
const westView = {
  eye: { x: 0, y: 1.69, z: -6.62, yaw: Math.PI / 2, pitch: 0, door: 1 },
  hfov: 84,
  rays: [
    [0.5, 0.5],
    [0.52, 0.52],
    [0.05, 0.45],
    [0.31, 0.29],
    [0.67, 0.37],
    [0.52, 0.61],
    [0.55, 0.53],
    [0.53, 0.44],
  ],
};
const samples = [
  ["gallery-west", westView],
  ["gallery-east", { ...westView, eye: { ...westView.eye, yaw: -Math.PI / 2 } }],
  ...[
    ["clay", 3],
    ["albedo", 1],
    ["direct", 2],
    ["raw", 7],
    ["shadow", 4],
    ["linear", 5],
    ["occlusion", 6],
  ].map(([name, layer]) => ["gallery-" + name, { ...westView, layer }]),
  ["gallery-shift", { ...westView, layer: 7, shift: 0.3 }],
  ...[
    ["return", -18.04, -6.62, -90, 0],
    ["look", 10.35, -5.68, -137, -0.09],
    ["approach", -2.79, -6.35, 57, 0],
    ["day", -4.82, -6.72, 114, 0.03],
    ["night", 7.85, -7.17, -93, -0.11, 1],
    ["reverse", 13.28, -5.87, 63, -0.06],
    ["threshold", 18.9, -6.65, -90, 0.07],
    ["centre", 0, -6.46, 178, 0],
    ["block", 13.25, -5.63, 178, -0.01],
    ["wide", -0.03, -4.52, -52, 0],
    ["corner", -29, -6.64, -93, 0.01],
    ["forecourt", -9.52, 17.25, 23, 0.064],
    ["outer", 27, 5.5, 19, 0.175],
    ["pass", 22.44, -2.72, 32, 0.057],
    ["overhead", 32.14, -1.86, 47, 0.78],
    ["rake", -19.32, -4.06, -92, 0.01],
  ].map(([name, x, z, a, pitch, dark]) => [
    "gallery-" + name,
    { eye: { x, y: 1.69, z, yaw: (a * Math.PI) / 180, pitch, door: 1 }, hfov: 84, dark },
  ]),
  // At the ends of the passage the transom and the underside of the
  // suspended ceiling are visible at a grazing angle in the same frame.
  ...[-1, 1].flatMap((sign) =>
    [
      ["", 0, 0, 0],
      ["-raw", 7, 0, 0],
      ["-shift", 7, 0.3, 0],
      ["-clay", 3, 0, 0],
      ["-night", 0, 0, 1],
    ].map(([suffix, layer, shift, dark]) => [
      "gallery-head-" + (sign < 0 ? "west" : "east") + suffix,
      {
        eye: {
          x: sign * 19.4,
          y: 1.69,
          z: -7.84,
          yaw: Math.atan2(sign * 19.4, -1.22),
          pitch: 0.14,
          door: 1,
        },
        layer,
        shift,
        dark,
      },
    ]),
  ),
  ["gallery-side-clay", { eye: { x: 24.72, y: 1.7, z: -6.61, yaw: 1.54, pitch: 0.19 }, layer: 3 }],

  ...["field", "court", "track"].flatMap((markings) =>
    [0, 0.3].map((shift) => [
      markings + "-paint" + (shift ? "-shift" : ""),
      { markings, shift, hfov: 90 },
    ]),
  ),
  // The diamonds end at the ribbed landing in panorama 6. Inspect the
  // court at eye height, then look straight down on both ground meshes.
  [
    "A3-approach",
    { eye: { x: -0.52, y: 1.4, z: 41.02, yaw: 0, pitch: (-11 * Math.PI) / 180 }, hfov: 103 },
  ],
  ...[
    ["A3-paving", 38.4, 0],
    ["A3-landing", 42.1, 0],
    ["A3-landing-shift", 42.1, 0.3],
  ].map(([name, z, shift]) => [
    name,
    { eye: { x: 0, y: 1.69, z, yaw: 0, pitch: -Math.PI / 2 }, hfov: 90, rays: [[0.5, 0.5]], shift },
  ]),
  // Look squarely at the two light spandrels above the entrance.
  ["A3-curtain", { eye: { x: 0, y: 24.62, z: 13.12, yaw: 0, pitch: 0 }, hfov: 61 }],
  [
    "A3-curtain-side",
    {
      eye: { x: 2.8, y: 25.32, z: 3.26, yaw: (23 * Math.PI) / 180, pitch: 0 },
      hfov: 84,
      dark: 1,
    },
  ],
  // Panorama 6 across the plaza. Aim at the middle of the four stone panels.
  [
    "A3-letters",
    {
      eye: { x: 0, y: 1.69, z: 22, pitch: Math.atan2(7.89, 21.182), yaw: 0 },
      hfov: 80,
    },
  ],
  ["A3-edge", { eye: { x: 4.5, y: 9.62, z: 2.95, yaw: (62 * Math.PI) / 180, pitch: 0 }, hfov: 89 }],
  [
    "A3-underside",
    { eye: { x: -0.52, y: 1.69, z: 5.32, yaw: 0, pitch: Math.PI / 3 }, hfov: 61, dark: 1 },
  ],
  // Match the apparent height of the entrance glazing in panorama 7.
  // Use the same horizontal FOV for the centre crop on a phone.
  ["A3-reception", { eye: { x: 0, y: 1.51, z: -3.24, yaw: 0, pitch: 0, door: 1 }, hfov: 116.5 }],
  ["A3-pulls", { eye: { x: 0, y: 1.74, z: -7.74, yaw: 0.11, pitch: -0.075, door: 1 }, hfov: 89 }],
  [
    "A3-terminals",
    { eye: { x: -4.12, y: 1.64, z: -7.1, yaw: 0.06, pitch: -0.089, door: 1 }, hfov: 71 },
  ],
  [
    "A3-seats",
    { eye: { x: 3.91, y: 1.64, z: -7.32, yaw: -0.073, pitch: -0.169, door: 1 }, hfov: 74 },
  ],
  // Keep the pale sky behind both crowns. Inspect the canvas directly
  // so neither the desktop ambient pass nor a page background hides holes.
  ["palm-fans", { code: "activity", layer: 7 }],
  ["palm-fans-shift", { code: "activity", layer: 7, shift: 0.3 }],
  ["gate", { code: "gate" }],
  ["gate-shadow", { code: "gate", layer: 4 }],
  ["statue", { code: "statue" }],
  [
    "A3",
    {
      code: "A3",
      rays: [
        [0.5, 0.48],
        [0.5, 0.79],
        [0.342, 0.42],
        [0.52, 0.18],
      ],
    },
  ],
  // Aligned to the entry in panorama 6. FOV is horizontal, in degrees.
  [
    "A3-tour",
    {
      eye: { x: -0.52, y: 1.4, z: 41.02, pitch: 0.2733, yaw: 0.00086 },
      hfov: 103,
      rays: [
        [0.5, 0.22],
        [0.54, 0.65],
        [0.505, 0.696],
        [0.354, 0.337],
        [0.476, 0.456],
        [0.581, 0.28],
        [0.371, 0.69],
        [0.642, 0.801],
        [0.591, 0.918],
      ],
    },
  ],
  // The sloping walls bear on the deep landing. Check both sides,
  // the top apron and the contact between the stone and the lawn.
  [
    "terrace-west",
    { eye: { x: -68.75, y: -1.46, z: 59.72, yaw: -0.43633, pitch: -0.01745 }, hfov: 84 },
  ],
  [
    "terrace-east",
    { eye: { x: 69.15, y: -1.46, z: 60.34, yaw: 0.41888, pitch: -0.08727 }, hfov: 84 },
  ],
  ["terrace-edge", { eye: { x: -15.72, y: 1.55, z: 41, yaw: 2.47837, pitch: -0.73304 }, hfov: 89 }],
  ["statue-tour", { eye: { x: 0, y: -1.46, z: 102.65, yaw: 0, pitch: 0.10472 }, hfov: 98 }],
  // The reverse view in panorama 5 locates the entrances, strips across
  // the drive and window heights. Keep the sign visible from the road.
  ["gate-back", { eye: { x: 0, y: -1.46, z: 98.2, yaw: Math.PI, pitch: 0.01745 }, hfov: 107 }],
  ["gate-lane", { eye: { x: 2.9, y: -1.46, z: 126.5, yaw: 0.11, pitch: 0.06 } }],
  ["gate-pier", { eye: { x: 6.8, y: -1.46, z: 111.4, yaw: Math.PI + 0.749, pitch: 0.048 } }],
  ["gate-night", { eye: { x: 0, y: -1.46, z: 99, yaw: Math.PI, pitch: 0.01745 }, dark: 1 }],
  ["gate-sign", { eye: { x: 2.7, y: -1.46, z: 142, yaw: 0.109, pitch: 0.03 } }],
  ["east-entry", { eye: { x: 391.25, y: 1.69, z: -156.63, yaw: 1.94, pitch: 0.062 } }],
  ["east-junction", { eye: { x: 406.5, y: 32, z: -158.4, yaw: 1.533, pitch: -0.93 } }],
  ["east-avenue", { eye: { x: 400.1, y: 1.69, z: -159, yaw: -0.095, pitch: -0.142 } }],
  ["gate-road", { eye: { x: 5.4, y: -1.46, z: 144.37, yaw: -1.65, pitch: -0.09 } }],
  ["gate-toward", { eye: { x: 26.8, y: -1.46, z: 145.63, yaw: 1.37, pitch: -0.034 } }],
  // Half-metre paver joints must not continue through the painted crossing.
  ["crossing", { eye: { x: 4.67, y: -1.46, z: 144.37, yaw: -1.65, pitch: -0.599 } }],
  ["lane", { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -0.29 } }],
  ["lane-shift", { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -0.29 }, shift: 0.3 }],
  ["lane-close", { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -1.106 } }],
  ["lane-dusk", { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -0.29 }, dark: 1 }],
  ["lane-shadow", { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -0.29 }, layer: 4 }],
  [
    "lane-unprocessed",
    { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -0.29 }, layer: 7 },
  ],
  ["lane-albedo", { eye: { x: 24.89, y: -1.46, z: 145.03, yaw: -1.65, pitch: -0.29 }, layer: 1 }],
  ["gate-west", { eye: { x: -60.427, y: -1.46, z: 113.433, yaw: 1.451, pitch: 0.03 } }],
  ["east-parking", { eye: { x: 70.93, y: -1.46, z: 132.129, yaw: -1.737, pitch: -0.03 } }],
  ["east-walk", { eye: { x: 80.244, y: -1.46, z: 145.553, yaw: 1.458, pitch: -0.06 } }],
  ["entrance-lot", { eye: { x: 56.71, y: 22.85, z: 102.933, yaw: 2.674, pitch: -0.674 } }],
  ["west-apron", { eye: { x: -60.917, y: 22.85, z: 87.048, yaw: 3.36, pitch: -0.684 } }],
  ["edge-trees", { eye: { x: 79.291, y: -1.46, z: 152.235, yaw: 2.188, pitch: 0.2 } }],
  ["south-path", { eye: { x: -82.445, y: -1.46, z: 149.297, yaw: -2.207, pitch: 0.06 } }],
  ["median", { eye: { x: 83.216, y: -1.46, z: 160.134, yaw: 1.421, pitch: -0.04 } }],
  ["entry-lamp", { eye: { x: 10.262, y: -1.46, z: 155.2, yaw: 1.146, pitch: 0.36 } }],
  ["median-dusk", { eye: { x: 83.216, y: -1.46, z: 160.134, yaw: 1.421, pitch: 0.018 }, dark: 1 }],
  ["lamps", { eye: { x: 89.2, y: -1.46, z: 156.97, yaw: 1.432, pitch: 0.13 }, dark: 1 }],
  ["lamps-high", { eye: { x: 82.43, y: 45, z: 180.8, yaw: 1.25, pitch: -0.522 }, dark: 1 }],
  ["lamps-high-day", { eye: { x: 82.43, y: 45, z: 180.8, yaw: 1.25, pitch: -0.522 } }],
  ["lamps-bend", { eye: { x: -107.32, y: 16, z: 126.3, yaw: -1.83, pitch: -0.244 }, dark: 1 }],
  ["lamps-south", { eye: { x: 7.5, y: -1.46, z: 149.12, yaw: 0, pitch: 0.014 }, dark: 1 }],
  [
    "entry-lamp-night",
    { eye: { x: 10.262, y: -1.46, z: 155.2, yaw: 1.146, pitch: 0.36 }, dark: 1 },
  ],
  ["gate-island", { eye: { x: 4.65, y: 28, z: 153.86, yaw: 0.03, pitch: -1.09 } }],
  ["roundabout", { eye: { x: 358.4, y: 43, z: 186.7, yaw: -2.017, pitch: -0.739 } }],
  ["roundabout-east", { eye: { x: 425.8, y: 46, z: -461.8, yaw: -1.013, pitch: -0.825 } }],
  ["gate-overhead", { eye: { x: 0, y: 31, z: 64, yaw: Math.PI, pitch: -0.59 } }],
  ["visitors", { eye: { x: -307.08, y: 1.69, z: 52.16, yaw: -0.27925, pitch: 0.02 } }],
  ["visitors-above", { eye: { x: -311.6, y: 31, z: 69, yaw: -0.347, pitch: -0.62 } }],
  ["D2-median", { eye: { x: 348.16, y: 1.69, z: -210.01, yaw: 0.285, pitch: 0.163 } }],
  ["D2-above", { eye: { x: 374.8, y: 26, z: -200.4, yaw: 0.91, pitch: -0.629 } }],
  ["D2-distance", { eye: { x: 371.1, y: 7.35, z: -161.4, yaw: 0.494, pitch: -0.075 } }],
  ["D2-evening", { code: "D2", dark: 1, time: 5 }],
  ["D3-walk", { eye: { x: 215.4, y: 1.69, z: -179.2, yaw: 2.51, pitch: 0.165 } }],
  ["courts-trees", { eye: { x: 334.5, y: 1.69, z: -86.9, yaw: 0.095, pitch: 0.12 } }],
  ["LY3-walk", { eye: { x: -16, y: 1.69, z: -245.61, yaw: 1.31, pitch: 0.193 } }],
  [
    "letters-tour",
    { eye: { x: -15.32, y: 8.5, z: -294.34, yaw: Math.PI - 0.04189, pitch: -0.297 }, hfov: 114 },
  ],
  ["letters", { eye: { x: -16, y: 1.69, z: -280.57, yaw: Math.PI - 0.04189, pitch: -0.148 } }],
  ["letters-bank", { eye: { x: -10, y: 1.69, z: -250.7, yaw: -0.085, pitch: -0.087 } }],
  ["letters-above", { eye: { x: -4, y: 21, z: -239, yaw: 0.157, pitch: -0.727 } }],
  ["letters-near", { eye: { x: -21, y: 1.69, z: -256.4, yaw: -0.88, pitch: -0.391 } }],
  [
    "letters-dusk",
    { eye: { x: -16, y: 1.69, z: -280.57, yaw: Math.PI - 0.04189, pitch: -0.148 }, dark: 1 },
  ],
  [
    "path",
    {
      eye: { x: 7.45, y: -1.46, z: 75.2, yaw: 0, pitch: -0.27 },
      rays: [
        [0.51, 0.8],
        [0.74, 0.82],
      ],
    },
  ],
  ["front-flight", { eye: { x: 0, y: -1.46, z: 65.2, yaw: 0, pitch: 0.02 } }],
  ["front-return", { eye: { x: 7.45, y: -1.46, z: 55.1, yaw: -0.437, pitch: 0.21 } }],
  ["front-down", { eye: { x: 6.4, y: 1.69, z: 40.9, yaw: -2.43, pitch: -0.457 } }],
  ["front-night", { eye: { x: 7.45, y: -1.46, z: 55.1, yaw: -0.437, pitch: 0.21 }, dark: 1 }],
  ...[
    ["raw", 7],
    ["occlusion", 6],
  ].map(([label, layer]) => [
    "path-" + label,
    { eye: { x: 7.45, y: -1.46, z: 75.2, yaw: 0, pitch: -0.27 }, layer },
  ]),
  ["lawn", { eye: { x: 4.2, y: -1.46, z: 77.5, yaw: -0.14, pitch: 0.065 } }],
  ["lawn-down", { eye: { x: 5.5, y: -1.46, z: 76.1, yaw: -0.22, pitch: -0.95 } }],
  // Check the diagonal edge of the two footpaths at short and grazing
  // ranges. The planted strip continues between adjacent rows of stones.
  ...[
    ["lawn-rake", -0.336, 0],
    ["lawn-shift", -0.336, 0, 0.3],
    ["lawn-albedo", -0.336, 1],
    ["lawn-shadow", -0.336, 4],
    ["lawn-raw", -0.336, 7],
    ["lawn-clay", -0.336, 3],
    ["lawn-evening", -0.336, 0, 0, 1],
    ["lawn-motion", -0.336, 0, 0, 0, 1.25],
  ].map(([label, pitch, layer, shift, dark, time]) => [
    label,
    { eye: { x: 5.48, y: -1.46, z: 76.1, yaw: -0.18, pitch }, layer, shift, dark, time },
  ]),
  ["lawn-reverse", { eye: { x: -7.9, y: -1.46, z: 60.98, yaw: 3.37, pitch: -0.12 } }],
  ["lawn-side", { eye: { x: 11.15, y: -1.46, z: 74.63, yaw: 1.14, pitch: -0.475 } }],
  ["verge", { eye: { x: 12.2, y: -1.46, z: 93.4, yaw: -0.54, pitch: -0.27 } }],
  [
    "grove",
    {
      eye: { x: 4.9, y: -1.46, z: 112, yaw: -0.86, pitch: 0.268 },
      rays: [
        [0.51, 0.319],
        [0.49, 0.68],
        [0.53, 0.437],
      ],
    },
  ],
  ["shade", { eye: { x: 11, y: -1.46, z: 105.7, yaw: -0.63, pitch: 0.47 } }],
  ["portico", { eye: { x: 1.12, y: 1.69, z: 10.5, yaw: 0.06, pitch: 0.18 } }],
  ["door", { eye: { x: 1.25, y: 1.69, z: 0.48, yaw: 0.26, pitch: 0.08 } }],
  ["open-door", { eye: { x: 0.36, y: 1.69, z: -1.19, yaw: 0.08, pitch: -0.04, door: 1 } }],
  [
    "lobby",
    {
      eye: { x: 0, y: 1.69, z: -3.67, yaw: 0, pitch: -0.055, door: 1 },
      rays: [
        [0.52, 0.41],
        [0.57, 0.67],
        [0.37, 0.14],
      ],
    },
  ],
  ["desk", { eye: { x: -2.74, y: 1.69, z: -5.49, yaw: -0.65, pitch: -0.04, door: 1 } }],
  [
    "lobby-dusk",
    { eye: { x: 0.53, y: 1.69, z: -4.52, yaw: 0.11, pitch: -0.08, door: 1 }, dark: 1 },
  ],
  ["lobby-out", { eye: { x: 1.3, y: 1.69, z: -7.3, yaw: Math.PI - 0.21, pitch: -0.046, door: 1 } }],
  ["lobby-side", { eye: { x: 0, y: 1.69, z: -6.76, yaw: Math.PI * 0.5, pitch: 0.045, door: 1 } }],
  ["door-close", { eye: { x: 0.9, y: 1.69, z: -2.54, yaw: 0, pitch: 0.04 } }],
  ["sill", { eye: { x: 0.88, y: 1.69, z: -3.06, yaw: -0.23, pitch: -0.76, door: 1 } }],
  ["oblique-west", { eye: { x: -53, y: 1.69, z: 32, yaw: -0.78, pitch: 0.25 } }],
  ["oblique-east", { eye: { x: 53, y: 1.69, z: 32, yaw: 0.78, pitch: 0.25 } }],
  ["rear", { eye: { x: 0, y: 1.69, z: -89, yaw: Math.PI, pitch: 0.44 } }],
  ["aerial", { eye: { x: 90, y: 117, z: 123, yaw: 0.55, pitch: -0.53 } }],
  // The developed campus ends at the ring road. Look outward from the
  // roundabouts and a flight over each boundary to check its continuation.
  ["east-ridge", { eye: { x: 300, y: 123, z: 47, yaw: -Math.PI / 2, pitch: -0.227 } }],
  ["west-estate", { eye: { x: -315, y: 90, z: -48, yaw: 1.641, pitch: -0.175 } }],
  ["south-estate", { eye: { x: 27, y: 96, z: 45, yaw: 3.159, pitch: -0.192 } }],
  ["north-estate", { eye: { x: -33, y: 125, z: -335, yaw: 0.14, pitch: -0.279 } }],
  ["ridge-road", { eye: { x: 382, y: 1.69, z: 202, yaw: -1.623, pitch: 0.035 } }],
  ["north-road", { eye: { x: -267, y: 1.69, z: -577, yaw: 0.157, pitch: 0.122 } }],
  ["shopfront", { eye: { x: 203, y: 1.69, z: 180, yaw: 3.368, pitch: 0.122 } }],
  ["flats", { eye: { x: 300, y: 1.69, z: 193, yaw: 3.246, pitch: 0.244 } }],
  ["flats-dusk", { eye: { x: 300, y: 1.69, z: 193, yaw: 3.246, pitch: 0.244 }, dark: 1 }],
  ...[
    "tower",
    "bridge",
    "island",
    "LY3",
    "D6",
    "B",
    "concert",
    "courts",
    "activity",
    "field",
    "A1",
    "A2",
    "A4",
    "A5",
    "LY1",
    "LY2",
    "LY4",
    "LY5",
    "LY6",
    "LY7",
    "LY8",
    "LY9",
    "D1",
    "D2",
    "D3",
    "D4",
    "D5",
  ].map((code) => [code, { code }]),
  ["stand", { eye: { x: 317.3621, y: 1.69, z: 81.6629, yaw: 1.301317 + Math.PI, pitch: 0.19 } }],
  [
    "stand-lookout",
    { eye: { x: 329.98387, y: 4.378, z: 81.4142, yaw: 1.301317 + 0.16, pitch: -0.089 } },
  ],
  [
    "goalmouth",
    { eye: { x: 282.40916, y: 1.69, z: 34.45361, yaw: 1.301317 - Math.PI / 2, pitch: -0.06 } },
  ],
  ["D6-crossing", { eye: { x: 286.2, y: 1.69, z: -310.25, yaw: 1.24, pitch: -0.032 } }],
  ["D6-aisle", { eye: { x: 247.37, y: 1.69, z: -325.07, yaw: -1.906, pitch: -0.113 } }],
  ["north-bays", { eye: { x: -144.6884, y: 1.69, z: -426.812, yaw: -1.699, pitch: -0.142 } }],
  ["north-verge", { eye: { x: -20.7065, y: 1.69, z: -410.891, yaw: -0.814, pitch: -0.184 } }],
  ["north-link", { eye: { x: 128.0973, y: 1.69, z: -391.9841, yaw: 1.443, pitch: -0.103 } }],
  ["north-stalls", { eye: { x: 220.2622, y: 1.69, z: -379.5338, yaw: -0.608, pitch: -0.82 } }],
  ["north-cross", { eye: { x: 220.2622, y: 1.69, z: -379.5338, yaw: -1.699, pitch: -0.11 } }],
  ["north-median", { eye: { x: 266.7762, y: 1.69, z: -372.744, yaw: -2.128, pitch: -0.15 } }],
  ["north-path", { eye: { x: -52.0135, y: 1.69, z: -402.631, yaw: 1.27, pitch: -0.117 } }],
  ["north-high", { eye: { x: -46.371, y: 55, z: -366.52, yaw: -0.73, pitch: -0.76 } }],
  ["D6-loop", { eye: { x: 271.2, y: 58, z: -307.5, yaw: 0.021, pitch: -1.398 } }],
  ["D6-east", { eye: { x: 314.45, y: 1.69, z: -274.2, yaw: 1.369, pitch: 0.076 } }],
  ["D6-entrance", { code: "D6", stand: 21, pitch: 0.07 }],
  ["LY3-entrance", { code: "LY3", stand: 28.4, pitch: 0.06 }],
  // The closest legal eye positions matter as much as the postcard.
  // Keep an oblique angle to see the clearance between seats and glazing.
  ...[
    ["D6", 15.45],
    ["LY3", 21.4],
  ].flatMap(([code, stand]) => [
    [code + "-doors", { code, stand }],
    [code + "-doors-dusk", { code, stand, dark: 1 }],
    [code + "-doors-side", { code, stand: stand + 6, orbit: -12, pitch: 0 }],
  ]),
  // Elevated virtual-tour panoramas 166 and 162. Keep these distinct
  // from the walkable ground-level postcard and entry positions.
  ["LY3-tour", { code: "LY3", stand: 42.4, altitude: 8.5, pitch: -Math.PI / 60, hfov: 110 }],
  ["D6-tour", { code: "D6", stand: 45.8, altitude: 12.5, pitch: -Math.PI / 60, hfov: 110 }],
  ["D6-apron", { code: "D6", stand: 31.1, pitch: -0.52, hfov: 86 }],
  ["D6-drive", { code: "D6", stand: 38.78, pitch: -0.192, hfov: 76 }],
  // Check the paving without the canopy shadow. Orbit angles are measured
  // from the main entrance, positive towards the right in panorama 162.
  [
    "D6-arrow",
    { code: "D6", stand: 33.46, altitude: 3.85, pitch: -Math.PI / 2, hfov: 64, layer: 1 },
  ],
  ...[
    [-34, 30.09],
    [21.82, 31.44],
  ].map(([orbit, stand]) => [
    "D6-cover-" + (orbit < 0 ? "left" : "right"),
    { code: "D6", stand, orbit, pitch: -Math.PI / 2, hfov: 68, layer: 1 },
  ]),
  ...[0, 0.3].map((shift) => [
    shift ? "D6-stone-shift" : "D6-stone",
    { code: "D6", stand: 28.45, pitch: -1.366, hfov: 86, shift },
  ]),
  ["D6-gallery", { code: "D6", stand: 34, altitude: 13.1, pitch: 0.024, hfov: 88 }],
  [
    "D6-gallery-shift",
    { code: "D6", stand: 34, altitude: 13.1, pitch: 0.024, hfov: 88, shift: 0.3 },
  ],
  ["D6-gallery-dusk", { code: "D6", stand: 34, altitude: 13.1, pitch: 0.024, hfov: 88, dark: 1 }],
  ["D6-far", { code: "D6", stand: 82, altitude: 14, pitch: -0.11, hfov: 90 }],
  [
    "island-rail",
    { eye: { x: -65.89, y: 1.92, z: -231.856, yaw: 0.0009, pitch: -0.46 }, hfov: 79 },
  ],
  [
    "island-rail-out",
    { eye: { x: -65.89, y: 0.54, z: -238.62, yaw: 3.1425, pitch: 0.055 }, hfov: 86 },
  ],
  [
    "island-rail-dusk",
    { eye: { x: -65.89, y: 1.92, z: -231.856, yaw: 3.1425, pitch: -0.41 }, hfov: 81, dark: 1 },
  ],
  ["island-dusk", { code: "island", dark: 1 }],
  [
    "bridge-guide",
    { eye: { x: 85.463, y: 3.148, z: -201.811, yaw: -0.890118, pitch: -0.515 }, hfov: 83, dark: 1 },
  ],
  [
    "bridge-guide-day",
    { eye: { x: 85.463, y: 3.148, z: -201.811, yaw: -0.890118, pitch: -0.515 }, hfov: 83 },
  ],
  ...[-135, -35, 0, 35, 135].map((orbit) => [
    "D6-clay-" + orbit,
    { code: "D6", stand: 48, orbit, altitude: 12.5, pitch: -0.08, hfov: 94, layer: 3 },
  ]),
  ["dusk", { code: "bridge", dark: 1, time: 7 }],
  ["evening", { code: "gate", dark: 1, time: 7 }],
  // Two reverse headings at the same spot on the bridge, photograph 223.
  ...[
    ["bridge-academic", 2.692, 0.066, 93],
    ["bridge-flats", 0.89, 0.015, 102],
  ].map(([name, yaw, pitch, hfov]) => [
    name,
    {
      eye: { x: 82.1218, y: 3.25, z: -199.1106, yaw, pitch },
      hfov,
      dark: 1,
      rays: [
        [0.25, 0.39],
        [0.33, 0.39],
        [0.429, 0.34],
        [0.49, 0.31],
        [0.52, 0.38],
        [0.525, 0.45],
        [0.55, 0.33],
        [0.59, 0.35],
        [0.68, 0.43],
      ],
    },
  ]),
  [
    "bridge-eaves",
    { eye: { x: 66, y: 3.25, z: -186, yaw: 2.708, pitch: 0.091 }, hfov: 80, dark: 1 },
  ],
  ["rear-dusk", { eye: { x: 11.6, y: 1.69, z: -114, yaw: 3.008, pitch: 0.36 }, hfov: 85, dark: 1 }],
  ["upper-dusk", { eye: { x: 5.5, y: 1.69, z: 41, yaw: 0.065, pitch: 0.37 }, hfov: 85, dark: 1 }],
  ["a2-dusk", { code: "A2", dark: 1 }],
  ["a4-dusk", { code: "A4", dark: 1 }],
];
// Fixed world cameras for the four gables. Keep these independent of the
// building transforms so that a misplaced wing is visible in the comparison.
for (const [name, x, y, z, yaw, pitch, hfov] of [
  ["ridge-vt", -139.457498, 96, 98.259502, -0.482231, -0.492917, 39],
  ["ridge-front", 159.93604, 68, 63.11319, 0.330157, -0.504337, 51],
  ["ridge-flank", 192.491796, 47, -15.462396, 1.747678, -0.306189, 70],
  ["ridge-back", 116.705044, 56, -64.056307, -2.81679, -0.438461, 60],
  ["ridge-west", 80.628348, 47, 6.798982, -1.35487, -0.321014, 69],
  ["ridge-nadir", 136.441634, 85, -5.44345, -0.357514, -1.570796, 80],
  ["ridge-under", -51.876106, 29, -11.839316, 1.239732, -0.161989, 93],
  ["ridge-well", -73.900773, 38.7, -26.609693, 2.537519, -0.908689, 100],
  ["ridge-angle", -46.048187, 45, -2.232789, 0.895416, -0.614281, 56],
  ["ridge-low", -22.949748, 37.8, 12.849057, 0.996126, -0.220851, 50],
  ["ridge-reverse", -71.638385, 44, -8.724459, 0.181325, -0.605545, 93],
  ["yard-window", 145.626143, 1.69, 38.552514, 0.557434, 0.440805, 70],
  ["yard-steep", 61.634198, 1.69, 3.401298, -0.471801, 1.156962, 76],
]) {
  const view = {
    eye: { x, y, z, yaw, pitch },
    hfov,
    rays: [
      [0.5, 0.5],
      [0.25, 0.5],
      [0.71, 0.53],
      [0.38, 0.39],
      [0.5, 0.61],
    ],
  };
  samples.push([name, view], [name + "-clay", { ...view, layer: 3 }]);
  if (["ridge-vt", "ridge-under", "ridge-well", "ridge-angle", "yard-window"].includes(name)) {
    for (const [label, layer] of [
      ["albedo", 1],
      ["direct", 2],
      ["shade", 4],
      ["linear", 5],
      ["ao", 6],
      ["raw", 7],
    ])
      samples.push([name + "-" + label, { ...view, layer }]);
    samples.push(
      [name + "-shift", { ...view, layer: 7, shift: 0.3 }],
      [name + "-night", { ...view, dark: 1 }],
    );
  }
}
// The centre seam is visible overhead in panorama 171. The springing
// points and the partly open ends read most clearly from panorama 172.
for (const [name, x, y, z, heading, pitch, hfov] of [
  ["island-front", 0, 3.592778, -29, 180, 1.72, 106],
  ["island-side", -23, 2.81, -10.23, -115, -13, 89],
  ["island-crossing", -12.18, 1.92, -3.95, -90, 13, 98],
  ["island-crown", 0, 1.92, -2, 0, 77, 97],
  ["island-stage", 0, 1.92, 0, 180, 8, 104],
  ["island-roof", -0.83, 46, -4, 0, -89, 86],
]) {
  // Keep the world transform fixed if the artist moves the stage.
  const bearing = 1.5716990884958881,
    c = Math.cos(bearing),
    s = Math.sin(bearing);
  const eye = {
    x: -49.43862591094 + x * c + z * s,
    z: -231.87080943499 + z * c - x * s,
    y,
    yaw: bearing + (heading * Math.PI) / 180,
    pitch: (pitch * Math.PI) / 180,
  };
  samples.push([name, { eye, hfov }]);
  if (name === "island-crown" || name === "island-front") {
    samples.push(
      [name + "-clay", { eye, hfov, layer: 3 }],
      [name + "-shift", { eye, hfov, shift: 0.3 }],
    );
  }
}
for (const [i, label] of [
  "normals",
  "reflected",
  "fresnel",
  "transmission",
  "glint",
  "variance",
].entries())
  samples.push(["lake-" + label, { code: "bridge", layer: i + 8, time: 0.4 }]);
samples.push(
  ["bridge-down", { code: "bridge", pitch: -0.68 }],
  ["bridge-sunset", { code: "bridge", pitch: -0.22, dark: 1, time: 3 }],
);
const layers = [
  "final",
  "albedo",
  "clay-direct",
  "clay",
  "shadow",
  "linear",
  "obscurance",
  "unprocessed",
];
for (const code of ["A3", "bridge"]) {
  for (const [layer, label] of layers.entries())
    if (layer) samples.push([code + "-" + label, { code, layer }]);
  for (const shift of [-0.3, 0.3]) samples.push([code + "-shift" + shift, { code, shift }]);
  for (const time of [0.04, 0.5, 1.0, 7]) samples.push([code + "-time" + time, { code, time }]);
}
const names = new Set(samples.flatMap(([name]) => [name, "phone-" + name]));
for (const name of select) {
  if (!names.has(name) && name !== "timing" && name !== "routes")
    throw Error("Unknown camera " + name);
}
if ((timing || routes) && select.length !== 1)
  throw Error("Run timing or routes separately from camera captures");
await mkdir(output, { recursive: true });
const cache = await mkdtemp(join(tmpdir(), "xmum-inspect-"));
const server = await createServer({
  root: join(root, "source-code/frontend-web-ux"),
  configFile: false,
  envFile: false,
  appType: "mpa",
  cacheDir: cache,
  server: { host: "127.0.0.1", port: 0, hmr: false, fs: { allow: [root, cache] } },
});
let browser;
const failures = [];
try {
  await server.listen();
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  for (const touch of [false, true]) {
    const tasks = routes
      ? [["routes", {}]]
      : timing
        ? [
            "gate",
            "bridge",
            "foyer",
            "gallery",
            "D2",
            "letters",
            "flight",
            "D6",
            "LY3",
            "field",
            "courts",
          ].map((code) => ["timing-" + code, { code }])
        : samples.filter(([name]) =>
            select.length
              ? select.includes((touch ? "phone-" : "") + name)
              : !touch ||
                [
                  "gate",
                  "gate-shadow",
                  "ridge-vt",
                  "yard-window",
                  "palm-fans",
                  "palm-fans-shift",
                  "field-paint",
                  "court-paint",
                  "track-paint",
                  "A3",
                  "bridge",
                  "bridge-shift0.3",
                  "LY3",
                  "lobby",
                  "gallery-west",
                  "gallery-return",
                  "A3-reception",
                  "A3-letters",
                  "A3-paving",
                  "A3-landing",
                  "A3-landing-shift",
                  "A3-curtain",
                  "A3-pulls",
                  "bridge-guide",
                  "bridge-guide-day",
                  "D1",
                  "LY1",
                  "D6-doors",
                  "D6-drive",
                  "D6-arrow",
                  "D6-cover-left",
                  "D6-cover-right",
                  "LY3-doors",
                ].includes(name),
          );
    if (!tasks.length) continue;
    let brickwork, fans;
    if (
      tasks.some(([name]) => name === "palm-fans-shift") &&
      !tasks.some(([name]) => name === "palm-fans")
    )
      tasks.unshift(samples.find(([name]) => name === "palm-fans"));
    if (
      tasks.some(([name]) => name.startsWith("bridge-shift")) &&
      !tasks.some(([name]) => name === "bridge")
    )
      tasks.unshift(["bridge", { code: "bridge" }]);
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      deviceScaleFactor: touch ? 2 : 1,
      isMobile: touch,
      hasTouch: touch,
    });
    page.on("pageerror", (e) => failures.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 || new URL(r.url()).origin !== origin) failures.push(r.url());
    });
    page.on("console", (m) => {
      if (m.type() === "error") failures.push(m.location().url + " " + m.text().slice(0, 1200));
    });
    await page.goto(origin + "/tests/views.html" + (routes ? "?routes" : timing ? "?timing" : ""));
    for (const [name, options] of tasks) {
      const target = join(output, (touch ? "phone-" : "") + name);
      const info = await page.evaluate(async (config) => (await window.study)(config), options);
      if (
        (["A3", "A3-tour", "lobby", "portico"].includes(name) || name.startsWith("gallery-")) &&
        !info.foyerVisible
      )
        failures.push(name + " lost the visible entrance or lobby");
      if (!routes && failures.length) throw Error(failures.join("\n"));
      await writeFile(target + ".json", JSON.stringify(info, null, 2));
      if (routes) {
        console.log(
          (touch ? "phone-" : "") + name,
          info.treeCount,
          "trees",
          info.hillLength.toFixed(2),
          "m hill path",
          info.results.length,
          "journeys",
          info.guided.length,
          "guided",
        );
        failures.push(...info.failures);
        continue;
      }
      if (timing) {
        console.log(JSON.stringify(info));
        continue;
      }
      if (info.minAlpha !== 255)
        failures.push(
          target + " exposes the page through the canvas (minimum alpha " + info.minAlpha + ")",
        );
      const frame = await page.screenshot({ path: target + ".png", timeout: 30000 });
      if (options.markings) {
        const { default: sharp } = await import("sharp");
        const {
          data,
          info: { width, height },
        } = await sharp(frame).greyscale().raw().toBuffer({ resolveWithObject: true });
        // The 90° horizontal field of view covers twice the altitude.
        // Compare the actual paint to both flanks, including on a phone.
        const scale = width / (2 * info.camera.y);
        const value = (x, z) =>
          data[Math.floor(height / 2 + scale * z) * width + Math.floor(width / 2 + scale * x)];
        // Use a little more than half the painted width for the court
        // and track, so a stripe blurred into the ground tile fails.
        const stripe = (x, z, dx, dz, minimum = 30) =>
          value(x, z) - Math.max(value(x + dx, z + dz), value(x - dx, z - dz)) > minimum;
        if (options.markings === "track") {
          const lanes = Array.from({ length: 8 }, (_, i) => (i - 3.5) * 1.01);
          if (!lanes.every((x) => stripe(x, 0, 0.065, 0, 70)))
            failures.push(target + " missing or blurred sprint lane boundary");
        } else {
          const field = options.markings === "field";
          const radius = field ? 9.15 : 1.51,
            flank = field ? 0.18 : 0.05;
          let marked = 0;
          for (let i = 0; i < 72; i++) {
            const a = ((i + 0.5) * Math.PI) / 36,
              x = Math.cos(a),
              z = Math.sin(a);
            if (stripe(radius * x, radius * z, flank * x, flank * z, field ? 30 : 70)) marked++;
          }
          if (marked < 68)
            failures.push(target + " incomplete or blurred centre circle (" + marked + "/72)");
          if (field && (!stripe(0, 5, 0.17, 0) || stripe(5, 0, 0, 0.17)))
            failures.push(target + " halfway line misses the centre or crosses both goals");
          if (!field && Math.abs(value(0, 0) - value(0.7, 0.7)) > 38)
            failures.push(target + " unexpected paint through the centre circle");
        }
      }
      if (name === "palm-fans" || name === "palm-fans-shift") {
        const { default: sharp } = await import("sharp");
        const area = touch
          ? { left: 120, top: 300, width: 524, height: 469 }
          : { left: 420, top: 52, width: 552, height: 236 };
        const rgb = await sharp(frame).extract(area).removeAlpha().raw().toBuffer();
        if (name === "palm-fans") {
          fans = rgb;
        } else if (info.samples >= 4) {
          let sky = 0,
            foliage = 0,
            flashes = 0;
          for (let i = 0; i < rgb.length; i += 3) {
            if (rgb[i + 2] > 1.35 * rgb[i]) sky++;
            if (rgb[i + 1] > 1.4 * rgb[i + 2]) foliage++;
            if (
              Math.abs(rgb[i] - fans[i]) > 80 ||
              Math.abs(rgb[i + 1] - fans[i + 1]) > 80 ||
              Math.abs(rgb[i + 2] - fans[i + 2]) > 80
            )
              flashes++;
          }
          const pixels = area.width * area.height;
          if (sky < 0.15 * pixels || foliage < 0.45 * pixels || flashes > 0.012 * pixels)
            failures.push(
              target +
                " unstable fronds: " +
                flashes +
                " flashes, " +
                sky +
                " sky, " +
                foliage +
                " green pixels",
            );
        }
      }
      if (name === "bridge" || name.startsWith("bridge-shift")) {
        // The lower storeys across the lake used to flash white with a
        // fraction of a pixel of motion. Keep the water out of this crop.
        const { default: sharp } = await import("sharp");
        const area = touch
          ? { left: 525, top: 718, width: 249, height: 86 }
          : { left: 710, top: 295, width: 215, height: 44 };
        const wall = await sharp(frame).extract(area).removeAlpha().raw().toBuffer();
        if (name === "bridge") brickwork = wall;
        let brick = 0,
          flashes = 0;
        for (let i = 0; i < wall.length; i += 3) {
          if (wall[i] - wall[i + 1] > 42) brick++;
          if (Math.abs(wall[i + 1] - brickwork[i + 1]) > 80) flashes++;
        }
        const pixels = area.width * area.height;
        if (brick < pixels * 0.2 || flashes > pixels * 0.03)
          failures.push(
            `${target} unstable tower walls (${brick} brick, ${flashes} flashes of ${pixels})`,
          );
      }
      if (name === "bridge-guide" || name === "bridge-guide-day") {
        // Keep the lamp in the deck after dark. Use its horizontal FOV to
        // inspect the same patch of planks on both sides of the lens.
        const { default: sharp } = await import("sharp");
        const {
          data,
          info: { width, height },
        } = await sharp(frame).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        let blue = 0,
          area = 0;
        for (let y = Math.floor(height / 2); y < height / 2 + width * 0.11; y++) {
          for (let x = Math.floor(width * 0.44); x < width * 0.56; x++) {
            const i = (y * width + x) * 3;
            if (data[i + 2] > data[i] + 43 && data[i + 2] > data[i + 1] + 30) blue++;
            area++;
          }
        }
        if (
          !info.batches["Bridge guide lights"] ||
          (options.dark ? blue / area < 0.12 : blue / area > 0.01)
        )
          failures.push(
            target + " unexpected guide light (" + blue + " blue pixels of " + area + ")",
          );
      }
      if (name === "A3-paving" || name.startsWith("A3-landing")) {
        const { default: sharp } = await import("sharp");
        const {
          data,
          info: { width, height },
        } = await sharp(frame).greyscale().raw().toBuffer({ resolveWithObject: true });
        const cssWidth = page.viewportSize().width;
        const offset = (options.shift * width) / cssWidth;
        const { y, z, yaw } = info.camera;
        // A vertical camera cannot be shifted by yaw. Inspect a ray on
        // the actual relief to distinguish a projection shift from a spin.
        const centre = info.hits[0];
        if (
          yaw !== 0 ||
          centre?.mesh !== "Campus relief" ||
          Math.abs((centre.point[0] * cssWidth) / (2 * y) - options.shift) > 0.001
        )
          failures.push(target + " incorrect overhead camera shift");
        const sample = (x, station, lift = 0) => {
          const scale = width / (2 * (y - lift));
          return data[
            Math.floor(height / 2 + (station - z) * scale) * width +
              Math.floor(width / 2 + x * scale - offset)
          ];
        };
        if (name === "A3-paving") {
          // Sample across both sets of joints. Weathering is nonuniform,
          // so compare entire courses instead of individual pixels.
          for (const direction of [-1, 1]) {
            let contrast = 0;
            for (let i = -100; i <= 100; i++) {
              const x = i / 100;
              const pitch = 0.82 * Math.SQRT2;
              const line = Math.round((z - direction * x) / pitch) * pitch + direction * x;
              contrast += sample(x, line + 0.25 * pitch) - sample(x, line);
            }
            if (!(contrast / 201 > 6))
              failures.push(target + " missing diagonal joints " + direction);
          }
        } else {
          // Same groove phase on the terrain and the 17 mm higher slab.
          for (const [station, lift] of [
            [41.7, 0],
            [42.59, 0.017],
          ]) {
            let contrast = 0;
            for (let i = -45; i <= 45; i++) {
              const x = 0.03 * i;
              contrast += sample(x + 0.0045, station, lift) - sample(x, station, lift);
            }
            if (!(contrast / 91 > 12))
              failures.push(target + " missing landing grooves at " + station);
          }
        }
      }
      if (name === "A3-letters") {
        // Measure each 1.19 m panel independently. The corners of each
        // crop include stone. Its central strokes must keep visible relief.
        const { default: sharp } = await import("sharp");
        const {
          data,
          info: { width, height },
        } = await sharp(frame).greyscale().raw().toBuffer({ resolveWithObject: true });
        const scale =
          width / (2 * Math.tan((options.hfov * Math.PI) / 360) * Math.hypot(7.89, 21.182));
        const pitch = scale * 1.19;
        for (let i = 0; i < 4; i++) {
          const x = width / 2 + (i - 1.5) * pitch,
            radius = 0.34 * pitch;
          const values = [];
          for (
            let row = Math.round(height / 2 - radius);
            row < Math.round(height / 2 + radius);
            row++
          )
            for (let col = Math.round(x - radius); col < Math.round(x + radius); col++)
              values.push(data[row * width + col]);
          values.sort((a, b) => a - b);
          const at = (q) => values[Math.floor(q * values.length)];
          if (at(0.5) < 130 || at(0.95) - at(0.05) < 32)
            failures.push(
              target +
                " lost the contrast of " +
                "百姓大楼"[i] +
                " (" +
                [at(0.05), at(0.5), at(0.95)].join(", ") +
                ")",
            );
        }
      }
      if (name === "A3-curtain") {
        const { default: sharp } = await import("sharp");
        const {
          data,
          info: { width, height },
        } = await sharp(frame).greyscale().raw().toBuffer({ resolveWithObject: true });
        // A3 glass is 17.51 m from this camera. The four central bays
        // carry a fine screen. The two bays on each side are clear.
        const scale = width / (2 * 17.51 * Math.tan((options.hfov * Math.PI) / 360));
        const value = (x, y) =>
          data[
            Math.floor(height / 2 + (24.62 - y) * scale) * width + Math.floor(width / 2 + x * scale)
          ];
        for (const y of [23.04, 27.65]) {
          let fins = 0;
          for (let bay = -2; bay < 2; bay++) {
            for (let quarter = 1; quarter < 4; quarter++) {
              const x = (bay + quarter / 4) * 1.1575;
              if (Math.min(value(x - 0.14, y), value(x + 0.14, y)) - value(x, y) > 15) fins++;
            }
          }
          if (fins < 11)
            failures.push(target + " lost the central screen at " + y + " m (" + fins + "/12)");
          for (const x of [-4.05, -2.89, 2.89, 4.05])
            if (value(x, y) - value(x, 25.33) < 32)
              failures.push(target + " lost the glass band at " + x + ", " + y);
        }
      }
      if (name === "A3-pulls" && !info.batches["A3 glazing"])
        failures.push(target + " missing glazing behind the handles");
      if (name === "A3-reception") {
        // Seven slim stiles frame three pairs of leaves. Looking through
        // them, the mat should be red and the light well reflected below.
        const { default: sharp } = await import("sharp");
        const rgb = await sharp(frame)
          .resize(640, 360, { fit: "cover" })
          .removeAlpha()
          .raw()
          .toBuffer();
        const at = (x, y) => 3 * (640 * y + x);
        let stiles = 0,
          run = 0,
          rug = 0,
          light = 0;
        for (let x = 174; x < 466; x++) {
          if (rgb[at(x, 146) + 1] < 60) run++;
          else {
            if (run >= 3 && run <= 10) stiles++;
            run = 0;
          }
        }
        for (let x = 282; x < 358; x++)
          for (let y = 215; y < 225; y++) {
            const i = at(x, y);
            if (rgb[i] - Math.max(rgb[i + 1], rgb[i + 2]) > 54) rug++;
          }
        for (let x = 255; x < 385; x++)
          for (let y = 272; y < 317; y++) {
            if (rgb[at(x, y) + 1] > 168) light++;
          }
        if (stiles !== 7 || rug < 120 || light < 180)
          failures.push(
            target +
              " reception has " +
              stiles +
              " stiles, " +
              rug +
              " red pixels and " +
              light +
              " reflected highlights",
          );
      }
      if (name === "D6-arrow") {
        // A mirror image would send traffic against the flow of the lane.
        // Both cameras use the same horizontal FOV. Compare the same strip
        // of road, excluding pale steps visible above it in portrait.
        const { default: sharp } = await import("sharp");
        const tiles = await sharp(frame)
          .resize(96, 54, { fit: "cover" })
          .removeAlpha()
          .raw()
          .toBuffer();
        let left = 0,
          right = 0,
          stem = 0;
        for (let y = 0; y < 54; y++) {
          for (let x = 0; x < 96; x++) {
            const i = 3 * (96 * y + x);
            if (tiles[i + 1] < 145 || tiles[i] - tiles[i + 2] > 44) continue;
            if (Math.abs(y - 27) > 6) {
              if (x < 48) left++;
              else right++;
            } else if (x >= 48) stem++;
          }
        }
        if (left < 30 || left < 3 * right || stem < 24)
          failures.push(
            `${target} missing left arrow (head ${left}, opposite ${right}, stem ${stem})`,
          );
      }
      if (name.startsWith("D6-cover-")) {
        const { default: sharp } = await import("sharp");
        // Compare the dark iron centre with the pavers on either side.
        const row = await sharp(frame).greyscale().resize(40, 1, { fit: "cover" }).raw().toBuffer();
        const mean = (start, end) =>
          row.subarray(start, end).reduce((s, x) => s + x, 0) / (end - start);
        if (mean(18, 22) > 0.79 * ((mean(10, 13) + mean(27, 30)) / 2))
          failures.push(target + " missing iron cover");
      }
      if (!touch && name === "D6-stone") {
        // The entrance axis runs along a joint in the pale paving. Compare
        // it to the interior of both slabs, away from the kerb and stripes.
        const { default: sharp } = await import("sharp");
        const { data, info } = await sharp(frame)
          .greyscale()
          .raw()
          .toBuffer({ resolveWithObject: true });
        const contrast = [];
        for (let row = 100; row < info.height - 100; row++) {
          const mid = row * info.width + info.width / 2;
          contrast.push((data[mid - 18] + data[mid + 17] - data[mid - 1] - data[mid]) / 2);
        }
        const joint = contrast.sort((a, b) => a - b)[Math.floor(contrast.length / 2)];
        if (!(joint > 15 && joint < 55))
          failures.push(target + " has a missing or overly dark paving joint: " + joint);
      }
      if (name === "gate") {
        // At the first walking frame the coral flowers should be visible
        // as scattered heads above the leaves. The old distant triangles
        // merged into a solid orange band covering 11–22% of this crop.
        const { default: sharp } = await import("sharp");
        const area = touch
          ? { left: 0, top: 970, width: 370, height: 80 }
          : { left: 394, top: 424, width: 251, height: 56 };
        const pixels = await sharp(frame).extract(area).removeAlpha().raw().toBuffer();
        let orange = 0;
        for (let i = 0; i < pixels.length; i += 3) {
          const r = pixels[i],
            g = pixels[i + 1],
            b = pixels[i + 2];
          if (r > 117 && r > 1.46 * g && g > 1.13 * b) orange++;
        }
        const coverage = orange / (area.width * area.height);
        if (coverage < 0.005 || coverage > 0.06)
          failures.push(target + " unexpected coral flower coverage " + coverage);
      }

      if (name === "gate-shadow") {
        // At 115 m the upper gallery of A3 falls outside the near shadow
        // texture. Sample the recessed panes, keeping the bright piers.
        const { default: sharp } = await import("sharp");
        const {
          data,
          info: { width, height },
        } = await sharp(frame)
          .removeAlpha()
          .greyscale()
          .raw()
          .toBuffer({ resolveWithObject: true });
        const [x, y, w, h] = touch ? [0.33, 0.317, 0.305, 0.058] : [0.452, 0.271, 0.107, 0.025];
        let shade = 0,
          lit = 0,
          total = 0;
        for (let j = Math.floor(y * height); j < Math.floor((y + h) * height); j++) {
          for (let i = Math.floor(x * width); i < Math.floor((x + w) * width); i++) {
            const value = data[j * width + i];
            if (value < 80) shade++;
            if (value > 185) lit++;
            total++;
          }
        }
        if (shade / total < 0.45 || lit / total < 0.05)
          failures.push(
            target + " lost the eave relief: " + shade + " dark and " + lit + " sunlit of " + total,
          );
      }
      if (name === "lane-shadow" || name === "lawn-shadow") {
        // Both the open carriageway and sun-facing granite flags are
        // clear of trees. An oblique depth lookup used to stripe them.
        const lawn = name === "lawn-shadow";
        const { default: sharp } = await import("sharp");
        const { data, info } = await sharp(frame)
          .removeAlpha()
          .greyscale()
          .raw()
          .toBuffer({ resolveWithObject: true });
        const { width, height } = info;
        const [x0, y0, x1, y1] = !lawn
          ? [0.62, 0.6, 0.84, 0.86]
          : touch
            ? [0.01, 0.3, 0.99, 0.99]
            : [0.62, 0.58, 0.94, 0.98];
        let count = 0,
          lit = 0;
        for (let y = Math.floor(height * y0); y < height * y1; y++)
          for (let x = Math.floor(width * x0); x < width * x1; x++) {
            count++;
            if (data[y * width + x] >= 250) lit++;
          }
        if (lit / count < 0.95)
          failures.push(
            target + " has false paving shadows on " + (count - lit) + " of " + count + " pixels",
          );
      }
      console.log(
        (touch ? "phone-" : "") + name,
        info.visits
          .map((p) => p.pass + " " + p.calls + " calls " + p.triangles + " tris")
          .join(", "),
      );
    }
    await page.close();
  }
  if (failures.length) throw Error(failures.slice(0, 10).join("\n"));
} finally {
  await browser?.close();
  await server.close();
  await rm(cache, { recursive: true, force: true });
}
