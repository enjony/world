import { browserChunks, moduleGroup } from "../development-automation/browser-chunks";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mapFile, mapFiles } from "./maps";
import { defineConfig } from "vite";
import { campusOverview } from "../development-automation/campus-overview";
import { gates } from "./src/pages/home/gates";

// The Blender sandbox and the walking game use different ground elevations.
// Extract just the gate bases used by the exported model, once on the workstation.
function gateBases() {
  const plan = JSON.parse(
    readFileSync(new URL("../../artifacts/rebuild/plan.json", import.meta.url), "utf8"),
  ) as {
    gates: { id: string; base: number }[];
  };
  const gateHeights = Object.fromEntries(plan.gates.map(({ id, base }) => [id, base]));
  for (const gate of gates) {
    if (!Number.isFinite(gateHeights[gate.id])) throw Error("Missing sandbox base for " + gate.id);
  }
  return gateHeights;
}

const port = Number(process.env.VITE_PORT ?? process.env.WORLD_XMU_VITE_PORT ?? 5298);
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  clearScreen: false,
  define: {
    __CAMPUS_GATE_HEIGHTS__: JSON.stringify(gateBases()),
  },
  plugins: [
    browserChunks(),
    {
      name: "entry-failure",
      apply: "build",
      transformIndexHtml(_html, { chunk }) {
        if (chunk?.name !== "main" && chunk?.name !== "campus") return;
        const fallback = new URL("./src/shared/entry-failure.js", import.meta.url);
        return [{ tag: "script", injectTo: "body", children: readFileSync(fallback, "utf8") }];
      },
    },
    {
      name: "game-entry-preloads",
      apply: "build",
      transformIndexHtml(_html, { chunk, bundle }) {
        if (chunk?.name !== "main" || !bundle) return;
        const files = new Set<string>();
        const styles = new Set<string>();
        function visit(file: string) {
          if (
            !bundle ||
            !chunk ||
            files.has(file) ||
            chunk.imports.includes(file) ||
            file === chunk.fileName
          )
            return;
          const source = bundle[file];
          if (source?.type !== "chunk") return;
          files.add(file);
          source.viteMetadata?.importedCss.forEach((css) => styles.add(css));
          source.imports.forEach(visit);
        }
        for (const name of chunk.dynamicImports) {
          const item = bundle[name];
          if (item?.type === "chunk" && item.name === "App") visit(name);
        }
        // Store later module URLs as inert metadata. The runtime requests a
        // group only when the player is entering the corresponding area.
        const districtFiles = new Set([...files, ...chunk.imports, chunk.fileName]);
        function later(name: string, roots: string[], known = new Set(districtFiles)) {
          const urls: string[] = [];
          function add(key: string) {
            if (!bundle || known.has(key)) return;
            const item = bundle[key];
            if (item?.type !== "chunk") return;
            known.add(key);
            urls.push("/" + key);
            item.viteMetadata?.importedCss.forEach((css) => {
              if (!known.has(css) && !styles.has(css)) {
                known.add(css);
                urls.push("/" + css);
              }
            });
            item.imports.forEach(add);
          }
          for (const item of Object.values(bundle!)) {
            if (item.type === "chunk" && roots.includes(item.name)) add(item.fileName);
          }
          return {
            tag: "meta",
            injectTo: "head" as const,
            attrs: { name: "xmu-" + name, content: urls.join(" ") },
          };
        }
        // A bus-map visit can skip the guide. Each destination needs its
        // own shared imports, even when a different menu lists them too.
        // Only the aerial view always goes through the guide.
        const district = later("district", ["ground", "scenery"], districtFiles);
        const guideFiles = new Set(districtFiles);
        // Leave the tiny launcher and its transfer code at the front of
        // the HTTP/1.1 queue. Also start the game CSS before App executes.
        return [
          district,
          later("guide", ["viewpoints", "scene-guide"], guideFiles),
          later("slopes", ["slope-map"]),
          later("transit", ["transit", "transit-map"]),
          later("monuments", ["monuments"]),
          later("bird", ["bird-view", "aerial-forest"], guideFiles),
          later("moto", ["moto"]),
          later("flight", ["flight-kit"]),
          later("surf", ["surf"]),
          later("images", ["images"]),
          ...[...styles].map((file) => ({
            tag: "link",
            injectTo: "head" as const,
            attrs: { rel: "preload", as: "style", crossorigin: "", href: "/" + file },
          })),
          ...[...files].map((file) => ({
            tag: "link",
            injectTo: "head" as const,
            attrs: { rel: "modulepreload", crossorigin: "", href: "/" + file },
          })),
        ];
      },
    },
    {
      name: "campus-map-downloads",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          // Serve the viewer in place. Its pathname distinguishes legacy bookmarks.
          if (req.url) req.url = req.url.replace(/^\/(?:sky-view|campus)(?=\?|$)/, "/campus.html");
          next();
        });
        server.middlewares.use("/assets/campus-overview.glb", async (_req, res, next) => {
          try {
            res.setHeader("Content-Type", "model/gltf-binary");
            res.end(await campusOverview());
          } catch (error) {
            next(error);
          }
        });
        for (const file of mapFiles) {
          server.middlewares.use("/assets/" + file, (_req, res) => {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(mapFile(file));
          });
        }
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    hmr: { port },
    proxy: { "/api": { target: "http://127.0.0.1:" + (process.env.PORT ?? 3022) } },
  },
  build: {
    outDir: fileURLToPath(new URL("../../dist/client", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      onwarn(warning, warn) {
        // Different graphics tiers can enter this graph through different
        // chunks. A chunk cycle can read a binding before it is initialized.
        if (warning.code === "CIRCULAR_CHUNK") throw Error(warning.message);
        warn(warning);
      },
      output: {
        onlyExplicitManualChunks: true,
        manualChunks: moduleGroup,
      },
    },
  },
});
