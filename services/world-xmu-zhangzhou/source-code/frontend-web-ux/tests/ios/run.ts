// Use a disposable simulator and a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
if (!(await Bun.file(join(client, "index.html")).exists())) throw Error("Build Zhangzhou first.");
const work = await mkdtemp(join(tmpdir(), "zhangzhou-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY: join(work, "zhangzhou"),
};
async function run(args: string[], capture = false) {
  const opening = args[0] === "simctl" && args[1] === "openurl";
  const child = Bun.spawn(["xcrun", ...args], {
    cwd: work,
    env,
    stdout: capture ? "pipe" : "inherit",
    stderr: opening ? "pipe" : "inherit",
  });
  const [text, issue, code] = await Promise.all([
    child.stdout ? new Response(child.stdout).text() : "",
    child.stderr ? new Response(child.stderr).text() : "",
    child.exited,
  ]);
  if (code)
    throw Error(
      "Failed to run xcrun " + args[0] + " " + args[1] + (issue ? "\n" + issue.trim() : ""),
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
const service = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(client) });
let device = "";
try {
  device = await run(
    [
      "simctl",
      "create",
      "Zhangzhou QA " + process.pid,
      "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      runtime,
    ],
    true,
  );
  console.log("Disposable iPhone", device, runtime);
  await run(["simctl", "bootstatus", device, "-b"]);
  // A cold SpringBoard can still time out on its first URL after bootstatus.
  // Retry only this local navigation, never a failed Safari assertion.
  for (let attempt = 1; ; attempt++) {
    try {
      await run(["simctl", "openurl", device, service.url.href + "?place=gate&prefetch=0"]);
      break;
    } catch (error) {
      if (attempt >= 3 || !/NSPOSIXErrorDomain, code=60\b/.test(String(error))) throw error;
      console.warn("simctl openurl timed out after boot, retrying on the same device", attempt);
      await Bun.sleep(1500 * attempt);
    }
  }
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
} finally {
  await service.stop(true);
  if (device) {
    await run(["simctl", "shutdown", device]).catch(() => {});
    await run(["simctl", "delete", device]);
  }
}
