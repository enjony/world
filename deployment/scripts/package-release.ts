import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdtempSync, readFileSync, realpathSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync, zstdDecompressSync } from "node:zlib";
import { unpackGeometry } from "../../services/world-xmu/source-code/frontend-web-ux/src/shared/geometry-transfer";
import { landmarkFiles } from "../../services/world-xmu/source-code/development-automation/landmark-files";
import { buildPlan, root } from "./inventory";
import { requireLocalBuild } from "./local-build";
import { writeArchive, type Contents, type ReleaseName } from "./release-archive";

const backend = [
  "app",
  "index",
  "store",
  "version",
  "landmarks",
  "save",
  "issue-types",
  "issue-images",
  "issues",
];
const deploy = [
  "nginx-routing/nginx/sites-available/world-xmu.leikunx.com",
  "nginx-routing/systemd/world-xmu.service",
  "deployment/scripts/activate-release.sh",
  "deployment/scripts/reload-certificate.sh",
];
const verification = "a535fc15ff8fc233661c047ea66cac62.txt";
const packed = /\.(js|css|html|svg)$/;
const osm = "assets/osm-siming.json";
const localMap = "assets/siming-20261221.json";
const modelNames = [
  "campus-overview",
  "siming-gate",
  "siming-detail",
  "hero",
  "egret",
  "campus-white",
  "watersports",
  "transit",
  "luxun",
  "chen-jiageng",
  ...landmarkFiles,
];
const clientLimit = 99_999;
const partBytes = 98_000;
const modelLimit = 192 * 1024 * 1024;
const revisionPattern = /^[0-9a-f]{40}$/;

function read(base: string, name: string) {
  const file = join(base, name);
  assert(
    lstatSync(file).isFile() && realpathSync(file) === file,
    "Expected a regular file: " + name,
  );
  return readFileSync(file);
}

function staticNames(base: string, prefix = "", names = new Set<string>()) {
  const dir = resolve(base, prefix);
  assert(realpathSync(dir) === dir, "Linked directory: " + dir);
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const name = prefix + item.name;
    if (item.isDirectory() && (name === "assets" || name === "assets/materials"))
      staticNames(base, name + "/", names);
    else {
      assert(item.isFile(), "Unexpected static entry: " + name);
      names.add(name);
    }
  }
  return names;
}

type Parts = { bytes: number; files: string[] };
type Model = Parts & { raw: number };

// The build manifests stay outside the public tree. Only their verified,
// content-addressed files may enter the release, including in a delta.
function collectParts(service: string, names: Set<string>, originals: Set<string>) {
  const client = join(service, "dist/client");
  const source = join(service, "source-code/frontend-web-ux/public");
  const parts = new Map<string, Buffer>();
  function assemble(stem: string, extension: ".bin" | ".part", entry: Parts) {
    assert(
      entry &&
        Number.isSafeInteger(entry.bytes) &&
        entry.bytes > 0 &&
        entry.bytes <= modelLimit &&
        Array.isArray(entry.files) &&
        entry.files.length === Math.ceil(entry.bytes / partBytes),
      "Invalid parts manifest: " + stem,
    );
    const chunks: Buffer[] = [];
    let total = 0;
    for (const path of entry.files) {
      assert(
        typeof path === "string" && path.startsWith("/") && names.has(path.slice(1)),
        "Missing part for " + stem,
      );
      const file = path.slice(1);
      const data = read(client, file);
      const id = new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 16);
      assert(file === stem + "-" + id + extension, "Incorrect part name or digest: " + file);
      // The client writes concurrent responses directly at 98,000-byte offsets.
      assert(
        data.length === Math.min(partBytes, entry.bytes - total),
        "Incorrect part size: " + file,
      );
      total += data.length;
      parts.set(file, data);
      chunks.push(data);
    }
    return Buffer.concat(chunks, total);
  }

  const models: { paths: Record<string, Model>; site: Model } = JSON.parse(
    read(service, "dist/models.json").toString(),
  );
  assert.deepEqual(
    Object.keys(models.paths).sort(),
    modelNames.map((name) => "/assets/" + name + ".bin").sort(),
    "Unexpected model manifest",
  );
  for (const name of ["campus-site", ...modelNames]) {
    const stem = "assets/" + name;
    const entry = name === "campus-site" ? models.site : models.paths["/" + stem + ".bin"]!;
    assert(
      entry &&
        Number.isSafeInteger(entry.raw) &&
        entry.raw >= 24 &&
        entry.raw <= modelLimit &&
        entry.raw % 4 === 0,
      "Invalid model size: " + name,
    );
    const compressed = assemble(stem, ".bin", entry);
    const bytes = zstdDecompressSync(compressed, { maxOutputLength: entry.raw });
    assert(
      bytes.length === entry.raw &&
        bytes.readUInt32LE(0) === 0x46546c67 &&
        bytes.readUInt32LE(4) === 2 &&
        bytes.readUInt32LE(8) === bytes.length &&
        bytes.toString("ascii", 16, 20) === "JSON" &&
        bytes.readUInt32LE(12) + 20 <= bytes.length,
      "Invalid GLB: " + name,
    );
    // The bus kit lives outside public/. Check the exact bytes the browser
    // restores, including the reversible geometry transform.
    if (name === "transit") {
      const original = read(service, "source-code/frontend-web-ux/src/pages/home/transit.glb");
      const restored = unpackGeometry(Uint8Array.from(bytes).buffer);
      assert(original.equals(new Uint8Array(restored)), "Transit model changed");
    }
  }

  const images: Record<string, Parts> = JSON.parse(read(service, "dist/images.json").toString());
  const split = [...originals].filter(
    (name) =>
      /^assets\/(materials\/)?[\w-]+\.webp$/.test(name) &&
      (name.startsWith("assets/materials/") || lstatSync(join(source, name)).size > clientLimit),
  );
  assert.deepEqual(
    Object.keys(images).sort(),
    split.map((name) => "/" + name).sort(),
    "Unexpected image manifest",
  );
  for (const name of split) {
    const bytes = assemble(name.slice(0, -5), ".part", images["/" + name]!);
    assert(bytes.equals(read(source, name)), "Split image changed: " + name);
    originals.delete(name);
  }
  return parts;
}

function addClient(contents: Contents, service: string) {
  const client = join(service, "dist/client");
  const source = join(service, "source-code/frontend-web-ux/public");
  const publicNames = staticNames(source);
  const names = staticNames(client);
  for (const file of names) {
    const size = lstatSync(join(client, file)).size;
    assert(
      size > 0 && size <= (/\.(bin|part)$/.test(file) ? partBytes : clientLimit),
      "Client size limit: " + file,
    );
  }
  const parts = collectParts(service, names, publicNames);
  const pages = [
    "index.html",
    "campus.html",
    "issues.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
  ];
  for (const name of [...pages, ...publicNames, "favicon.svg", osm + ".gz", localMap]) {
    if (!name.endsWith(".glb")) assert(names.has(name), "Missing client file: " + name);
  }
  const html = read(client, "index.html").toString();
  assert(
    html.includes('<link rel="canonical" href="https://world-xmu.leikunx.com/"'),
    "Invalid origin",
  );
  assert(!/page-state|id="(?:world|hud|save)"|<!--app-/.test(html), "Expected a static entry");
  for (const page of ["index.html", "campus.html", "issues.html"]) {
    const document = read(client, page).toString();
    if (page === "issues.html")
      assert(
        document.includes('<link rel="canonical" href="https://world-issues.leikunx.com/"'),
        "Invalid board origin",
      );
    assert(
      /<script\s[^>]*src="\/assets\/[^"]+\.js"/.test(document),
      "Missing client script: " + page,
    );
    for (const ref of document.matchAll(/(?:src|href)=["']\/(assets\/[^"'?#]+)/g)) {
      const file = ref[1] === osm ? osm + ".gz" : ref[1]!;
      assert(
        names.has(file) && ref[1] !== osm + ".gz",
        "Broken asset reference in " + page + ": " + ref[1],
      );
    }
  }
  for (const file of names) {
    const path = "release/dist/client/" + file;
    const part = parts.get(file);
    if (part) {
      contents.set(path, () => part);
      continue;
    }
    if (file === osm + ".gz" || file === localMap) {
      const bytes = read(client, file);
      const json = file === localMap ? bytes : gunzipSync(bytes, { maxOutputLength: 1024 * 1024 });
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json));
      contents.set(path, () => bytes);
      continue;
    }
    const name = file.replace(/\.(br|gz)$/, "");
    const allowed =
      pages.includes(name) ||
      (publicNames.has(name) &&
        (/^(apple-touch-icon\.png|favicon(-192\.png|\.svg|\.ico))$/.test(name) ||
          name === verification ||
          /^assets\/(materials\/)?[A-Za-z0-9_-]+\.(ttf|webp)$/.test(name) ||
          name === "assets/arts-inscription-OFL.txt" ||
          name === "assets/projections.json")) ||
      /^assets\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(css|js)$/.test(name);
    assert(
      allowed && names.has(name) && (name === file || packed.test(name)),
      "Unexpected client file: " + file,
    );
    if (packed.test(name))
      assert(
        names.has(name + ".br") && names.has(name + ".gz"),
        "Missing compressed file for " + name,
      );
    contents.set(path, () => {
      const bytes = read(client, file);
      assert(bytes.length > 0 && bytes.length <= clientLimit, "Client size limit: " + file);
      if (name !== file) {
        const original = read(client, name);
        const expand = file.endsWith(".gz") ? gunzipSync : brotliDecompressSync;
        assert(
          expand(bytes, { maxOutputLength: original.length }).equals(original),
          "Mismatched compression: " + file,
        );
      } else {
        if (publicNames.has(file))
          assert(bytes.equals(read(source, file)), "Public asset changed: " + file);
        if (file === verification) assert(bytes.length === 40, "Invalid verification file");
      }
      return bytes;
    });
  }
}

export { read as readReleaseFile, staticNames };

export function releaseVersion(commitId: string, epoch: number) {
  assert(revisionPattern.test(commitId), "Expected the full commit ID");
  assert(Number.isSafeInteger(epoch) && epoch >= 0, "Invalid commit date");
  const metadata = {
    version: commitId.slice(0, 12),
    commitId,
    githubLink: "https://github.com/leikunx/world/commit/" + commitId,
    buildTime: new Date(epoch * 1000).toISOString().replace(".000Z", "Z"),
    timestampSource: "git-commit",
  };
  return Buffer.from(JSON.stringify(metadata) + "\n");
}

// The CLI always installs and builds from a fresh checkout. This boundary also
// lets the offline tests exercise the actual byte checks with tiny fixtures.
export function releaseContents(directory: string, commitId: string, epoch: number) {
  const version = releaseVersion(commitId, epoch);
  const base = realpathSync(directory);
  const service = join(base, "services/world-xmu");
  const contents: Contents = new Map();
  contents.set("release/version.json", () => version);
  const pkg = read(service, "package.json");
  assert(JSON.parse(pkg.toString()).name === "world-xmu", "Invalid package");
  contents.set("release/package.json", () => pkg);
  const parser = new Bun.Transpiler({ loader: "ts" });
  for (const name of backend) {
    const path = "source-code/backend-service/" + name + ".ts";
    const bytes = read(service, path);
    for (const { path: dep } of parser.scanImports(bytes))
      assert(
        dep === "bun:sqlite" ||
          dep.startsWith("node:") ||
          backend.some((module) => dep === "./" + module || dep === "./" + module + ".ts"),
        "Unexpected API dependency: " + dep,
      );
    contents.set("release/" + path, () => bytes);
  }
  for (const name of deploy) {
    const bytes = read(base, name);
    contents.set("deploy/" + name.split("/").pop(), () => bytes);
  }
  addClient(contents, service);
  return contents;
}

function git(directory: string, ...args: string[]) {
  return execFileSync("git", args, { cwd: directory, encoding: "utf8" }).trim();
}

export function checkRevision(directory: string, revision: string) {
  assert(revisionPattern.test(revision), "Expected the full commit ID");
  assert(git(directory, "rev-parse", "HEAD") === revision, "Unexpected HEAD");
  assert(!git(directory, "status", "--porcelain", "--untracked-files=all"), "Dirty checkout");
}

export function xianganContents(directory: string) {
  const base = realpathSync(directory);
  const service = join(base, "services/xmu-xiangan");
  const files: Contents = new Map();
  const digest = createHash("sha256");
  function add(name: string, bytes: Buffer) {
    assert(bytes.length, "Empty file: " + name);
    digest.update(JSON.stringify([name, bytes.length])).update(bytes);
    files.set(name, () => bytes);
  }
  const pkg = read(service, "package.json");
  assert.equal(JSON.parse(pkg.toString()).name, "xmu-xiangan");
  add("release/package.json", pkg);
  const api = "source-code/backend-service/index.ts";
  const source = read(service, api);
  for (const dep of new Bun.Transpiler({ loader: "ts" }).scanImports(source))
    assert(dep.path.startsWith("node:"), "Unexpected API dependency: " + dep.path);
  add("release/" + api, source);
  const client = "dist/client/";
  const names = ["campus.glb", "campus.js", "index.html"];
  assert.deepEqual(readdirSync(join(service, client)).sort(), names, "Unexpected campus files");
  for (const name of names) add("release/" + client + name, read(service, client + name));
  for (const path of [
    "nginx-routing/nginx/sites-available/xmu-xiangan.leikunx.com",
    "nginx-routing/systemd/xmu-xiangan.service",
  ])
    add("deploy/" + path.split("/").pop(), read(base, path));
  return { files, sha256: digest.digest("hex") };
}

export async function packageRelease(
  revision: string,
  output: string,
  previous?: string,
  target: { name: ReleaseName; collect: typeof releaseContents } = {
    name: "world-xmu",
    collect: releaseContents,
  },
) {
  return withReleaseBuild(revision, (checkout, epoch) => {
    const contents = target.collect(checkout, revision, epoch);
    return writeArchive(contents, epoch, output, revision, previous, target.name);
  });
}

// A coordinated release can collect independent archives from one verified build.
export async function withReleaseBuild<T>(
  revision: string,
  collect: (checkout: string, epoch: number) => Promise<T>,
) {
  requireLocalBuild(realpathSync(root));
  assert(Bun.version === "1.4.2", "Expected Bun 1.4.2");
  checkRevision(root, revision);
  requireLocalBuild(realpathSync(tmpdir()));
  const scratch = mkdtempSync(join(tmpdir(), "world-release-"));
  const checkout = join(scratch, "source");
  try {
    // Local shared objects, independent index. Exclude ignored files, developer
    // dependencies, private environment files and artifacts of previous builds.
    git(
      root,
      "clone",
      "--quiet",
      "--local",
      "--shared",
      "--no-checkout",
      "--no-tags",
      "--",
      root,
      checkout,
    );
    git(checkout, "checkout", "--quiet", "--detach", revision);
    checkRevision(checkout, revision);
    const epoch = Number(git(checkout, "show", "-s", "--format=%ct", revision));
    const env = {
      PATH: dirname(process.execPath) + delimiter + process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: scratch,
      TZ: "UTC",
      SOURCE_DATE_EPOCH: String(epoch),
      WORLD_XMU_DATA_DIRECTORY: join(scratch, "game-data"),
      WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY: join(scratch, "zhangzhou-data"),
      WORLD_XMU_MALAYSIA_DATA_DIRECTORY: join(scratch, "malaysia-data"),
      WORLD_SUZHOU_DATA_DIRECTORY: join(scratch, "suzhou-data"),
      WORLD_CHANGSHA_DATA_DIRECTORY: join(scratch, "changsha-data"),
    };
    const bun = (cwd: string, ...args: string[]) =>
      execFileSync(process.execPath, args, { cwd, env, stdio: "inherit" });
    // The root verification gate builds every registered service. Install each
    // service from its own frozen lockfile, but package just the requested one.
    for (const { name } of buildPlan()) {
      assert(/^[a-z0-9-]+$/.test(name), "Invalid service directory");
      const directory = join(checkout, "services", name);
      assert(
        realpathSync(directory) === join(realpathSync(checkout), "services", name),
        "Linked service",
      );
      bun(directory, "install", "--frozen-lockfile", "--ignore-scripts");
    }
    bun(checkout, "run", "build:dev");
    checkRevision(checkout, revision);
    return await collect(checkout, epoch);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args[0] === "--xiangan-preview") {
    assert(args.length === 2 && args[1], "Expected preview output directory");
    requireLocalBuild(realpathSync(root));
    assert.equal(Bun.version, "1.4.2");
    execFileSync(process.execPath, ["run", "build", "--verify", "--service", "xmu-xiangan"], {
      cwd: root,
      stdio: "inherit",
    });
    const { files, sha256 } = xianganContents(root);
    files.set("release/version.json", () =>
      Buffer.from(JSON.stringify({ preview: true, sha256 }) + "\n"),
    );
    const result = await writeArchive(
      files,
      0,
      resolve(args[1]),
      sha256.slice(0, 40),
      undefined,
      "xmu-xiangan-preview",
    );
    console.log(JSON.stringify(result));
  } else if (args[0] === "--xiangan") {
    assert(args.length === 3 && args[2], "Expected full commit ID and output directory");
    console.log(JSON.stringify(await packageRelease(args[1]!, resolve(args[2]), undefined, {
      name: "xmu-xiangan",
      collect(directory, revision) {
        const { files } = xianganContents(directory);
        files.set("release/version.json", () =>
          Buffer.from(JSON.stringify({ commitId: revision }) + "\n"),
        );
        return files;
      },
    })));
  } else {
    if (![2, 3].includes(args.length) || !args[1] || args[2] === "")
      throw new Error(
        "Usage: bun deployment/scripts/package-release.ts <full-commit-id> <output-directory> [previous-release-root]",
      );
    console.log(JSON.stringify(await packageRelease(args[0]!, resolve(args[1]!), args[2])));
  }
}
