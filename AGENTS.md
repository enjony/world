# World repository

- Each service owns its `package.json` and `bun.lock` in `services/<name>`. Use Bun 1.4.2. Keep frontend, backend and build adapters in `source-code/frontend-web-ux`, `source-code/backend-service` and `source-code/development-automation`. Place tests in the owning area's `tests/` directory. Keep service docs under `not-code/`.
- Put reusable packages in `services-libraries/<name>` with an `@libraries/<name>` package name. Install dependencies from the owning service after changing a local package. Keep the root commands dependency-free.
- Run `bun run build:dev` from the root before publication. Choose browser tests from the affected routes and their shared dependencies. Use an isolated `WORLD_XMU_DATA_DIRECTORY` for game tests. Build output is `services/<name>/dist/client/`. Build, compress and package only on a workstation. The Azure host receives verified artifacts and runs Nginx plus the Bun API. Never build, install project dependencies or check out source there.
- Maintain the inventory in `nginx-routing/production.json`, matching Nginx sites and systemd units, and the root README together. Keep release scripts in `deployment/scripts/` and host guidance in `deployment/docs/`. Use [`$deploy-services`](.agents/skills/deploy-services/SKILL.md) and the [runbook](nginx-routing/README.md) for release and rollback. Keep CPU-intensive work on the workstation. Limit Azure VM work to receiving verified artifacts, activation and health checks.
- Keep user saves, keys, environment files, virtual environments, local goal history and transient captures out of Git. Do not replace source models, reference media or map data with build output.
- Use commit titles of the form `<type> [<machine>]: [<scope>] [<areas>] <summary>`. Use the configured ClawNet name where available, otherwise the local machine name. Service scopes use the form `services.world-xmu`.

## Client resources and loading

These rules apply to every service.

- Keep each splittable file in `dist/client/` **under 100 KB (100,000 bytes)**, including JavaScript, styles, models, textures, map data and precompressed variants. Split generated assets at build time and preserve the source files. Document any file that must remain whole and why.
- Load only the JavaScript and assets required for the current route, scene, device and saved position. Load optional features on demand. Keep unrelated downloads out of the path to the first interactive frame.
- Once the page is interactive and required resources are ready, prefetch likely nearby resources at low priority with limited concurrency. Pause speculative downloads on hidden tabs, offline or slow connections, and with Data Saver enabled. Give explicit actions priority and reuse in-flight requests and cached chunks.
- Use content hashes for cacheable chunks. Check file sizes and reconstruction in the build. Verify cold and repeat visits in a browser, including request order, cache reuse and on-demand loading with prefetch disabled.
