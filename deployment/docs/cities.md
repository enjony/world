# Suzhou and Changsha releases

| Service        | Public walk                                                 | Atlas                                         | Sky view                                                                                                                         | Bun API        |
| -------------- | ----------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| world-suzhou   | [Pingjiang Road](https://world-suzhou.leikunx.com/)         | [Map](https://world-suzhou.leikunx.com/map)   | [White model](https://world-suzhou.leikunx.com/sky-view) · [Sandbox](https://world-suzhou.leikunx.com/sky-view?mode=sandbox)     | 127.0.0.1:3032 |
| world-changsha | [Du Fu River Pavilion](https://world-changsha.leikunx.com/) | [Map](https://world-changsha.leikunx.com/map) | [White model](https://world-changsha.leikunx.com/sky-view) · [Sandbox](https://world-changsha.leikunx.com/sky-view?mode=sandbox) | 127.0.0.1:3030 |

The canonical city overview is `/sky-view`. The default and `?mode=whitebox` show the same white model. The viewer loads the full landscape only with `?mode=sandbox` or an explicit mode switch. Nginx serves all three from the existing `white.html` entry and retains its old URL.

Each service has its own TLS certificate, Nginx site, unit, release link, static root and state directory in the [inventory](../../nginx-routing/production.json). Saves stay in the browser on the corresponding origin. Nginx serves the assets, including precompressed variants. Bun only handles the API.

## Prepare on the workstation

Use the [deploy-services checklist](../../.agents/skills/deploy-services/SKILL.md) and the Azure CLI account, VM and CPU checks in [Confirm the target](zhangzhou.md#confirm-the-target). Review the requested changes in a clean checkout with Bun 1.4.2. Pin GitHub main and the active releases. Check disk, deployment receipts and public service health. Keep Git, dependency installation, build, compression, tests, archive generation and reconstruction on the workstation.

For a verified first install only, follow the [HTTP challenge procedure](zhangzhou.md#prepare-a-first-installation) with the exact city hostname, port and unit above. Check for conflicting records, a listening port, an existing service, links, hook and certificates before changing anything. Create only its dedicated A record on the existing World VM address. Keep the wildcard and other sites. Match the public challenge bytes before obtaining the exact certificate via the existing Certbot webroot. Keep the HTTP gate with its 404 fallback until activation. The receiver checks that gate and restores it on first-install failure.

The commands below illustrate a Suzhou release in Bash. Set `CITY=world-changsha` for Changsha. For a coordinated release, list both approved names at the end of the package command to build once and obtain two independent archives. Select each city in turn for the checks, transfer and activation.

```sh
set -euo pipefail
umask 077
CITY=world-suzhou
REVISION=$(git rev-parse HEAD)
MAIN=$(git ls-remote origin refs/heads/main | cut -f1)
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/isolated"
live_world() {
  curl -qfsS "https://$1.leikunx.com/api/version" |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["commitId"])'
}
SIMING=$(live_world world-xmu)
EXPECTED=$(live_world "$CITY")
```

For the first installation use `EXPECTED=none` in place of the final command after checking the service is absent. A failed HTTP request alone cannot establish this.

```sh
for directory in services/*; do
  if test -f "$directory/package.json"; then
    (cd "$directory" && bun install --frozen-lockfile --ignore-scripts)
  fi
done
bun run build:dev
bun run --cwd "services/$CITY" test:e2e
# Use a disposable iPhone simulator on a Mac with Xcode.
bun run --cwd "services/$CITY" test:ios
for suite in deployment/scripts/tests/{city-release,*-zhangzhou}.test.py; do
  python3 -I -B "$suite"
done
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY"
```

The packager repeats the root build in a fresh local checkout, checks entry points, lazy modules, models and precompressed files, and rejects unexpected files and client files of 100,000 bytes or more. Compare the archive with the local build. Publish the reviewed commit by a normal fast-forward when authorized. Check main, the live city and Siming again first. Reconcile any concurrent changes and refresh checks and pins before continuing.

## Incremental package

For a single upgrade, the packager can compare the new assets with the verified previous service on this workstation. Set `PREVIOUS_SERVICE` to that service directory with its own `package.json` and `dist/client/assets`. Check the previous commit and manifest against the live receipt. Use a fresh output directory. This option also supports Malaysia and Xiang’an.

```sh
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY" \
  --previous-service "$PREVIOUS_SERVICE"
```

The archive lists byte-identical assets in `REUSE`. Rehearse `City(CITY).unpack(archive, stage, revision, previous)` locally with the old release directory and compare the entire client against the fresh build. The receiver checks the active revision, service identity and every copied digest. Use the full package for a first install, multiple services in one build or an uncertain baseline.

## Deliver one city

Run the following from the same clean checkout with the verified `AZURE_SUBSCRIPTION_ID` and `AZURE_RESOURCE_GROUP` exported. Choose that city's own `EXPECTED` value. Use the matching receipt and no other city's archive.

```sh
ARCHIVE="$OUT/$CITY-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "$CITY-$REVISION.tar.gz.sha256")
deliver_city() {
  python3 -I -B deployment/scripts/send-zhangzhou.py --service "$CITY" "$@" \
    "$REVISION" "$EXPECTED" "$SIMING" "$ARCHIVE" "$OUT/$CITY.jsonl"
}
deliver_city status
```

Check the current link and any existing receipt or staged upload. Verify CPU and other site health before transfer, during transfer, just before activation and after activation. Wait for Azure Monitor's one-minute averages and maxima to cover the switch. Stop writes at 70% CPU, missing or stale measurements, or degraded service health. Check guest CPU, the release and existing services first. Keep unrelated processes running.

```sh
deliver_city stage
deliver_city status
```

For an approved upgrade that passes [HTTPS qualification](fast-upload.md), replace only `deliver_city stage` with the shared fast stage for `SERVICE="$CITY"`. Use the same status and activation checks and a separate transfer journal. Resolve uncertain results before choosing another transport.

The regular shared sender uses a private, resumable stage, serial 128 KiB transfers and a one-second guest CPU check. The temporary receiver has a 10% CPU quota, nice 19 and idle I/O priority. Require the expected current link, `STATUS_OK` and no missing parts. After rechecking pins and health, activate only the staged service.

```sh
deliver_city activate
deliver_city status
bun run services:status --public --service "$CITY"
test "$(live_world "$CITY")" = "$REVISION"
test "$(live_world world-xmu)" = "$SIMING"
```

Verify the active link, matching archive receipt, absent temporary stage, valid HTTPS, health identity, query-preserving redirects, `/`, `/map`, `/sky-view`, both explicit modes, `/white.html`, immutable compressed assets and missing-file 404s. In a fresh browser profile, switch models, zoom, select a landmark, enter the walk there, check each corner control, use the map, reopen a saved position and check repeat transfer size. With `?prefetch=0`, confirm that a new destination loads on demand. Check existing sites again before switching another city.

## Recovery

Inspect the private operation journal, public version, VM links and stage after an interruption. Never repeat a live or uncertain activation. Resume only missing parts of the identical checked archive after reconciliation. The shared lock serializes promotion. On a failed switch the installer restores the previous site, hook, unit and release link and checks health. Confirm `ROLLBACK_OK` and both public and loopback responses. Keep both releases, data, proofs and certificates.

For an authorized rollback between compatible installed releases, use the exact full active and previous IDs under the same low-priority quota through Azure Run Command. Check both receipts first. Validate `CITY` against the table, then run the following on the VM and repeat the public checks.

```sh
bash "/srv/world/releases/$CITY/.deploy/$ACTIVE/activate-$CITY.sh" "$PREVIOUS" "$ACTIVE"
```
