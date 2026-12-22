export type AssetRequest = (file: string, options: RequestInit) => Promise<Response>;

export class MissingTransfer extends Error {}

// Match the release receiver before allocating space for a model.
export const maxModelBytes = 192 * 1024 * 1024;

type DownloadOptions = {
  request?: AssetRequest;
  signal?: AbortSignal;
  target?: Uint8Array<ArrayBuffer>;
  idleMs?: number;
  priority?: RequestPriority;
  offlineFallback?: boolean;
  canRetry?: () => boolean;
  beforeRetry?: () => void | Promise<void>;
};

// Give a visible page time to paint between expensive model operations.
// A tab can be hidden during the wait, suspending animation callbacks.
export function yieldForInput() {
  if (document.hidden) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const frame = requestAnimationFrame(resume);
    document.addEventListener("visibilitychange", resume);
    function resume() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resume);
      resolve();
    }
  });
}

// The transfer transforms preserve the GLB header. Content-Length may
// describe Brotli or gzip, so size the buffer from the decoded header.
function modelBuffer(file: string, prefix: Uint8Array) {
  const header = new DataView(prefix.buffer, prefix.byteOffset, prefix.byteLength);
  const size = header.getUint32(8, true);
  const json = header.getUint32(12, true);
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    size > maxModelBytes ||
    json < 4 ||
    (size | json) % 4 !== 0 ||
    json + 20 > size ||
    header.getUint32(16, true) !== 0x4e4f534a
  )
    throw new Error(file + " invalid model header");
  const bytes = new Uint8Array(size);
  bytes.set(prefix);
  return bytes;
}

async function read(
  file: string,
  { request = fetch, signal, target, priority, idleMs = 45_000 }: DownloadOptions,
  retry: boolean,
) {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  let timer = setTimeout(abort, idleMs);
  try {
    const response = await request(file, {
      signal: controller.signal,
      priority,
      cache: retry ? "reload" : "default",
    });
    if (response.status === 404 && /\.(bin|part)$/.test(file)) throw new MissingTransfer(file);
    if (!response.ok || !response.body) throw new Error(file + " HTTP " + response.status);
    const reader = response.body.getReader();
    // Release parts already have a destination. Source GLBs need only a
    // small prefix until the complete header arrives, even if fragmented.
    let bytes = target ?? new Uint8Array(20);
    let offset = 0;
    for (;;) {
      clearTimeout(timer);
      timer = setTimeout(abort, idleMs);
      const { done, value } = await reader.read();
      if (done) break;
      const end = offset + value.byteLength;
      if (!target && offset < 20 && end >= 20) {
        bytes.set(value.subarray(0, 20 - offset), offset);
        bytes = modelBuffer(file, bytes);
      }
      if (end > bytes.length)
        throw new Error(target ? "资源文件大小异常" : file + " oversized model");
      bytes.set(value, offset);
      offset = end;
    }
    if (offset !== bytes.length)
      throw new Error(target ? "资源文件不完整" : file + " incomplete model");
    // A same-size response can still be corrupt or belong to another
    // terrain part. Hash the exact destination view before in-place decode.
    const expected = /-([a-f0-9]{16})\.(?:bin|part)$/.exec(file)?.[1];
    if (expected && globalThis.crypto?.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      if (new DataView(digest).getBigUint64(0) !== BigInt("0x" + expected))
        throw new Error(file + " checksum mismatch");
    }
    return bytes;
  } catch (error) {
    abort();
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

// Multipart requests have a cancellation signal even for required assets.
// A failed sibling or a changed selection must release the offline wait.
function waitForConnection(signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function online() {
      signal?.removeEventListener("abort", abort);
      resolve();
    }
    function abort() {
      window.removeEventListener("online", online);
      reject(signal?.reason);
    }
    window.addEventListener("online", online, { once: true });
    signal?.addEventListener("abort", abort, { once: true });
  });
}

// Retain the successful pieces while retrying only the failed response.
// A retired hash needs a fresh page, never an inconsistent set of pieces.
export async function download(file: string, options: DownloadOptions = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await read(file, options, attempt > 0);
    } catch (error) {
      if (error instanceof MissingTransfer || options.signal?.aborted || attempt >= 2) throw error;
      if (navigator.onLine === false) {
        if (options.offlineFallback) throw error;
        await waitForConnection(options.signal);
      } else await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      // During backoff the player may have moved away, hidden the page
      // or switched to a metered connection. Recheck before using the slot.
      options.signal?.throwIfAborted();
      if (options.beforeRetry) await options.beforeRetry();
      if (options.canRetry && !options.canRetry()) throw error;
    }
  }
}
