import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdtempSync, readFileSync, realpathSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { root } from "./inventory";
import { requireLocalBuild } from "./local-build";
import { writeArchive, type Contents } from "./release-archive";

const backend = ["app", "index", "store", "version", "landmarks", "save", "issue-types", "issues"];
const deploy = [
  "nginx-routing/nginx/sites-available/world-xmu.leikunx.com",
  "nginx-routing/systemd/world-xmu.service",
  "deployment/scripts/activate-release.sh",
  "deployment/scripts/reload-certificate.sh",
];
const verification = "a535fc15ff8fc233661c047ea66cac62.txt";
const packed = /\.(js|css|glb|bin)$/;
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

function addClient(contents: Contents, service: string) {
  const client = join(service, "dist/client");
  const source = join(service, "source-code/frontend-web-ux/public");
  const publicNames = staticNames(source);
  const names = staticNames(client);
  // Vite imports the bus kit by URL, so it has a content hash and no public/ copy.
  const kits = [...names].filter((name) => /^assets\/transit-[A-Za-z0-9_-]{8}\.glb$/.test(name));
  assert(kits.length === 1, "Expected one versioned transit model");
  const transit = kits[0]!;
  const pages = [
    "index.html",
    "campus.html",
    "issues.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
  ];
  for (const name of [...pages, ...publicNames, "assets/campus-site.glb", "assets/watersports.glb"])
    assert(names.has(name), "Missing client file: " + name);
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
    for (const ref of document.matchAll(/(?:src|href)="\/(assets\/[^"?#]+)/g)) {
      assert(names.has(ref[1]!), "Broken asset reference in " + page + ": " + ref[1]);
    }
  }
  for (const file of names) {
    const name = file.replace(/\.(br|gz)$/, "");
    const allowed =
      pages.includes(name) ||
      name === transit ||
      (publicNames.has(name) &&
        (/^(apple-touch-icon\.png|favicon(-192\.png|\.svg|\.ico))$/.test(name) ||
          name === verification ||
          /^assets\/(materials\/)?[A-Za-z0-9_-]+\.(glb|ttf|webp)$/.test(name) ||
          name === "assets/arts-inscription-OFL.txt" ||
          name === "assets/projections.json")) ||
      /^assets\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(css|js)$/.test(name) ||
      /^assets\/(osm-siming\.json|siming-\d{8}\.json|campus-overview\.glb|(campus-site|hero|siming)-v\d+\.bin)$/.test(
        name,
      );
    assert(
      allowed && names.has(name) && (name === file || packed.test(name)),
      "Unexpected client file: " + file,
    );
    if (packed.test(name))
      assert(
        names.has(name + ".br") && names.has(name + ".gz"),
        "Missing compressed file for " + name,
      );
    contents.set("release/dist/client/" + file, () => {
      const bytes = read(client, file);
      if (name !== file) {
        const original = read(client, name);
        const expand = file.endsWith(".gz") ? gunzipSync : brotliDecompressSync;
        assert(
          expand(bytes, { maxOutputLength: original.length }).equals(original),
          "Mismatched compression: " + file,
        );
      } else {
        if (file === transit)
          assert(
            bytes.equals(read(service, "source-code/frontend-web-ux/src/pages/home/transit.glb")),
            "Transit model changed: " + file,
          );
        if (publicNames.has(file))
          assert(bytes.equals(read(source, file)), "Public asset changed: " + file);
        if (file === verification) assert(bytes.length === 40, "Invalid verification file");
        if (file.endsWith(".glb"))
          assert(
            bytes.length >= 24 &&
              bytes.readUInt32LE(0) === 0x46546c67 &&
              bytes.readUInt32LE(4) === 2 &&
              bytes.readUInt32LE(8) === bytes.length &&
              bytes.toString("ascii", 16, 20) === "JSON" &&
              bytes.readUInt32LE(12) + 20 <= bytes.length,
            "Invalid GLB: " + file,
          );
      }
      return bytes;
    });
  }
}

// The CLI always installs and builds from a fresh checkout. This boundary also
// lets the offline tests exercise the actual byte checks with tiny fixtures.
export function releaseContents(directory: string, commitId: string, epoch: number) {
  assert(revisionPattern.test(commitId), "Expected the full commit ID");
  assert(Number.isSafeInteger(epoch) && epoch >= 0, "Invalid commit date");
  const base = realpathSync(directory);
  const service = join(base, "services/world-xmu");
  const contents: Contents = new Map();
  const metadata = {
    version: commitId.slice(0, 12),
    commitId,
    githubLink: "https://github.com/leikunx/world/commit/" + commitId,
    buildTime: new Date(epoch * 1000).toISOString().replace(".000Z", "Z"),
    timestampSource: "git-commit",
  };
  contents.set("release/version.json", () => Buffer.from(JSON.stringify(metadata) + "\n"));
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

async function packageRelease(revision: string, output: string, previous?: string) {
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
      PATH: dirname(process.execPath) + ":" + process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: scratch,
      TZ: "UTC",
      SOURCE_DATE_EPOCH: String(epoch),
      WORLD_XMU_DATA_DIRECTORY: join(scratch, "game-data"),
    };
    const bun = (cwd: string, ...args: string[]) =>
      execFileSync(process.execPath, args, { cwd, env, stdio: "inherit" });
    bun(join(checkout, "services/world-xmu"), "install", "--frozen-lockfile", "--ignore-scripts");
    bun(checkout, "run", "build:dev");
    checkRevision(checkout, revision);
    const contents = releaseContents(checkout, revision, epoch);
    return await writeArchive(contents, epoch, output, revision, previous);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (![2, 3].includes(args.length) || !args[1] || args[2] === "")
    throw new Error(
      "Usage: bun deployment/scripts/package-release.ts <full-commit-id> <output-directory> [previous-release-root]",
    );
  console.log(JSON.stringify(await packageRelease(args[0]!, resolve(args[1]!), args[2])));
}
