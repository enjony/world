// Use a disposable simulator and a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
// Serve the built site on a free loopback port by default. An explicit URL
// reuses a running Vite or QA server and leaves it running on exit.
const existing = process.argv[2] && new URL(process.argv[2]);
if (existing) {
  if (
    !["http://127.0.0.1:5306", "http://127.0.0.1:5336"].includes(existing.origin) ||
    existing.username ||
    existing.password
  )
    throw Error("Use the local Changsha origin on port 5306 or 5336.");
  const health = await fetch(new URL("/api/health", existing), {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!health.ok || (await health.json()).service !== "world-changsha")
    throw Error("Expected the local Changsha service.");
} else if (!(await Bun.file(join(client, "index.html")).exists())) {
  throw Error("Build Changsha first.");
}
const work = await mkdtemp(join(tmpdir(), "changsha-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_CHANGSHA_DATA_DIRECTORY: join(work, "changsha"),
};
async function run(args: string[], capture = false) {
  const child = Bun.spawn(["xcrun", ...args], {
    cwd: work,
    env,
    stdout: capture ? "pipe" : "inherit",
    stderr: "inherit",
  });
  const [text, code] = await Promise.all([
    child.stdout ? new Response(child.stdout).text() : "",
    child.exited,
  ]);
  if (code) throw Error("Failed to run xcrun " + args[0] + " " + args[1]);

  return text.trim();
}
const runtimes = JSON.parse(await run(["simctl", "list", "runtimes", "-j"], true)).runtimes as {
  identifier: string;
  isAvailable: boolean;
  version: string;
}[];
const installed = runtimes.filter(
  (r) => r.isAvailable && r.identifier.includes(".iOS-") && parseInt(r.version) >= 26,
);
const runtime =
  process.env.IOS_RUNTIME ??
  installed.find((r) => r.version === "26.0")?.identifier ??
  installed.at(-1)?.identifier;
if (!runtime || !installed.some((r) => r.identifier === runtime))
  throw Error("Install an iOS 26 or newer simulator runtime with Xcode.");
console.log("iOS test artifacts", work);
await cp(join(import.meta.dir, "QA.xcodeproj"), join(work, "QA.xcodeproj"), { recursive: true });
const service = existing
  ? undefined
  : Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(client) });
const landing = new URL("/?place=jiangge&prefetch=0", existing || service!.url);
let device = "";
try {
  device = await run(
    [
      "simctl",
      "create",
      "Changsha QA " + process.pid,
      "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      runtime,
    ],
    true,
  );
  console.log("Disposable iPhone", device, runtime);
  await run(["simctl", "bootstatus", device, "-b"]);
  // XCUITest opens the verified loopback URL once the test manager is
  // running, after the first-boot setup and build have both finished.
  const source = await Bun.file(join(import.meta.dir, "ChangshaUITests.swift")).text();
  await Bun.write(
    join(work, "ChangshaUITests.swift"),
    source.replace("http://127.0.0.1:5336/?place=jiangge&prefetch=0", landing.href),
  );
  await run([
    "xcodebuild",
    "-scheme",
    "ChangshaUITests",
    "-project",
    "QA.xcodeproj",
    "-derivedDataPath",
    "derived",
    "-destination",
    "platform=iOS Simulator,id=" + device,
    "-parallel-testing-enabled",
    "NO",
    "-resultBundlePath",
    "Safari.xcresult",
    "test",
  ]);
} finally {
  await service?.stop(true);
  if (device) {
    await run(["simctl", "shutdown", device]).catch(() => {});
    await run(["simctl", "delete", device]);
  }
}
