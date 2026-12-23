# Xiamen University Xiang’an releases

[Walk](https://world-xmu-xiangan.leikunx.com/) · [White model](https://world-xmu-xiangan.leikunx.com/sky_view) · [Sandbox](https://world-xmu-xiangan.leikunx.com/sky_view?mode=sandsandbox) · [Site](../../nginx-routing/nginx/sites-available/world-xmu-xiangan.leikunx.com) · [Unit](../../nginx-routing/systemd/world-xmu-xiangan.service)

Use the [deployment checklist](../../.agents/skills/deploy-services/SKILL.md) and the [city release guide](cities.md). Select only `world-xmu-xiangan` with its own archive and the shared city receiver. The three [playable routes](../../services/world-xmu-xiangan/not-code/play.md) share a WebGL context. Movement, view, progress and postcards live in browser storage.

## Prepare and build

Pin GitHub main, the live Siming version and the current Xiang’an version. Check VM identity, metrics, guest load, free space, existing releases and cohost health as in [the Azure preflight](zhangzhou.md#confirm-the-target). Pause writes on degraded health, missing or stale metrics, or CPU at 70% or higher. On a verified first installation only, use [the HTTP challenge procedure](zhangzhou.md#prepare-a-first-installation) for `world-xmu-xiangan.leikunx.com` and port 3023. Verify the scoped A record, challenge bytes, certificate and renewal timer. Keep the 404 gate until activation.

Install frozen dependencies in every registered service on a clean workstation checkout with Bun 1.4.2, then run the city checks, including the receiver tests. Keep all output and test state outside Git.

```sh
CITY=world-xmu-xiangan
REVISION=$(git rev-parse HEAD)
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/isolated"
export WORLD_XMU_XIANGAN_DATA_DIRECTORY="$OUT/xiangan"
bun run build:dev
bun run --cwd services/world-xmu-xiangan test:e2e
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY"
ARCHIVE="$OUT/$CITY-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "$CITY-$REVISION.tar.gz.sha256")
```

Replay the archive with `receive-city.py` locally and compare the extracted client with the verified build. Publish the reviewed revision and recheck the pins. Follow [Deliver one city](cities.md#deliver-one-city) with this exact service and its private journal. Use `EXPECTED=none` only for a confirmed first install. Verify the receipt, active link, absent staging directory and CPU through activation. Never build or install project dependencies on the VM.

## Verify and recover

- Verify `/api/health` identifies `world-xmu-xiangan`, campus 377508 and status `ok`. Compare `/api/version` with the full Git ID. Only API requests reach Bun.
- Open `/`, `/sky_view` and `/sky_view?mode=sandsandbox`. The first opens the walk, the second the white model and the third the color map. Also verify `/sky-view`, both legacy mode names, and `/campus?mode=sandbox`. Check query-preserving redirects from HTTP, `/index.html`, `/sky_view/`, `/sky-view/` and `/campus.html`, immutable assets, compression and missing files.
- Run `test:e2e` and `test:play` from the service with `XIANGAN_BASE_URL=https://world-xmu-xiangan.leikunx.com` after activation. Use isolated profiles. Check both cameras, movement and reload, navigation, touch controls, the library and the time trial. Check cold and cached resources and on-demand loading with `prefetch=0`. Run `test:ios` against the local build on a Mac with an iOS 26 or newer simulator runtime.
- For recovery inspect the live API, active link, receipt, lock and private stage before any retry. The installer restores the first-install gate or previous active release on failure. Confirm `ROLLBACK_OK` and public responses. For an authorized rollback between compatible installed revisions, use [city recovery](cities.md#recovery) with `CITY=world-xmu-xiangan`. Preserve certificates, saved data and both releases.
