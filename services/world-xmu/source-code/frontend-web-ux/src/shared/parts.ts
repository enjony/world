import { download, maxModelBytes, type AssetRequest } from "./download";
import type { warmPause } from "./warm";

// Count decimal bytes. Leave headroom for file formats and response headers.
export const partBytes = 98_000;
export type ResourceParts = { bytes: number; files: string[] };
export type ModelParts = ResourceParts & { raw: number };
export type PartProgress = (done: number, total: number) => void | Promise<void>;

export type PartSchedule = {
  progress?: PartProgress;
  // Pause the next read, retry or decode without reporting a failed piece
  // as completed. All three must respect the currently selected view.
  awaitSelection?: () => void | Promise<void>;
};

type Options = PartSchedule & {
  // A foreground consumer can claim a partially prepared model. All
  // remaining parts then use its priority, without restarting the first ones.
  speculative?: ReturnType<typeof warmPause>;
  request?: AssetRequest;
  protocol?: string;
  priority?: RequestPriority;
  signal?: AbortSignal;
  offlineFallback?: boolean;
};

// Disjoint destination slices avoid a second large allocation during assembly.
// A pending progress callback can pause scheduling without losing paid-for bytes.
export async function downloadParts(
  parts: ResourceParts,
  {
    progress,
    awaitSelection,
    speculative,
    request,
    protocol = (
      performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
    )?.nextHopProtocol,
    priority,
    signal,
    offlineFallback,
  }: Options = {},
) {
  if (
    !Number.isSafeInteger(parts.bytes) ||
    parts.bytes <= 0 ||
    parts.bytes > maxModelBytes ||
    parts.files.length !== Math.ceil(parts.bytes / partBytes)
  )
    throw new Error("资源文件清单不完整");
  signal?.throwIfAborted();
  // An approach queued behind two in-flight reads may be dropped before
  // it gets a slot. Allocate its compressed buffer only on the first read.
  let bytes: Uint8Array<ArrayBuffer> | undefined;
  const cancel = new AbortController();
  const abort = () => {
    cancel.abort();
    speculative?.retire();
  };
  signal?.addEventListener("abort", abort, { once: true });
  let next = 0,
    done = 0;
  async function read() {
    while (next < parts.files.length && !cancel.signal.aborted && !speculative?.retired) {
      const optional = speculative && !speculative.priority;
      if (optional) {
        const wait = speculative.reserve();
        if (wait) {
          await wait;
          continue;
        }
      }
      const index = next++;
      const offset = index * partBytes;
      try {
        bytes ??= new Uint8Array(parts.bytes);
        await download(parts.files[index]!, {
          request,
          priority: optional ? "low" : (speculative?.priority ?? priority),
          offlineFallback: optional || offlineFallback,
          canRetry: optional ? speculative.canRetry : undefined,
          beforeRetry: awaitSelection,
          signal: cancel.signal,
          target: bytes.subarray(offset, offset + partBytes),
        });
      } catch (error) {
        // Stop parked readers before a failed optional request frees a slot.
        speculative?.retire();
        throw error;
      } finally {
        if (optional) speculative.release();
      }
      if (awaitSelection && !cancel.signal.aborted) await awaitSelection();
      if (progress && !cancel.signal.aborted) await progress(++done, parts.files.length);
    }
  }
  try {
    // Park spare readers during speculation. A visit wakes all of them
    // immediately, even while both low-priority responses are in flight.
    const slots = protocol === "h2" || protocol?.startsWith("h3") ? 8 : 5;
    await Promise.all(Array.from({ length: Math.min(slots, parts.files.length) }, read));
    signal?.throwIfAborted();
    if (!bytes || next < parts.files.length) throw new Error("Preload retired");
    return bytes.buffer;
  } finally {
    signal?.removeEventListener("abort", abort);
    abort();
  }
}
