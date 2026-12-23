# Xiamen University Xiang’an releases

[Campus](https://world-xmu-xiangan.leikunx.com/) · [Sandbox](https://world-xmu-xiangan.leikunx.com/campus?mode=sandbox) · [Site](../../nginx-routing/nginx/sites-available/world-xmu-xiangan.leikunx.com) · [Unit](../../nginx-routing/systemd/world-xmu-xiangan.service)

Use the [deployment checklist](../../.agents/skills/deploy-services/SKILL.md) and the [city release guide](cities.md). The service name is `world-xmu-xiangan`. Use only its own package and the shared city receiver. The single page opens the campus model. First-person walking, flight and driving run inside it. Saves stay in browser storage.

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
- Open `/`, `/sky-view` and `/campus?mode=sandbox`. Check the query-preserving redirects from HTTP, `/index.html`, `/sky-view/` and `/campus.html`, immutable assets, compression and missing-file responses.
- In an isolated profile select a place, enter and exit the flight, walk from the south gate, move and resume after reloading. Check the touch controls, cold and repeat loads, and on-demand loading with `prefetch=0`.
- For recovery inspect the live API, active link, receipt, lock and private stage before any retry. The installer restores the first-install gate or previous active release on failure. Confirm `ROLLBACK_OK` and public responses. For an authorized rollback between compatible installed revisions, use [city recovery](cities.md#recovery) with `CITY=world-xmu-xiangan`. Preserve certificates, saved data and both releases.
