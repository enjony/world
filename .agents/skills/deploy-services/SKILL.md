---
name: deploy-services
description: Publish or roll back a reviewed World service using workstation-built artifacts and the repository release runbook. Use for requests to deploy, publish online, verify production or recover an interrupted rollout. Covers World XMU, Zhangzhou, Suzhou, Changsha, Azure CLI, private incremental uploads and low CPU activation.
---

# Deploy World services

Run commands from the repository root on the workstation. Read [AGENTS.md](../../../AGENTS.md), the [inventory](../../../nginx-routing/production.json) and the [runbook](../../../nginx-routing/README.md) first. Resolve the requested service, domains, route dependencies, data path and rollback target. Select the release procedure by exact service name. Keep the CPU, health, authorization and recovery checks below for every service.

- For **world-suzhou** or **world-changsha**, use the [city release guide](../../../deployment/docs/cities.md). Package each service separately with `package-city.ts` and use its exact `--service` name with the shared Azure sender. Activate one site at a time. Verify the walk, map, and `/sky-view` with the default white model and both explicit modes.
- For **world-xmu-zhangzhou**, use the [Zhangzhou runbook](../../../deployment/docs/zhangzhou.md).
- For **world-xmu**, use the Siming packaging commands and public route checks below. Never substitute a Siming package for another service.

## Establish the release

- Match the requested scope and existing publication approval. Track GitHub publication and production activation separately. Preserve unrelated edits in a separate checkout. Integrate concurrent main changes and check the diff against the live commit.
- Pin the full Git IDs for the candidate, origin/main and public API. If main or production moves, reconcile the change and repeat affected checks before continuing. Never force-push.
- Keep every expensive operation on the workstation, including Git, dependency installation, tests, rendering, asset conversion and splitting, compression, comparison, archive generation and replay. Do not run them on the VM. Use only the protected receiver, essential integrity checks, activation and health checks there. Keep the deployment process at low CPU and I/O priority under a transient quota. Leave the running service's limits alone.

## Build locally

Use Bun 1.4.2 and Python 3 in a clean checkout. Keep all evidence and archives outside Git. The packager installs frozen dependencies and runs the root `bun run build:dev` in its own clean checkout with isolated game data. Use a separate `WORLD_XMU_DATA_DIRECTORY` and browser profile for route tests.

For an incremental package, set `PREVIOUS_SERVICE` to the local service directory for the pinned production revision, including `dist/client`. Build it in an isolated checkout with frozen dependencies installed inside the service and run the development build from the root. Compare its manifest with the installed release receipt. Omit the final argument to the packager for a full archive.

```sh
set -eu
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain)"
REVISION=$(git rev-parse HEAD)
CURRENT=$(curl -qfsS https://world-xmu.leikunx.com/api/version | python3 -c 'import json,sys;print(json.load(sys.stdin)["commitId"])')
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/test-data"
python3 -I -B deployment/scripts/tests/send-release.test.py
python3 -I -B deployment/scripts/tests/receive-release.test.py
bun --no-env-file deployment/scripts/package-release.ts "$REVISION" "$OUT" "$PREVIOUS_SERVICE"
(cd "$OUT" && shasum -a 256 -c "world-xmu-$REVISION.tar.gz.sha256")
```

Check the receiver can reconstruct the incremental package locally. Verify the client stays under 100,000 bytes per splittable file and exercise changed routes, cold and repeat loading, and save/reload. Keep a pre-upgrade game tab open without opening feedback.

## Promote through Azure CLI

Verify the intended subscription and VM with `az account show` and `az vm show`. Check the current release link, deployment receipt, health, available space and load through Azure Run Command. If the host is busy, wait for capacity. Do not change other processes or open management ports. Never print credentials or put private data in a command payload.

Measure VM CPU and public health before upload, during transfer, just before activation and after promotion. From the workstation, query `az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" --interval PT1M --aggregation Average Maximum` with the verified VM resource ID. Check the timestamps. Missing data is not zero. The sender also checks one second of current guest CPU before each part and activation, and stops at 70% or above.

Prioritize production if CPU is high, responses slow down or health fails. Pause further writes. Compare recent Azure metrics with guest CPU, service health and read-only process observations. Resolve any release-related load first. Do not stop unrelated processes. Recheck stability and both revision pins before resuming. If the new version is already live and causing a regression, follow the recovery procedure. Check delayed metrics through the activation window before reporting success.

Recheck both remote revisions. Publish the exact tested candidate by a normal fast-forward to main when authorized. Confirm main equals `REVISION` and the public site still reports `CURRENT`. Run the following commands for the World XMU Azure target.

```sh
unset WORLD_XMU_SSH_HOST
export AZURE_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
export AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP
bash deployment/scripts/deploy-production.sh "$REVISION" "$CURRENT" "$OUT/world-xmu-$REVISION.tar.gz"
bun run services:status --public
curl -qfsS https://world-xmu.leikunx.com/api/version
```

Use a small incremental package within the sender limit. Keep uploads serial and private. Check every part and the final digest, the expected active revision, the deployment lock and the activation receipt. If interrupted, inspect the live revision, release links and private staging before retrying the same verified bytes. Never replay an uncertain promotion blindly.

## Verify or recover

Confirm the public commit and health. Follow every public check in the runbook, including the game, campus, training base, isolated save/reload, read-only feedback board, feedback editor in both tabs and Analytics. Exercise the changed feature with real inputs. Keep test submissions local. Report the live URL, full revision, verified outcomes and any remaining limits.

If activation fails, verify the automatic rollback of both links and configuration. For an authorized rollback to a compatible installed version, follow the runbook with the exact active and previous IDs and check health and routes again. Preserve both releases, user data, certificates and domain proofs. Clean only the current transfer's verified temporary files.
