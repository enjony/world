// Compile only the laboratory entry point, in a private throwaway directory.
// It goes through the same Three.js splitting, previews, and loaders as the
// walk. No diagnostic HTML or camera controls are copied into dist/client.
import { build } from "vite";
import { resolve } from "node:path";
import { web, options } from "../../development-automation/config";

const scratch = process.argv[2];
if (!scratch) throw Error("Pass temporary build directory");
await build({
  ...options,
  logLevel: "warn",
  build: {
    ...options.build,
    outDir: resolve(scratch, "client"),
    emptyOutDir: false,
    rollupOptions: { ...options.build?.rollupOptions, input: resolve(web, "tests/inspect.html") },
  },
});
