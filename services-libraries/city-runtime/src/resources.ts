// Vite and production share one ordered table of versioned model and survey chunks.
export type Source = string | readonly (readonly [string, number])[];
type Connection = Partial<EventTarget> & {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
};
type Network = Navigator & { connection?: Connection };
type Priority = "high" | "low" | "paused";
type Job = {
  url: string;
  size: number;
  // A map choice temporarily promotes a chunk without taking ownership
  // away from the walker, a second visit or an existing background read.
  priority?: Priority;
  visits: number;
  phase: "queued" | "loading" | "done";
  controller?: AbortController;
  promise: Promise<ArrayBuffer>;
  resolve: (bytes: ArrayBuffer) => void;
  reject: (error: unknown) => void;
};
const priorityOf = (job: Job) => (job.visits ? "high" : job.priority);
const urlsOf = (source: Source) =>
  typeof source === "string" ? [source] : source.map(([url]) => url);

export function canPrefetch() {
  const network = (navigator as Network).connection;
  return (
    !document.hidden &&
    navigator.onLine !== false &&
    !network?.saveData &&
    !/^(slow-2g|2g|3g)$/.test(network?.effectiveType ?? "") &&
    (network?.downlink == null || network.downlink > 1.5) &&
    new URLSearchParams(location.search).get("prefetch") !== "0"
  );
}

export class Resources {
  private jobs = new Map<string, Job>();
  private nearby?: Set<string>;
  private listening = false;
  private retry = new Set<string>();
  constructor(
    private allowed = canPrefetch,
    private get: (url: string, options: RequestInit) => Promise<Response> = (url, options) =>
      fetch(url, options),
    private idleMs = 30_000,
  ) {}
  private request(url: string, size: number, background: boolean, visit: boolean) {
    let job = this.jobs.get(url);
    if (!job) {
      let resolve!: (b: ArrayBuffer) => void, reject!: (e: unknown) => void;
      const promise = new Promise<ArrayBuffer>((ok, no) => {
        resolve = ok;
        reject = no;
      });
      job = {
        url,
        size,
        visits: 0,
        phase: "queued",
        promise,
        resolve,
        reject,
      };
      this.jobs.set(url, job);
    }
    if (visit) job.visits++;
    else if (!background) job.priority = "high";
    else job.priority ??= "low";
    return job;
  }
  private async run(job: Job) {
    job.phase = "loading";
    const controller = new AbortController();
    job.controller = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const stop = () => {
      clearTimeout(timer);
      void reader?.cancel().catch(() => {});
    };
    const fail = (error: unknown) => {
      this.jobs.delete(job.url);
      this.retry.add(job.url);
      job.reject(error);
    };
    // Pause retains the job. An idle transfer instead releases its slot
    // and rejects every reader, even if the transport ignores abort.
    const expire = () => {
      controller.abort();
      fail(Error("资源载入超时 " + job.url));
      this.pump();
    };
    const progress = () => {
      clearTimeout(timer);
      timer = setTimeout(expire, this.idleMs);
    };
    controller.signal.addEventListener("abort", stop, { once: true });
    progress();
    try {
      const res = await this.get(job.url, {
        signal: controller.signal,
        cache: this.retry.has(job.url) ? "reload" : undefined,
        priority: priorityOf(job),
      } as RequestInit);
      controller.signal.throwIfAborted();
      if (!res.ok) throw Error("资源载入失败 " + res.status + " " + job.url);
      if (!res.body) throw Error("资源不完整 " + job.url);
      reader = res.body.getReader();
      progress();
      // Count decoded bytes, including compressed HTTP responses. Keep
      // partial data local to this attempt and bound it by the manifest.
      const body = new Uint8Array(job.size || 99_999);
      let offset = 0;
      for (;;) {
        const { value, done } = await reader.read();
        controller.signal.throwIfAborted();
        if (done) break;
        if (!value.byteLength) continue;
        if (offset + value.byteLength > body.length) throw Error("资源不完整 " + job.url);
        body.set(value, offset);
        offset += value.byteLength;
        progress();
      }
      clearTimeout(timer);
      if (!offset || (job.size && offset !== job.size)) throw Error("资源不完整 " + job.url);
      const bytes = job.size ? body.buffer : body.slice(0, offset).buffer;
      // A truncated or stale immutable response must never poison subsequent
      // visits. Match the source digest used in assets.ts on secure origins.
      const hash = /-([a-f0-9]{8})\.(?:bin|glb)$/.exec(job.url)?.[1];
      if (hash && globalThis.crypto?.subtle) {
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        if (new DataView(digest).getUint32(0) !== Number.parseInt(hash, 16))
          throw Error("资源校验失败 " + job.url);
      }
      controller.signal.throwIfAborted();
      this.retry.delete(job.url);
      job.phase = "done";
      job.resolve(bytes);
    } catch (e) {
      if (controller.signal.aborted) job.phase = "queued";
      else {
        stop();
        fail(e);
      }
    } finally {
      clearTimeout(timer);
      controller.signal.removeEventListener("abort", stop);
      reader?.releaseLock();
      job.controller = undefined;
      this.pump();
    }
  }
  // Limit speculative requests, including ones queued by a module import
  // that finished after travel. Foreground reads always bypass this filter.
  prefetchOnly(sources: Source[]) {
    const next = new Set(sources.flatMap(urlsOf));
    if (this.nearby?.size === next.size && [...next].every((url) => this.nearby!.has(url))) return;
    this.nearby = next;
    this.pump();
  }
  // Update the whole group before dispatching any work. Even if one part
  // failed, its in-flight siblings still belong to the same destination.
  prioritize(sources: Source[], priority: Priority) {
    let changed = false;
    for (const source of sources) {
      for (const url of urlsOf(source)) {
        const job = this.jobs.get(url);
        if (!job || job.phase === "done" || job.priority === priority) continue;
        job.priority = priority;
        changed = true;
      }
    }
    if (changed) this.pump();
  }
  readonly pump = () => {
    const active = [...this.jobs.values()].filter((j) => j.phase === "loading");
    const permitted = this.allowed();
    const eligible = (j: Job) =>
      permitted && priorityOf(j) === "low" && (!this.nearby || this.nearby.has(j.url));
    const prefetched = active.filter(eligible);
    for (const job of active)
      if (priorityOf(job) !== "high" && !eligible(job)) job.controller?.abort();
    for (const job of prefetched.slice(2)) job.controller?.abort();
    // A foreground request may arrive in the very call that unblocks
    // background work. Check both active and newly dispatched requests.
    let slots = 6 - active.length;
    const waiting = [...this.jobs.values()].filter((j) => j.phase === "queued");
    for (const job of waiting) {
      if (priorityOf(job) !== "high") continue;
      if (slots <= 0) return;
      void this.run(job);
      slots--;
    }
    if (
      !permitted ||
      slots <= 0 ||
      active.some((j) => priorityOf(j) === "high") ||
      waiting.some((j) => priorityOf(j) === "high")
    )
      return;
    slots = Math.min(slots, 2 - prefetched.length);
    for (const job of waiting) {
      if (!eligible(job) || job.phase !== "queued" || slots <= 0) continue;
      void this.run(job);
      slots--;
    }
  };
  private async visit(jobs: Job[], ready: Promise<ArrayBuffer[]>, signal: AbortSignal) {
    let cancel!: () => void;
    const stopped = new Promise<never>((_, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
    });
    try {
      this.pump();
      return await Promise.race([ready, stopped]);
    } finally {
      signal.removeEventListener("abort", cancel);
      for (const job of jobs) {
        job.visits--;
        if (job.visits || job.priority || job.phase === "done" || this.jobs.get(job.url) !== job)
          continue;
        this.jobs.delete(job.url);
        job.controller?.abort();
      }
      this.pump();
    }
  }
  async read(source: Source, background = false, signal?: AbortSignal): Promise<ArrayBuffer> {
    signal?.throwIfAborted();
    if (!this.listening && typeof window !== "undefined") {
      this.listening = true;
      document.addEventListener("visibilitychange", this.pump);
      window.addEventListener("online", this.pump);
      window.addEventListener("offline", this.pump);
      (navigator as Network).connection?.addEventListener?.("change", this.pump);
    }
    const parts = typeof source === "string" ? [[source, 0] as const] : source;
    if (!parts.length) throw Error("Empty resource");
    // Validate the entire plan before submitting or promoting any chunk.
    const unique = new Set<string>();
    for (const [url, size] of parts) {
      if (
        !url ||
        unique.has(url) ||
        (typeof source !== "string" && (!Number.isInteger(size) || size < 1 || size >= 100_000))
      )
        throw Error("Invalid resource part " + url);
      const job = this.jobs.get(url);
      if (job && job.size !== size) throw Error("Resource length mismatch " + url);
      unique.add(url);
    }
    const jobs = parts.map(([url, size]) => this.request(url, size, background, !!signal));
    const ready = Promise.all(jobs.map((job) => job.promise));
    if (!signal) this.pump();
    const buffers = await (signal ? this.visit(jobs, ready, signal) : ready);
    signal?.throwIfAborted();
    if (buffers.length === 1) return buffers[0]!;
    const output = new Uint8Array(buffers.reduce((sum, b) => sum + b.byteLength, 0));
    let position = 0;
    for (const b of buffers) {
      output.set(new Uint8Array(b), position);
      position += b.byteLength;
    }
    return output.buffer;
  }
}
export const resources = new Resources();
