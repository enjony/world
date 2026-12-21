import { $ } from "bun";
await $`bun --bun prettier --write source-code package.json tsconfig.json not-code/README.md`;
