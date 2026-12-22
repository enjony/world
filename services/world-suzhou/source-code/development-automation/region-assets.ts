import { horizon } from "./horizon";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { digest } from "./assets";

// The offline survey is in spatial order. Group sparse neighbouring cells,
// keeping all pieces of a dense cell independently verifiable and cacheable.
export function surveyFiles(root: string, layer: "blocks" | "overview" | "horizon") {
  const path = resolve(
    root,
    "data/survey/region/" + (layer === "horizon" ? "blocks" : layer) + ".suz",
  );
  const source = layer === "horizon" ? horizon(readFileSync(path)) : readFileSync(path);
  const files = new Map<string, Buffer>();
  const index: [number[], [string, number]][] = [];
  const ids = new Set<number>();
  function emit(start: number, end: number, cells: number[]) {
    const bytes = source.subarray(start, end);
    if (!bytes.length || bytes.length > 96000) throw Error("Unexpected survey part size");
    const url = "/assets/sz-" + layer + "-" + files.size + "-" + digest(bytes).slice(0, 8) + ".bin";
    files.set(url, bytes);
    index.push([cells, [url, bytes.length]]);
  }
  if (layer !== "blocks") {
    for (let i = 0; i < source.length; i += 96000) emit(i, i + 96000, []);
  } else {
    let start = 0,
      offset = 0,
      sector = -1;
    let cells: number[] = [];
    while (offset < source.length) {
      const id = source.readUInt16LE(offset);
      const end = offset + 6 + source.readUInt32LE(offset + 2);
      if (
        end > source.length ||
        ids.has(id) ||
        source.toString("ascii", offset + 6, offset + 8) !== "SZ"
      )
        throw Error("Invalid survey cell " + id);
      ids.add(id);
      const next = (id >> 8) * 16 + ((id & 63) >> 2);
      if (cells.length && (next !== sector || end - start > 57000)) {
        emit(start, offset, cells);
        start = offset;
        cells = [];
      }
      sector = next;
      cells.push(id);
      offset = end;
    }
    emit(start, offset, cells);
  }
  return { source, path, files, index };
}

export function regionAssets(root: string): Plugin {
  const resources = new Map<string, Buffer>();
  let dev = false;
  const prefix = "virtual:suzhou-survey-";
  return {
    name: "suzhou-survey",
    configResolved(config) {
      dev = config.command === "serve";
    },
    resolveId(id) {
      if (id.startsWith(prefix)) return "\0" + id;
    },
    load(id) {
      if (!id.startsWith("\0" + prefix)) return;
      const layer = id.slice(1 + prefix.length);
      if (layer !== "blocks" && layer !== "overview" && layer !== "horizon")
        throw Error("Unknown city survey");
      const { path, index, files } = surveyFiles(root, layer);
      this.addWatchFile(path);
      for (const [url, source] of files) {
        if (dev) resources.set(url, source);
        else this.emitFile({ type: "asset", fileName: url.slice(1), source });
      }
      return "export default " + JSON.stringify(index);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const data = resources.get(req.url ?? "");
        if (!data) return next();
        res.setHeader("Content-Type", "application/octet-stream");
        res.end(data);
      });
    },
  };
}
