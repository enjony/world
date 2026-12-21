import { $ } from "bun";
await $`bun --bun tsc --noEmit`;
await $`bun --bun prettier --check source-code package.json tsconfig.json not-code/README.md`;
