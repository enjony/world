// Use a disposable simulator and, by default, a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
const publicTest = process.env.XIANGAN_IOS_PUBLIC === "1";
if (!publicTest && !(await Bun.file(join(client, "index.html")).exists()))
  throw Error("Build Xiang’an first.");
const work = await mkdtemp(join(process.env.XIANGAN_TEST_OUTPUT ?? tmpdir(), "xiangan-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_XMU_XIANGAN_DATA_DIRECTORY: join(work, "xiangan"),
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
    timeout: booting
      ? 600_000
      : opening || launching
        ? 90_000
        : args[0] === "xcodebuild"
          ? 600_000
          : undefined,
  });
  const [text, issue, status] = await Promise.all([
    child.stdout ? new Response(child.stdout).text() : "",
    child.stderr ? new Response(child.stderr).text() : "",
    child.exited,
  ]);
  if (booting) {
    console.log(text.trim());
    if (issue) console.error(issue.trim());
    if (/Status=3,\s*isTerminal=YES|Data Migration Failed/i.test(text + issue))
      throw Error("Simulator migration failed");
  }
  // Bun terminates a child at its time limit. A timed-out Safari command
  // can still have delivered the URL. Never treat it as a successful visit.
  if (
    (opening || launching) &&
    (child.signalCode === "SIGTERM" || /NSPOSIXErrorDomain, code=60/.test(issue))
  ) {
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
let visits = 0;
let connected!: () => void;
const opened = new Promise<void>((resolve) => {
  connected = resolve;
});
const service = publicTest
  ? undefined
  : Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        const url = new URL(request.url);
        if (request.method === "GET" && url.pathname === "/sky_view") {
          console.log("Safari visit", ++visits, url.pathname + url.search);
          connected();
        }
        return serve(request);
      },
    });
const url = new URL("/sky_view", service?.url ?? "https://world-xmu-xiangan.leikunx.com");
console.log("Test service", url.href);
let device = "";
try {
  device = await run(
    [
      "simctl",
      "create",
      "Xiang’an QA " + process.pid,
      "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      runtime,
    ],
    true,
  );
  console.log("Disposable iPhone", device, runtime);
  await run(["simctl", "bootstatus", device, "-b"]);
  for (let attempt = 1; attempt <= 3 && !visits; attempt++) {
    if (attempt > 1) await run(["simctl", "launch", device, "com.apple.mobilesafari"]);
    await run(["simctl", "openurl", device, url.href]);
    if (publicTest) break;
    await Promise.race([opened, Bun.sleep(10000 * attempt)]);
  }
  if (!publicTest && !visits) throw Error("Safari did not reach the Xiang’an preview");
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
  if (!publicTest && visits < 2) throw Error("Safari must reload the campus after moving.");
} finally {
  await service?.stop(true);
  if (device) {
    await run(["simctl", "shutdown", device]).catch(() => {});
    await run(["simctl", "delete", device]);
  }
}
