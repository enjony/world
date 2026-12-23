import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  linkSync,
  lstatSync,
  readFileSync,
  realpathSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

// Bun.Archive stamps entries with the wall clock. Use simple POSIX ustar regular
// files so the same release has identical bytes and macOS adds no metadata.
function header(name: string, size: number, epoch: number) {
  if (
    name.length > 100 ||
    !/^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/.test(name)
  )
    throw new Error("Invalid release filename: " + name);
  const block = Buffer.alloc(512);
  block.write(name);
  function octal(value: number, offset: number, digits: number) {
    const number = value.toString(8);
    if (!/^[0-7]+$/.test(number) || number.length > digits) throw new Error("Invalid ustar field");
    block.write(number.padStart(digits, "0"), offset);
  }
  octal(0o644, 100, 7);
  octal(0, 108, 7);
  octal(0, 116, 7);
  octal(size, 124, 11);
  octal(epoch, 136, 11);
  block.fill(32, 148, 156);
  block.write("0", 156);
  block.write("ustar\0" + "00", 257);
  octal(
    block.reduce((total, n) => total + n, 0),
    148,
    6,
  );
  block[154] = 0;
  return block;
}

function* file(name: string, bytes: Buffer, epoch: number) {
  yield header(name, bytes.length, epoch);
  yield bytes;
  if (bytes.length % 512) yield Buffer.alloc(512 - (bytes.length % 512));
}

export type Contents = Map<string, () => Buffer>;

// A previous local build is a hint only. Every candidate is checked against
// the new output, including each independent .gz and .br representation.
function sameAsset(previous: string | undefined, name: string, bytes: Buffer) {
  if (
    !previous ||
    !/^release\/dist\/client\/assets\/(materials\/)?[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+$/.test(name)
  )
    return false;
  const path = join(previous, name.slice("release/".length));
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info) return false;
  if (!info.isFile() || realpathSync(path) !== path)
    throw new Error("Linked or invalid previous asset: " + name);
  return info.size === bytes.length && bytes.equals(readFileSync(path));
}

function* tar(contents: Contents, epoch: number, previous?: string) {
  const lines = [];
  const reused = [];
  for (const name of [...contents.keys()].sort()) {
    const data = contents.get(name)!();
    if (!data.length) throw new Error("Empty file: " + name);
    lines.push(createHash("sha256").update(data).digest("hex") + "  " + name + "\n");
    if (sameAsset(previous, name, data)) reused.push(name);
    else yield* file(name, data, epoch);
  }
  if (reused.length) {
    const list = Buffer.from(reused.join("\n") + "\n");
    lines.unshift(createHash("sha256").update(list).digest("hex") + "  REUSE\n");
    yield* file("REUSE", list, epoch);
  }
  yield* file("SHA256SUMS", Buffer.from(lines.join("")), epoch);
  yield Buffer.alloc(1024);
}

const releaseNames = [
  "xmu-xiangan",
  "xmu-xiangan-preview",
  "world-xmu",
  "world-xmu-zhangzhou",
  "world-xmu-malaysia",
  "world-suzhou",
  "world-changsha",
] as const;
export type ReleaseName = (typeof releaseNames)[number];

export async function writeArchive(
  contents: Contents,
  epoch: number,
  output: string,
  revision: string,
  previousRoot?: string,
  service: ReleaseName = "world-xmu",
) {
  if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error("Invalid release ID");
  const previous = previousRoot && realpathSync(previousRoot);
  if (previous) {
    const assets = join(previous, "dist/client/assets");
    if (!lstatSync(assets).isDirectory() || realpathSync(assets) !== assets)
      throw new Error("Invalid previous release root");
  }
  if (!releaseNames.includes(service)) throw new Error("Invalid release service");
  const name = service + "-" + revision + ".tar.gz";
  mkdirSync(output, { recursive: true });
  const temp = mkdtempSync(join(output, ".package-"));
  const tmp = join(temp, name);
  const target = join(output, name);
  try {
    await pipeline(
      tar(contents, epoch, previous),
      createGzip({ level: 6 }),
      createWriteStream(tmp),
    );
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(tmp)) hash.update(chunk);
    const digest = hash.digest("hex");
    writeFileSync(tmp + ".sha256", digest + "  " + name + "\n");
    // Publish atomically without overwriting an existing artifact or following links.
    linkSync(tmp, target);
    try {
      linkSync(tmp + ".sha256", target + ".sha256");
    } catch (error) {
      unlinkSync(target);
      throw error;
    }
    return { archive: target, sha256: digest };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
