type Part = readonly [url: string, length: number];
export type Resource = string | { full: Part[]; compact?: Part[] };
type Job = { request: Promise<ArrayBuffer>; controller: AbortController; background: boolean };
type Link = EventTarget & {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
};
type Transfer = (url: string, options: RequestInit) => Promise<Response>;
type RetryStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const retryKey = "world-xmu-malaysia.v1.failed-assets";

// Only campusAssets emits these names. Dev URLs, JS and CSS use other conventions.
const digestName = /^\/assets\/[\w-]+-([\w-]{8})\.(?:glb|bin|webp)$/;
async function verify(data: ArrayBuffer, expected: string, url: string) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return; // Non-secure LAN previews still check length and decoding.
  const digest = await subtle.digest("SHA-256", data);
  const prefix = btoa(String.fromCharCode(...new Uint8Array(digest, 0, 6)))
    .replaceAll("+", "-")
    .replaceAll("/", "_");
  if (prefix !== expected) throw Error("Incorrect digest for " + url);
}

function parts(asset: Resource, compact = false): readonly Part[] {
  if (typeof asset === "string") return [[asset, 0]];
  return compact && asset.compact ? asset.compact : asset.full;
}

export function economical(link?: Partial<Link>) {
  return !!(
    link &&
    (link.saveData ||
      /^(slow-2g|2g|3g)$/.test(link.effectiveType ?? "") ||
      (link.downlink ?? Infinity) < 1.5 ||
      (link.rtt ?? 0) >= 500)
  );
}

// One cache for the two views. Only explicit requests can start immediately.
// Background work is bounded in *parts*, even for a multi-part model.
export class Downloads {
  private active = new Map<string, Job>();
  private cache = new Map<string, ArrayBuffer>();
  private failed = new Set<string>();
  private restored = false;
  private wanted = new Map<string, Part>();
  // A restored flight can clear the query string on its first frame, before
  // connect() enables the queue. Keep the entry URL's preference for this page.
  private readonly optOut =
    new URLSearchParams(globalThis.location?.search).get("prefetch") === "0";
  private enabled = false;
  private finished = () => {};

  constructor(
    private transfer: Transfer = (url, options) => fetch(url, options),
    private store: () => RetryStore = () => window.sessionStorage,
  ) {}

  // A malformed immutable 200 may survive restarting the page. Keep only the
  // failed build URLs for this tab and bypass HTTP cache on the next demand.
  private requiresReload([url, size]: Part) {
    if (!this.restored && size && digestName.test(url)) {
      this.restored = true;
      try {
        const saved = this.store().getItem(retryKey);
        if (saved) for (const item of saved.split("\n")) this.failed.add(item);
      } catch {
        // Session storage is optional. The in-memory list still works.
      }
    }
    return this.failed.has(url);
  }

  private mark(url: string, failed: boolean) {
    if (this.failed.has(url) === failed) return;
    if (failed) this.failed.add(url);
    else this.failed.delete(url);
    if (!this.restored) return;
    try {
      if (this.failed.size) this.store().setItem(retryKey, [...this.failed].join("\n"));
      else this.store().removeItem(retryKey);
    } catch {
      // Storage can become unavailable after the first read.
    }
  }

  connect() {
    if (this.optOut) return;
    const connection = (navigator as Navigator & { connection?: Link }).connection;
    const check = () => this.allow(!document.hidden && navigator.onLine && !economical(connection));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    connection?.addEventListener("change", check);
    check();
  }

  allow(enabled: boolean) {
    this.enabled = enabled;
    this.pump();
  }

  nearby(resources: Resource[], onProgress = () => {}) {
    this.finished = onProgress;
    this.wanted.clear();
    for (const asset of resources) {
      for (const part of parts(asset)) {
        if (!this.cache.has(part[0]) && !this.requiresReload(part)) this.wanted.set(part[0], part);
      }
    }
    this.pump();
  }

  has(asset: Resource) {
    return parts(asset).every(([url]) => this.cache.has(url));
  }

  read(asset: Resource, compact = false) {
    return this.decode(asset, compact, (data) => data);
  }

  async decode<T>(
    asset: Resource,
    compact: boolean,
    decode: (data: ArrayBuffer) => T | Promise<T>,
  ): Promise<T> {
    const list = parts(asset, compact);
    const buffers = await Promise.all(list.map((p) => this.request(p, false)));
    let data = buffers[0]!;
    if (buffers.length !== 1) {
      const bytes = new Uint8Array(buffers.reduce((sum, b) => sum + b.byteLength, 0));
      let cursor = 0;
      for (const b of buffers) {
        bytes.set(new Uint8Array(b), cursor);
        cursor += b.byteLength;
      }
      data = bytes.buffer;
    }
    try {
      return await decode(data);
    } catch (error) {
      // An older decoder may settle after a replacement has succeeded.
      list.forEach(([url], index) => {
        if (this.cache.get(url) !== buffers[index]) return;
        this.cache.delete(url);
        this.mark(url, true);
      });
      throw error;
    }
  }

  private request(part: Part, background: boolean) {
    const [url, size] = part;
    const hit = this.cache.get(url);
    if (hit) return Promise.resolve(hit);
    const current = this.active.get(url);
    if (current) {
      // Promote, never abort a transfer that an explicit action now needs.
      if (!background) current.background = false;
      return current.request;
    }
    const digest = size ? digestName.exec(url)?.[1] : undefined;
    const controller = new AbortController();
    const request = this.transfer(url, {
      priority: background ? "low" : "high",
      cache: this.requiresReload(part) ? "reload" : "default",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error("Cannot load " + url + " (" + response.status + ")");
        const data = await response.arrayBuffer();
        if (!data.byteLength || (size && data.byteLength !== size))
          throw Error("Incorrect length for " + url);
        if (digest && !controller.signal.aborted) await verify(data, digest, url);
        if (controller.signal.aborted) throw new DOMException("Cancelled", "AbortError");
        this.mark(url, false);
        this.cache.set(url, data);
        return data;
      })
      .catch((error) => {
        if (!controller.signal.aborted) this.mark(url, true);
        throw error;
      })
      .finally(() => {
        // A cancelled prefetch can already have been replaced by a fresh read.
        if (this.active.get(url)?.controller !== controller) return;
        this.active.delete(url);
        this.wanted.delete(url);
        this.pump();
      });
    this.active.set(url, { request, controller, background });
    return request;
  }

  private pump() {
    let pending = 0,
      foreground = false;
    for (const [url, job] of this.active) {
      // One failed part rejects read() while the other parts can still be in flight.
      if (!job.background) {
        foreground = true;
        continue;
      }
      if (!this.enabled || !this.wanted.has(url)) {
        this.active.delete(url);
        job.controller.abort();
      } else pending++;
    }
    if (!this.enabled || foreground) return;
    for (const [url, part] of this.wanted) {
      if (pending >= 2) return;
      if (this.active.has(url) || this.cache.has(url)) continue;
      pending++;
      void this.request(part, true).then(
        () => this.finished(),
        () => {
          /* Demand retries a failed hint. */
        },
      );
    }
  }
}

export const downloads = new Downloads();
