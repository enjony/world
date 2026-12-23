# World releases

## Suzhou and Changsha

The [city release guide](../deployment/docs/cities.md) covers [Suzhou](https://world-suzhou.leikunx.com/) and [Changsha](https://world-changsha.leikunx.com/), their independent Nginx sites, private transfers, verification and rollback.

## Xiamen University Malaysia

Use the [Malaysia release guide](../deployment/docs/malaysia.md) for [the walk](https://world-xmu-malaysia.leikunx.com/), [whitebox](https://world-xmu-malaysia.leikunx.com/sky-view) and [sandbox](https://world-xmu-malaysia.leikunx.com/sky-view?mode=sandbox). The [site](nginx/sites-available/world-xmu-malaysia.leikunx.com) serves three static entries. Only `/api/` reaches the [Bun unit](systemd/world-xmu-malaysia.service) on `127.0.0.1:3026`.

## Zhangzhou

Follow the [Zhangzhou release and recovery guide](../deployment/docs/zhangzhou.md) for `world-xmu-zhangzhou.leikunx.com`, including first-time DNS and TLS setup, private Azure transfer and rollback.

## Siming and the issue board

[Inventory](production.json) · [Site](nginx/sites-available/world-xmu.leikunx.com) · [Unit](systemd/world-xmu.service) · [Host setup](../deployment/docs/azure-vm-dependencies.md)

Nginx serves the static game, campus viewer and [public feedback board](https://world-issues.leikunx.com/), selects precompressed Brotli or gzip files and proxies only `/api/` to Bun at `127.0.0.1:3022`. The three `/_telemetry/` routes go directly to Analytics. The HTTP listener redirects to HTTPS except for ACME and the domain verification file. Keep both verification routes and the file in `/var/www/world-xmu` across upgrades.

The board uses a separate TLS virtual host in the same site file, with its own certificate and no access to player saves. It serves `issues.html` at `/` and proxies read-only list, detail and image requests to the same API process. The game accepts submissions at `POST /api/submit_issue`. Only this game route allows a 5 MiB multipart body. Nginx keeps the other APIs at 8 KiB. The Bun API accepts images as part of a report and serves them only while the report is public. Keep both certificates available before activating a release containing the board. Both use the same ACME webroot and renewal hook.

The game loads the feedback form on demand. During promotion, `/srv/world/services/world-xmu-previous` points to the outgoing release. When an open tab asks for a missing, content-hashed JavaScript or CSS file, Nginx checks that one release for the same filename. Keep both linked releases installed. HTML, models and API requests always use the active version. A failed promotion restores both links. An explicit rollback clears the extra link so a withdrawn version stops serving files.

## Xiang’an workstation archives

From the repository root with Bun 1.4.2, run the following commands separately. The preview uses local files and records a content digest. The release command takes a reviewed full commit ID and runs the root verification in an isolated checkout. Use a fresh output directory for each build.

```sh
bun --no-env-file deployment/scripts/package-release.ts --xiangan-preview services/xmu-xiangan/dist/packages
bun --no-env-file deployment/scripts/package-release.ts --xiangan "$(git rev-parse HEAD)" "$(mktemp -d)"
```

Verify the archive against its adjacent `.sha256` file and the extracted tree against `SHA256SUMS`. The archive contains the static client, Bun API, package and version metadata, Nginx site and systemd unit. Keep previews local. The receiver, activation and rollback procedures below target world-xmu only. Do not pass Xiang’an archives to them.

## Build on the workstation

Use a clean checkout of the reviewed commit, Bun 1.4.2 and Python 3. Run these commands from the repository root. Pushing source and activating a release are separate actions. Never run builds or dependency installation on the Azure host.

```sh
REVISION=$(git rev-parse HEAD)
CURRENT=$(curl -fsS https://world-xmu.leikunx.com/api/version | python3 -c 'import json,sys;print(json.load(sys.stdin)["commitId"])')
OUT=$(mktemp -d)
python3 -I -B deployment/scripts/tests/receive-release.test.py
bun --no-env-file deployment/scripts/package-release.ts "$REVISION" "$OUT"
```

The packager creates a clean local checkout, installs frozen dependencies, runs the development build and validates the compressed assets. The resulting archive and SHA-256 file contain only the static client, API modules, version, package metadata and activation files. Keep the output outside the repository.

To send a smaller update, append a previous local service directory containing `dist/client` to the package command. An incremental archive lists byte-identical assets in `REUSE`. The receiver copies them from the specified active release and verifies all hashes before switching. Missing or different files stop the upgrade. Build a full package if the previous local assets differ from production.

## Transfer and check

Use the repository's [deploy-services skill](../.agents/skills/deploy-services/SKILL.md) for the release checklist. Run `python3 -I -B deployment/scripts/tests/send-release.test.py` on the workstation before transfer.

Publish the reviewed commit to GitHub main after local checks. For a previously verified SSH route, set `WORLD_XMU_SSH_HOST` to the configured SSH destination. The remote user needs passwordless sudo. For a small incremental archive, Azure Run Command is also supported. Leave the SSH destination unset and export `AZURE_SUBSCRIPTION_ID` and `AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP` after confirming your Azure identity and target. Large packages need a protected transfer channel such as SSH. Do not open public management ports.

The default Azure CLI sender accepts archives up to 2 MiB in serial 128 KiB transport parts. Each part is checked in a private directory at `/srv/world/releases/world-xmu/.transfer-<archive-sha256>`. A temporary systemd service limits receipt and activation to 10% of one CPU, nice 19 and idle I/O priority. Nginx and the API keep their usual limits. Before activation the sender rechecks GitHub main and the public version. The VM verifies the joined archive, removes the parts and calls the same locked receiver used for full releases.

For a larger Siming model update over 2 MiB and at most 16 MiB, the [protected staged transfer](../deployment/docs/siming-model-transfer.md) provides a separate, resumable option through authenticated Azure CLI. Choose one transport per archive. With this option, follow the staged transfer steps in place of `deploy-production.sh` below, then complete the same public checks.

Watch Azure Monitor's **Percentage CPU** and public health before, during and after deployment. Because platform metrics can be delayed, the sender also samples guest CPU for one second before every part and promotion. At 70% or higher it stops before writing. Prioritize restoring live service health and check CPU again before resuming.

```sh
bash deployment/scripts/deploy-production.sh "$REVISION" "$CURRENT" "$OUT/world-xmu-$REVISION.tar.gz"
bun run services:status --public
curl -fsS https://world-xmu.leikunx.com/api/version
```

Check that the public revision matches. Verify [the issue list](https://world-issues.leikunx.com/api/issues?limit=1) and the game feedback dialog. Use a local database for test submissions. Visit [the game](https://world-xmu.leikunx.com/), [default whitebox](https://world-xmu.leikunx.com/sky-view), [explicit whitebox](https://world-xmu.leikunx.com/sky-view?mode=whitebox), [campus sandbox](https://world-xmu.leikunx.com/sky-view?mode=sandbox), [legacy sandbox](https://world-xmu.leikunx.com/campus?mode=sandbox) and [training base](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=3). Check save and reload with an isolated profile. Open [Analytics](https://analytics.leikunx.com/?timeRange=7d) and confirm `world-xmu` appears. Allow time for Azure ingestion.

To check an upgrade, leave a game tab open without using feedback. After activation, open feedback in that tab and a fresh tab. Both should show the in-game editor without a reload. Tabs that span more than one deployment may need a refresh.

## Recover

If transport is interrupted, check the live version and release link before retrying. For Azure also check the private staging directory for that digest. When the old version is still active and no promotion is running, sending the identical package again validates existing parts and installs any missing ones. Never retry activation if the target is already live. An activation failure restores the previous Nginx site, certificate hook, systemd unit and release link. Check `journalctl -u world-xmu`, `nginx -t` and `readlink /srv/world/services/world-xmu`. Retry the identical package when the failure has been resolved.

For a deliberate rollback to an installed compatible release, set `ACTIVE` and `PREVIOUS` to their full Git IDs on the host and run the following.

```sh
sudo bash "/srv/world/releases/world-xmu/.deploy/$ACTIVE/activate-release.sh" "$PREVIOUS" "$ACTIVE"
```

The databases `game.sqlite` and `issues.sqlite` in `/var/lib/world-xmu` use WAL. See [feedback maintenance](../services/world-xmu/not-code/feedback.md). Use the SQLite backup API for a consistent backup. Never replace a production database with development data.
