import { hostname } from "node:os";
import { posix } from "node:path";

// Keep the production host a receiver only, even if invoked from a different checkout.
export function requireLocalBuild(
  directory: string,
  machine = hostname(),
  system: string = process.platform,
) {
  if (
    machine.toLowerCase().split(".")[0] === "vm-world-leikunx" ||
    (system === "linux" && /^\/srv\/world(?:\/|$)/.test(posix.resolve(directory)))
  ) {
    throw new Error("Build and package on a workstation, outside the Azure production host");
  }
}
