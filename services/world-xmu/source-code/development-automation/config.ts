import { resolve } from "node:path";
export const root = resolve(import.meta.dir, "../..");
export const configFile = resolve(root, "source-code/frontend-web-ux/vite.config.ts");
export const output = resolve(root, process.env.BUILD_OUTPUT_ROOT ?? "dist");
