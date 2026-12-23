import { expect, test } from "bun:test";
import { checkBoot, openCampus, startupTimeout } from "./boot";

test("a failed simulator migration stops Safari startup even after a zero exit", () => {
  const waiting = "Status=2, isTerminal=NO, Elapsed=05:35.\n\tWaiting on Data Migration\n";
  expect(() =>
    checkBoot(waiting + "Status=3, isTerminal=YES, Elapsed=07:04.\n\tData Migration Failed\n"),
  ).toThrow("migration failed");
  expect(() => checkBoot("Status=3, isTerminal=YES, Elapsed=01:45.")).toThrow("migration failed");
  expect(() =>
    checkBoot(waiting + "Status=4294967295, isTerminal=YES.\n\tFinished\n"),
  ).not.toThrow();
  expect(() => checkBoot("Device already booted, nothing to do.")).not.toThrow();
});

test("a visit during a delayed SpringBoard launch does not create another tab", async () => {
  expect(startupTimeout("NSPOSIXErrorDomain, code=60", null)).toBe(true);
  expect(startupTimeout("", "SIGTERM")).toBe(true);
  expect(startupTimeout("NSPOSIXErrorDomain, code=600", null)).toBe(false);
  expect(startupTimeout("invalid device", null)).toBe(false);
  const commands: string[] = [];
  await openCampus(
    async (cmd) => commands.push(cmd),
    async () => commands.includes("launch"),
  );
  expect(commands).toEqual(["openurl", "launch"]);
});

test("startup requires a real visit even after timeouts, and preserves hard errors", async () => {
  const commands: string[] = [];
  await expect(
    openCampus(
      async (cmd) => commands.push(cmd),
      async () => false,
    ),
  ).rejects.toThrow("never reached");
  expect(commands).toEqual(["openurl", "launch", "openurl", "launch", "openurl"]);
  await expect(
    openCampus(
      async () => {
        throw Error("invalid device");
      },
      async () => true,
    ),
  ).rejects.toThrow("invalid device");
});
