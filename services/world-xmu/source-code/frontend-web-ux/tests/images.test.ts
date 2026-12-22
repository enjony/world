import { expect, spyOn, test } from "bun:test";
import { imageBlob, referenceUrl, textureImage } from "../src/shared/images";
import { partBytes, type ResourceParts } from "../src/shared/parts";
import { warmBrowser } from "./warm-browser";
import { whenWarm } from "../src/shared/warm";

test("a discarded texture can withdraw its callback while the connection is metered", () => {
  const browser = warmBrowser();
  const ready: string[] = [];
  try {
    browser.saveData(true);
    const discard = whenWarm(() => ready.push("gate"));
    whenWarm(() => ready.push("district"));
    expect(ready).toEqual([]);
    discard?.();
    browser.saveData(false);
    browser.saveData(true);
    browser.saveData(false);
    expect(ready).toEqual(["district"]);
  } finally {
    browser.restore();
  }
});

const path = "/assets/projection-test.webp";
const globals: {
  fetch: (url: RequestInfo | URL, options?: RequestInit) => Promise<Response>;
  __IMAGE_PARTS__?: Record<string, ResourceParts>;
} = globalThis;
const fixture = { bytes: partBytes + 4, files: ["/assets/a.part", "/assets/b.part"] };

test("reference sheets are assembled on demand, preserve byte order and release the displayed URL", async () => {
  const browser = warmBrowser();
  const request = spyOn(globals, "fetch").mockImplementation(async (input) => {
    if (input === fixture.files[0]) {
      await Bun.sleep(5);
      return new Response(new Uint8Array(partBytes).fill(17));
    }
    return new Response("tail");
  });
  const revoke = spyOn(URL, "revokeObjectURL");
  const selection = new AbortController();
  try {
    expect(await referenceUrl(path, selection.signal)).toBe(path);
    expect(request).not.toHaveBeenCalled();
    globals.__IMAGE_PARTS__ = { [path]: fixture };
    const blob = await imageBlob(path);
    expect(blob.type).toBe("image/webp");
    expect(blob.size).toBe(fixture.bytes);
    expect((await blob.bytes())[0]).toBe(17);
    expect(await blob.slice(partBytes).text()).toBe("tail");
    expect(request.mock.calls.map(([, options]) => options?.priority)).toEqual(["low", "low"]);
    const url = await referenceUrl(path, selection.signal);
    expect(url).toStartWith("blob:");
    expect(request.mock.calls.slice(-2).map(([, options]) => options?.priority)).toEqual([
      "high",
      "high",
    ]);
    expect(revoke).not.toHaveBeenCalled();
    selection.abort();
    expect(revoke).toHaveBeenCalledWith(url);
    await expect(referenceUrl(path, selection.signal)).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(4);
  } finally {
    selection.abort();
    delete globals.__IMAGE_PARTS__;
    revoke.mockRestore();
    request.mockRestore();
    browser.restore();
  }
});

test("a paused atlas retains slices, blocks the next texture and lets a selected photo open", async () => {
  const browser = warmBrowser();
  const selection = new AbortController();
  const held = Promise.withResolvers<void>();
  const surfaces = "/assets/materials/surfaces-v1.webp";
  const relief = "/assets/materials/relief-v1.webp";
  const files = ["surface0", "surface1", "surface2", "surface3"];
  const reads: string[] = [];
  const request = spyOn(globals, "fetch").mockImplementation(async (file, options) => {
    reads.push(file + " " + options?.priority);
    if (options?.priority === "low") await held.promise;
    return new Response(new Uint8Array(partBytes));
  });
  try {
    globals.__IMAGE_PARTS__ = {
      [surfaces]: { files, bytes: files.length * partBytes },
      [relief]: { files: ["relief0"], bytes: partBytes },
      [path]: { files: ["photo0"], bytes: partBytes },
    };
    const first = imageBlob(surfaces);
    const started = ["surface0 low", "surface1 low"];
    expect(reads).toEqual(started);
    browser.saveData(true);
    held.resolve();
    await Bun.sleep(0);
    const second = imageBlob(relief);
    const url = await referenceUrl(path, selection.signal);
    expect(url).toStartWith("blob:");
    expect(reads).toEqual([...started, "photo0 high"]);
    browser.page.hidden = true;
    browser.saveData(false);
    await Bun.sleep(0);
    expect(reads).toHaveLength(3);
    browser.page.hidden = false;
    browser.page.dispatchEvent(new Event("visibilitychange"));
    expect((await first).size).toBe(files.length * partBytes);
    expect((await second).size).toBe(partBytes);
    expect(reads.slice(3).sort()).toEqual(["relief0 low", "surface2 low", "surface3 low"]);
  } finally {
    held.resolve();
    selection.abort();
    delete globals.__IMAGE_PARTS__;
    request.mockRestore();
    browser.restore();
  }
});

test("changing selection stops all previous sheet transfers without creating a URL", async () => {
  let stopped = 0;
  const request = spyOn(globals, "fetch").mockImplementation(
    (_, options) =>
      new Promise<Response>((_, reject) => {
        options!.signal!.addEventListener("abort", () => {
          stopped++;
          reject(new Error("cancelled"));
        });
      }),
  );
  const make = spyOn(URL, "createObjectURL");
  const selection = new AbortController();
  try {
    globals.__IMAGE_PARTS__ = { [path]: fixture };
    const pending = referenceUrl(path, selection.signal);
    selection.abort();
    await expect(pending).rejects.toThrow();
    expect(stopped).toBe(2);
    expect(make).not.toHaveBeenCalled();
  } finally {
    selection.abort();
    delete globals.__IMAGE_PARTS__;
    make.mockRestore();
    request.mockRestore();
  }
});

test("simultaneous texture consumers share decoding, a failed decode releases its URL and allows retry", async () => {
  const browser = warmBrowser();
  const request = spyOn(globals, "fetch").mockImplementation(async () => new Response("webp"));
  const revoke = spyOn(URL, "revokeObjectURL");
  const original = Object.getOwnPropertyDescriptor(globalThis, "Image");
  let decodes = 0;
  class MockImage {
    async decode() {
      if (++decodes === 1) throw new Error("malformed");
    }
  }
  try {
    Object.defineProperty(globalThis, "Image", { configurable: true, value: MockImage });
    // Successfully decoded textures survive repeated tests in the same tab.
    const texture = "/assets/materials/test-" + crypto.randomUUID() + ".webp";
    const first = textureImage(texture);
    expect(textureImage(texture)).toBe(first);
    await expect(first).rejects.toThrow("malformed");
    expect(revoke).toHaveBeenCalledTimes(1);
    const image = await textureImage(texture);
    expect(await textureImage(texture)).toBe(image);
    expect(request).toHaveBeenCalledTimes(2);
    expect(revoke).toHaveBeenCalledTimes(2);
  } finally {
    if (original) Object.defineProperty(globalThis, "Image", original);
    else Reflect.deleteProperty(globalThis, "Image");
    revoke.mockRestore();
    request.mockRestore();
    browser.restore();
  }
});
