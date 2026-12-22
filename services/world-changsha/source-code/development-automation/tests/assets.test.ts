import { NodeIO } from "@gltf-transform/core";
import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { embedBuilding, partitionBuildings, split } from "../assets";
import { root } from "../config";

test("models and numbered district names have stable, independent sub-100 KB chunks", () => {
  const original = new Uint8Array(199995);
  const group = split("pavilion", original);
  expect(group.map((p) => p.chunk.length)).toEqual([96000, 96000, 7995]);
  expect(Buffer.concat(group.map((p) => p.chunk)).equals(original)).toBe(true);
  const names = group.map((p) => p.filename);
  original[500] = 3;
  const revised = split("pavilion", original).map((p) => p.filename);
  expect(revised[0]).not.toBe(names[0]);
  expect(revised.slice(1)).toEqual(names.slice(1));
  const small = original.subarray(0, 1024);
  expect(split("pavilion", small)[0]!.filename).toMatch(/pavilion-[a-f0-9]{8}\.glb$/);
  expect(split("blocks_6", small)[0]!.filename).toMatch(/blocks_6-[a-f0-9]{8}\.bin$/);
  expect(() => split("empty", new Uint8Array())).toThrow();
  for (const invalid of ["../blocks_0", "/streets", "2", "blocks-1"])
    expect(() => split(invalid, small)).toThrow();
});

test("every street and building line survives in its district with the original byte spelling", async () => {
  const streets = await readFile(resolve(root, "data/survey/streets.ndjson"));
  const parts = split("streets", streets);
  expect(parts.every((p) => p.filename.endsWith(".bin"))).toBe(true);
  expect(Buffer.concat(parts.map((p) => p.chunk)).equals(streets)).toBe(true);
  const raw = await readFile(resolve(root, "data/survey/buildings.ndjson"));
  const rows = raw.toString().match(/[^\n]*\n|[^\n]+$/g)!;
  const bands = partitionBuildings(raw);
  expect(bands.length).toBe(7);
  const limits = [-Infinity, -1280, -960, -640, -320, 0, 320, Infinity];
  for (const [i, bytes] of bands.entries()) {
    const expected = rows
      .filter((row) => {
        const z = JSON.parse(row)[3][1];
        return z >= limits[i]! && z < limits[i + 1]!;
      })
      .join("");
    const parts = split("blocks_" + i, bytes);
    expect(parts.every((p) => p.chunk.length < 100000)).toBe(true);
    expect(Buffer.concat(parts.map((p) => p.chunk)).toString()).toBe(expected);
  }
  expect(bands.reduce((n, b) => n + b.length, 0)).toBe(raw.length);
});

test("band limits use the first z and preserve CRLF and an unterminated last record", () => {
  const row = (z: number) => '[123, 4.00, "测绘", [13,' + z + ", 22,-1550, 50,-1540]]";
  const first = row(-1280) + "\r\n",
    second = row(-8123) + "\r\n",
    third = row(7890);
  const bands = partitionBuildings(Buffer.from(first + second + third));
  expect(bands.map((b) => b.toString())).toEqual([second, first, "", "", "", "", third]);
  expect(() => partitionBuildings(Buffer.from('[3,1,"z",[1,"0",3,4,5,6]]'))).toThrow(
    "Invalid building",
  );
});

test("the four standalone Kenney GLBs retain the original PNG, UVs, mesh and normals", async () => {
  const io = new NodeIO();
  const directory = resolve(root, "models/kenney");
  const palette = await readFile(resolve(directory, "Textures/colormap.png"));
  for (const name of [
    "building-d",
    "building-k",
    "building-skyscraper-a",
    "building-skyscraper-c",
  ]) {
    const path = resolve(directory, name + ".glb");
    const source = await io.readAsJSON(path);
    expect(source.json.images?.[0]?.uri).toBe("Textures/colormap.png");
    delete source.json.extensionsUsed; // Accessor comparison only. The transform is checked by embedBuilding.
    const input = await io.readJSON(source);
    const bytes = await embedBuilding(path);
    const parts = split(name.replaceAll("-", "_"), bytes);
    const joined = Buffer.concat(parts.map((p) => p.chunk));
    expect(joined.equals(bytes)).toBe(true);
    const output = await io.readBinary(joined);
    const mesh = output.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    const original = input.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    for (const attr of ["POSITION", "NORMAL", "TANGENT", "TEXCOORD_0"]) {
      expect(mesh.getAttribute(attr)?.getArray()).toEqual(original.getAttribute(attr)!.getArray());
    }
    expect(mesh.getIndices()?.getArray()).toEqual(original.getIndices()!.getArray());
    const surface = mesh.getMaterial()!;
    expect(surface.getBaseColorTextureInfo()?.getTexCoord()).toBe(0);
    expect(palette.equals(surface.getBaseColorTexture()!.getImage()!)).toBe(true);
  }
});
