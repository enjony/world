// Use a disposable simulator and a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";
import { checkBoot, openCampus, startupTimeout } from "./boot";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
if (!(await Bun.file(join(client, "index.html")).exists())) throw Error("Build Malaysia first.");
const work = await mkdtemp(join(process.env.XMUM_TEST_OUTPUT ?? tmpdir(), "malaysia-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_XMU_MALAYSIA_DATA_DIRECTORY: join(work, "malaysia"),
};
async function run(args: string[], capture = false) {
  const opening = args[0] === "simctl" && args[1] === "openurl";
  const booting = args[0] === "simctl" && args[1] === "bootstatus";
  const launching = args[0] === "simctl" && args[1] === "launch";
  const child = Bun.spawn(["xcrun", ...args], {
    cwd: work,
    env,
    stdout: capture || booting ? "pipe" : "inherit",
    stderr: opening || launching || booting ? "pipe" : "inherit",
    // A stuck boot or launch must still reach the device cleanup in finally.
    timeout: booting ? 600_000 : opening || launching ? 90_000 : undefined,
  });
  const [text, issue, status] = await Promise.all([
    child.stdout ? new Response(child.stdout).text() : "",
    child.stderr ? new Response(child.stderr).text() : "",
    child.exited,
  ]);
  if (booting) {
    console.log(text.trim());
    if (issue) console.error(issue.trim());
    checkBoot(text + "\n" + issue);
  }
  // Bun terminates a child at its time limit. A timed-out Safari command
  // can still have delivered the URL. Never treat it as a successful visit.
  if ((opening || launching) && startupTimeout(issue, child.signalCode)) {
    console.warn("Cold Safari timeout", args[1], child.signalCode ?? issue.trim());
    return "";
  }
  if (status || child.signalCode)
    throw Error(
      "Failed to run xcrun " + args[0] + " " + args[1] + " " + (child.signalCode ?? issue.trim()),
    );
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
await cp(join(import.meta.dir, "CampusUITests.swift"), join(work, "CampusUITests.swift"));
const serve = await createApp(client);
let visits = 0,
  reloads = 0;
const maps = new Set<string>();
let connected!: () => void;
const opened = new Promise<void>((resolve) => {
  connected = resolve;
});
const service = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/sky-view")) {
      if (url.pathname === "/sky-view") {
        const mode = url.searchParams.get("mode") ?? "default";
        maps.add(mode);
        if (mode === "default") connected();
      }
      // The initial sky view and explicit mode reloads must not count as
      // proof of reopening the moved player's position in the walk.
      if (url.pathname === "/" && url.search === "") reloads++;
      console.log("Safari visit", ++visits, url.pathname + url.search);
    }
    return serve(request);
  },
});
console.log("Test service", service.url.origin);
let device = "";
try {
  device = await run(
    [
      "simctl",
      "create",
      "Malaysia QA " + process.pid,
      "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      runtime,
    ],
    true,
  );
  console.log("Disposable iPhone", device, runtime);
  await run(["simctl", "bootstatus", device, "-b"]);
  await openCampus(
    (operation) =>
      operation === "openurl"
        ? run(["simctl", "openurl", device, service.url.href + "sky-view?prefetch=0"])
        : run(["simctl", "launch", device, "com.apple.mobilesafari"]),
    async (ms) => {
      await Promise.race([opened, Bun.sleep(ms)]);
      return maps.has("default");
    },
  );
  await run([
    "xcodebuild",
    "-scheme",
    "CampusUITests",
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
  if (reloads < 3) throw Error("Safari must reload the postcard, A3 lobby and side gallery");
  for (const mode of ["default", "sandbox", "whitebox"])
    if (!maps.has(mode)) throw Error("Missing Safari sky-view visit for " + mode);
} finally {
  await service.stop(true);
  if (device) {
    await run(["simctl", "shutdown", device]).catch(() => {});
    await run(["simctl", "delete", device]);
  }
}
