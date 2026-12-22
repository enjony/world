import { readRuns } from "./runs";
import { resources, type Source } from "./resources";
import * as T from "three";

// The orthographic model uses a second material schedule. Address surfaces by
// component and 34 cm local bays. Coordinates are independent of camera,
// screen, atlas origin and zoom. Index 0 keeps the original material.
export const panelWidth = 0.34;
export const rowLength = 4096;
export const finishNames = [
  "unobserved",
  "deep opening",
  "shade",
  "bronze",
  "dark stone",
  "slate",
  "metal",
  "concrete",
  "ashlar",
  "stucco",
  "granite",
  "pale stone",
  "limestone",
  "trim",
  "oxblood",
  "brick",
  "rust",
  "clay",
  "terracotta",
  "dusty tile",
  "red tile",
  "rose tile",
  "salmon tile",
  "ridge tile",
  "pale tile",
  "dark glazing",
  "glass",
  "blue glass",
  "steel blue",
  "skylight",
  "umber",
  "umber brick",
  "brick pier",
  "red granite",
  "pink granite",
  "copper",
];
// The corresponding material swatches are shared by all wings.
export const swatches = [
  0, 0x141115, 0x262327, 0x343034, 0x434044, 0x565255, 0x676468, 0x7d7a7e, 0x928e92, 0xaba9ad,
  0xc1bfc2, 0xd4d2d4, 0xe8e6e6, 0xf9f8f8, 0x5a322e, 0x823e35, 0x9e5349, 0xc0614b, 0xd47964,
  0x9c6066, 0xb57375, 0xc68284, 0xd79091, 0xe99d9d, 0xf4b8ba, 0x2f444c, 0x485f69, 0x61777f,
  0x81969a, 0x9dbabd, 0x3e2b28, 0x573b39, 0x6c4942, 0x836158, 0x997b70, 0x587346,
];
export function panelCount(w: number, h: number, d: number) {
  const nx = Math.max(1, Math.round(Math.fround(w) / panelWidth)),
    ny = Math.max(1, Math.round(Math.fround(h) / panelWidth)),
    nz = Math.max(1, Math.round(Math.fround(d) / panelWidth));
  return nx * ny + nx * nz + ny * nz;
}
export function attributes() {
  const table = new Uint8Array(256 * 4);
  for (const [id, color] of swatches.entries()) {
    table[id * 4] = color >> 16;
    table[id * 4 + 1] = color >> 8;
    table[id * 4 + 2] = color;
    table[id * 4 + 3] = 255;
  }
  const palette = new T.DataTexture(table, 256, 1);
  palette.colorSpace = T.SRGBColorSpace;
  palette.needsUpdate = true;
  const empty = new T.DataTexture(new Uint8Array(1), 1, 1, T.RedFormat);
  empty.needsUpdate = true;
  return { pigment: { value: palette }, schedule: { value: empty }, measured: { value: 0 } };
}
export function unpack(data: ArrayBuffer, count: number) {
  if (count >= 2 ** 24) throw Error("建筑面板超出寻址范围");
  return readRuns(data, count, 6, swatches.length - 1, rowLength);
}
export async function readFinishes(
  uniforms: ReturnType<typeof attributes>,
  count: number,
  dataUrl: Source,
) {
  const labels = unpack(await resources.read(dataUrl), count);
  const texture = new T.DataTexture(labels, rowLength, labels.length / rowLength, T.RedFormat);
  texture.needsUpdate = true;
  uniforms.schedule.value.dispose();
  uniforms.schedule.value = texture;
  uniforms.measured.value = 1;
}

export const faces = `
 uniform sampler2D schedule;
 uniform sampler2D pigment;
 uniform float measured;
 varying vec3 localNormal;
 flat varying float address;
 int panel(){
   if(address<.5)return 0;
   ivec3 n=max(ivec3(1),ivec3(floor(partInfo.yzw/${panelWidth}+.5)));
   ivec3 cell=clamp(ivec3((unitPosition+.5)*vec3(n)),ivec3(0),n-1);
   int start=int(address);
   // Use the slope after scaling the Sculta module. A squat hip can't fit a roof between a few wall courses.
   vec3 a=abs(localNormal/partInfo.yzw);
   if(a.y>=max(a.x,a.z))return start+cell.x+n.x*cell.z;
   start+=n.x*n.z;
   if(a.z>=a.x)return start+cell.x+n.x*cell.y;
   return start+n.x*n.y+cell.z+n.z*cell.y;
 }
`;
