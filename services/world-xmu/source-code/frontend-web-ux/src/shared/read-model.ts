import { expandModel, type ModelEncoding, type PackedModel } from "./expand-model";
import { downloadParts, type ModelParts, type PartSchedule } from "./parts";
import { MissingTransfer, yieldForInput } from "./download";
import { canWarm, onWarmChange } from "./warm";

// Initialization and the last district pieces can finish in either order.
// Use one deadline for the handshake and decode. A worker can also fail
// before the download completes, when there is no consumer to notify yet.
function startDecoder() {
  const worker = new Worker(new URL("./model-worker.ts", import.meta.url), { type: "module" });
  let input: PackedModel | undefined;
  let finish: ((bytes?: ArrayBuffer) => void) | undefined;
  let ready = false;
  let closed = false;
  const deadline = setTimeout(() => close(), 45_000);
  function close(bytes?: ArrayBuffer) {
    if (closed) return;
    closed = true;
    clearTimeout(deadline);
    worker.terminate();
    finish?.(bytes);
  }
  function send() {
    if (!input || !ready || closed) return;
    // Keep the compressed input for a local retry on worker failure.
    try {
      worker.postMessage(input);
    } catch {
      close();
    }
  }
  worker.onmessage = ({ data }) => {
    if (data === "ready" && !ready) {
      ready = true;
      send();
    } else if (ready && input && data instanceof ArrayBuffer && data.byteLength === input.raw) {
      close(data);
    } else close();
  };
  worker.onmessageerror = () => close();
  worker.onerror = (event) => {
    event.preventDefault();
    close();
  };
  return {
    close,
    decode(model: PackedModel) {
      return new Promise<ArrayBuffer>((resolve, reject) => {
        finish = (bytes) => (bytes ? resolve(bytes) : reject(new Error("无法解码模型")));
        if (closed) return finish();
        input = model;
        send();
      });
    },
  };
}

export async function readModel(
  parts: ModelParts,
  encoding: ModelEncoding,
  {
    background,
    offlineFallback,
    progress,
    awaitSelection,
    preload,
  }: PartSchedule & {
    background: boolean;
    offlineFallback?: boolean;
    preload?: Promise<ArrayBuffer>;
  },
) {
  const large = parts.raw > 2 * 1024 * 1024;
  let decoder: ReturnType<typeof startDecoder> | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let watch: AbortController | undefined;
  function stopWaiting() {
    clearTimeout(idle);
    watch?.abort();
  }
  function release() {
    stopWaiting();
    decoder?.close();
    decoder = undefined;
  }
  // A save or tour explicitly needs its district, even on a metered
  // connection. Background transfers still follow the current selection.
  const committed = !background && !awaitSelection;
  const mayPrepare = () => (committed ? !document.hidden && navigator.onLine !== false : canWarm());
  // Only overlap the selected district after receiving its first valid
  // part. Never hold a parked transfer's scratch space indefinitely.
  function prepare(done: number, total: number) {
    const pending = progress?.(done, total);
    if (done === 1 && total > 1 && mayPrepare()) {
      try {
        decoder = startDecoder();
        idle = setTimeout(release, 5000);
        watch = new AbortController();
        onWarmChange(() => {
          if (!mayPrepare()) release();
        }, watch.signal);
        window.addEventListener("offline", release, { signal: watch.signal });
      } catch {
        release();
      }
    }
    return pending;
  }
  const get = () =>
    downloadParts(parts, {
      priority: background ? "low" : "high",
      progress:
        large && encoding === "siming" && (awaitSelection || committed) ? prepare : progress,
      awaitSelection,
      offlineFallback,
    });
  let model: PackedModel;
  try {
    const buffer = preload
      ? await preload.catch((error) => {
          if (error instanceof MissingTransfer) throw error;
          return get();
        })
      : await get();
    model = { buffer, raw: parts.raw, encoding };
    if (large) {
      stopWaiting();
      try {
        decoder ??= startDecoder();
        return await decoder.decode(model);
      } catch (error) {
        console.warn("模型解码进程不可用", error);
      }
    }
  } finally {
    release();
  }
  if (background) await yieldForInput();
  // The game never needs the full terrain codec. The worker bundles it,
  // so only a failed or unavailable worker needs this separate module.
  if (encoding !== "site") return expandModel(model);
  const { unpackSite } = await import("../campus/site-transfer").catch((cause) => {
    // Module failures can stick for the lifetime of the page. Let the
    // visitor refresh instead of fetching all the terrain parts again.
    throw new MissingTransfer("site-transfer", { cause });
  });
  return expandModel(model, unpackSite);
}
