# World releases

[Production inventory](production.json) · [Nginx site](nginx/sites-available/world-xmu.leikunx.com) · [Systemd unit](systemd/world-xmu.service) · [Host preparation](../deployment/docs/azure-vm-dependencies.md)

Nginx redirects HTTP to HTTPS except for ACME challenges. The site proxies requests to Bun on `127.0.0.1:3022`. Bun serves the game, campus model, compressed assets and save API. Only `dist/client`, the backend entry modules, package metadata and release version are copied to the release. The service runs as a dedicated dynamic user.

## Publish a reviewed revision

A push to GitHub updates source. Release activation is a separate operation. Use a disposable clean checkout on the prepared VM and a non-root build user with administrative permission for activation. The public repository supports anonymous HTTPS checkouts. The command below builds only World XMU.

```sh
GIT_TERMINAL_PROMPT=0 git clone --filter=blob:none --no-checkout https://github.com/leikunx/world.git world-release
cd world-release
git sparse-checkout set deployment nginx-routing services-libraries \
  services/world-xmu/source-code services/world-xmu/data services/world-xmu/not-code
git checkout --detach "$REVIEWED_COMMIT"
bash deployment/scripts/deploy-production.sh "$REVIEWED_COMMIT"
```

Use the full reviewed commit ID. Include the survey data alongside OpenStreetMap data because the game imports campus footprints from both. The script installs frozen dependencies, verifies the build and stages a revision under `/srv/world/releases/world-xmu/`. It switches the `/srv/world/services/world-xmu` symlink, checks Nginx and the service and reloads routing. Failed activation restores earlier routing and the previous release if present. The VM needs no ongoing GitHub access to serve a release.

## Verify

```sh
bun run services:status --public
curl -fsS https://world-xmu.leikunx.com/api/version
curl -I http://world-xmu.leikunx.com/campus.html
```

Compare `commitId` with the published revision. Check [the game](https://world-xmu.leikunx.com/), [campus sandbox](https://world-xmu.leikunx.com/campus.html?mode=sandbox) and [water training base](https://world-xmu.leikunx.com/campus.html?mode=sandbox&topic=watersports). Verify a save and reload in a fresh browser profile.

## Recover

Inspect `journalctl -u world-xmu`, `nginx -t` and the active release symlink. To recover a previous version, use the publication procedure with its reviewed commit, including any corresponding route or unit changes. If a database migration is involved, check schema compatibility first. The persistent database in `/var/lib/world-xmu/game.sqlite` uses WAL. Use the SQLite backup API for a consistent backup. Never replace the save directory with a local development database.
