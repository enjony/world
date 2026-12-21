# World repository

- Each service owns its `package.json` and `bun.lock` in `services/<name>`. Use Bun 1.4.2. Keep frontend, backend and build adapters in `source-code/frontend-web-ux`, `source-code/backend-service` and `source-code/development-automation`. Place tests in the owning area's `tests/` directory. Keep service docs under `not-code/`.
- Put reusable packages in `services-libraries/<name>` with an `@libraries/<name>` package name. Install dependencies from the owning service after changing a local package. Keep the root commands dependency-free.
- Run `bun run build:dev` from the root before publication. Choose browser tests from the affected routes and their shared dependencies. Use an isolated `WORLD_XMU_DATA_DIRECTORY` for game tests. Build output is `services/<name>/dist/client/`.
- Maintain the inventory in `nginx-routing/production.json`, matching Nginx sites and systemd units, and the root README together. Keep release scripts in `deployment/scripts/` and host guidance in `deployment/docs/`. Follow the [runbook](nginx-routing/README.md) for release and rollback.
- Keep user saves, keys, environment files, virtual environments, local goal history and transient captures out of Git. Do not replace source models, reference media or map data with build output.
- Use commit titles of the form `<type> [<machine>]: [<scope>] [<areas>] <summary>`. Use the configured ClawNet name where available, otherwise the local machine name. Service scopes use the form `services.world-xmu`.
