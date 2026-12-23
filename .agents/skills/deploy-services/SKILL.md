---
name: deploy-services
description: Publish or roll back a reviewed World service using workstation-built artifacts and the repository release runbook. Use for deployment, release upload speed, production checks and interrupted rollouts. Covers Siming, Zhangzhou, Xiang’an, Malaysia, Suzhou and Changsha, including incremental packages, timed HTTPS uploads and low CPU activation.
---

# Deploy World services

Run commands from the repository root on the workstation. Read [AGENTS.md](../../../AGENTS.md), the [inventory](../../../nginx-routing/production.json) and the [runbook](../../../nginx-routing/README.md) first. Resolve the requested service, domains, route dependencies, data path and rollback target. Select the release procedure by exact service name. For each approved upgrade, check [fast HTTPS staging](#fast-https-staging) before choosing the upload method. Keep the CPU, health, authorization and recovery checks below for every service.

- For **world-suzhou** or **world-changsha**, use the [city release guide](../../../deployment/docs/cities.md). Package each service separately with `package-city.ts` and use its exact `--service` name with the shared Azure sender. Activate one site at a time. Verify the walk, map, and `/sky-view` with the default white model and both explicit modes.
- For **world-xmu-malaysia** or **world-xmu-xiangan**, follow the [Malaysia](../../../deployment/docs/malaysia.md) or [Xiang’an](../../../deployment/docs/xiangan.md) runbook. Both use city packaging and the shared city sender. Verify the selected campus routes and save behavior.
- For **world-xmu-zhangzhou**, use the [Zhangzhou runbook](../../../deployment/docs/zhangzhou.md).
- For **world-xmu**, use the Siming packaging commands and public route checks below. Never substitute a Siming package for another service.

## Establish the release

- Match the requested scope and existing publication approval. Track GitHub publication and production activation separately. Preserve unrelated edits in a separate checkout. Integrate concurrent main changes and check the diff against the live commit.
- Pin the full Git IDs for the candidate, origin/main and public API. If main or production moves, reconcile the change and repeat affected checks before continuing. Never force-push.
- Keep every expensive operation on the workstation, including Git, dependency installation, tests, rendering, asset conversion and splitting, compression, comparison, archive generation and replay. Do not run them on the VM. Use only the protected receiver, essential integrity checks, activation and health checks there. Keep the deployment process at low CPU and I/O priority under a transient quota. Leave the running service's limits alone.

## Build locally

Use Bun 1.4.2 and Python 3 in a clean checkout. Keep all evidence and archives outside Git. The packager installs frozen dependencies and runs the root `bun run build:dev` in its own clean checkout with isolated game data. Use a separate `WORLD_XMU_DATA_DIRECTORY` and browser profile for route tests.

Use the packager from the selected service guide. For an incremental package, set `PREVIOUS_SERVICE` to the local service directory for the pinned production revision, including `dist/client`. Build it in an isolated checkout with frozen dependencies installed inside the service and run the development build from the root. Compare its manifest with the installed release receipt. City upgrades use [`--previous-service`](../../../deployment/docs/cities.md#incremental-package) with one city at a time. Siming and Zhangzhou use a final positional directory. Omit the reuse option or directory for a full archive.

The following example builds a Siming delta on the workstation.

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

Check that the receiver can reconstruct the incremental package locally. Verify the client stays under 100,000 bytes per splittable file and exercise changed routes, cold and repeat loading, and save/reload. Keep a pre-upgrade game tab open without opening feedback.

## Fast HTTPS staging

For a slow upload, measure how much time each Azure command takes and how many commands the package needs. Prefer a verified delta when the previous manifest is available. A delta of 128 KiB or less can fit in one regular Azure upload request. Coordinate the shared VM command slot across checkouts. The workstation lock covers cooperating clients on the same account. Check for older clients and other operators separately. Record the queue wait separately from transfer time. After waiting, refresh main, both live revisions, health and CPU before dispatch. Coordinate a short serial window for staging, status and activation. Release the slot when the checks finish or a check fails.

The [fast upload guide](../../../deployment/docs/fast-upload.md) maps all six service names to their receivers. For an upgrade of at most 16 MiB, use this path only on the specifically approved host with an unchanged site receipt, valid HTTPS and permission for temporary upload access and graceful Nginx reloads. Use the existing port 443, a fresh one-use ticket for each range, a private journal and one Azure CLI command per operation. Keep VM operations serial. Never leave a permanent receiver, new port or publicly readable archive. For a first install, a larger package or an unapproved host, follow that service's regular procedure.

1. Check the active site, live pins, CPU and health. Check the workstation uplink and available VM command slot. With the [sender](../../../deployment/scripts/send-fast.py), run two independent `probe` groups of five 10 MiB trials using fresh fixtures, tickets and journals. Choose one `--streams` value from 1 to 8, default 4. Use it for both groups and the archive. Repeat qualification after a host, site, live pin, network, receiver or parallelism change, within the authorized scope.
2. Require **10 MiB (10,485,760 bytes) within 10 seconds on every trial** including fresh TLS, all bytes, server `fsync`, complete SHA-256 readback and verified receipts. Include failed attempts in the report. Record the mean, slowest transfer, Azure setup, cleanup and overall time separately from activation and route checks.
3. Follow the guide's `status → send-fast.py stage --probes FIRST SECOND → status` procedure. Require a zero exit, `confirmed`, `allWithinLimit: true`, the matching VM receipts, original Nginx digest and fresh 404 after each operation. Require the same time limit on the archive, a complete stage, unchanged active links and no candidate receipt. Recheck pins and health before separate authorized activation.
4. Siming uses [`stage-xmu.py --from-https`](../../../deployment/docs/siming-model-transfer.md) with the 3% quota, stricter CPU checks and its own stage and cleanup rules. The other five use `send-zhangzhou.py --service` with the exact target, 10% quota and automatic stage removal on success. Keep nice 19 and idle I/O.
5. On any timeout, missing receipt, health issue or uncertain result, stop. Wait for the pending command and [verify recovery](../../../deployment/docs/fast-upload.md#check-cleanup-and-recover) including the lock, original site, fresh 404, live pins, release receipt and private stage. A failed group cannot qualify a release. Never reuse a ticket, mix transports on a partial stage or replay an uncertain activation. If main advances, [reconcile the package](../../../deployment/docs/fast-upload.md#when-main-advances) before continuing. Use the regular sender after reconciliation where authorized. If a time limit is required, obtain an explicit exception before accepting slower delivery.

## Promote through Azure CLI

Verify the intended subscription and VM with `az account show` and `az vm show`. Check the current release link, deployment receipt, health, available space and load through Azure Run Command. If the host is busy, wait for capacity. Do not change other processes or open management ports. Never print credentials or put private data in a command payload.

Measure VM CPU and public health before upload, during transfer, just before activation and after promotion. From the workstation, query `az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" --interval PT1M --aggregation Average Maximum` with the verified VM resource ID. Check the UTC timestamps and look for missing minutes through the latest complete sample. Compare Azure reporting lag with the receiver’s live CPU readings. Pause writes on missing or stale samples, degraded health or CPU at 70% or above. The HTTPS receiver samples guest CPU for one second before each range. Verify the service-specific checks before activation. Siming staged transfers additionally require three consecutive recent minutes below 8% average and 14% maximum.

Prioritize production if CPU is high, responses slow down or health fails. Pause further writes. Compare recent Azure metrics with guest CPU, service health and read-only process observations. Resolve any release-related load first. Do not stop unrelated processes. Recheck stability and both revision pins before resuming. If the new version is already live and causing a regression, follow the recovery procedure. Before reporting success, verify [the delayed CPU measurements](../../../deployment/docs/fast-upload.md#monitor-production) through the first full minute after activation.

Before transfer and again at activation, compare GitHub main with the tested revision and verify the active service and cohost versions. Publish the exact tested candidate by a normal fast-forward to main when authorized. Confirm main equals `REVISION` and the public site still reports `CURRENT`. For a regular Siming transfer of up to 2 MiB, run the following commands. Use the [staged Siming guide](../../../deployment/docs/siming-model-transfer.md) for larger supported packages. For the other services use their own status, activation and rollback procedures.

```sh
unset WORLD_XMU_SSH_HOST
export AZURE_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
export AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP
bash deployment/scripts/deploy-production.sh "$REVISION" "$CURRENT" "$OUT/world-xmu-$REVISION.tar.gz"
bun run services:status --public
curl -qfsS https://world-xmu.leikunx.com/api/version
```

Keep the archive within the selected sender’s limit. Keep Azure command uploads serial and private. Check every part and the final digest, the expected active revision, the deployment lock and the activation receipt. If interrupted, inspect the live revision, release links and private staging before retrying the same verified bytes. Never replay an uncertain promotion blindly.

## Verify or recover

Confirm the public commit, archive receipt, active links and health. Follow every public check in the selected service runbook. For Siming this includes the game, campus, training base, isolated save/reload, read-only feedback board, feedback editor in both tabs and Analytics. Exercise the changed feature with real inputs. Keep test submissions local. Report the live URL, full revision, verified outcomes and any remaining limits.

If activation fails, verify automatic rollback of the affected release links and configuration. For an authorized rollback to a compatible installed version, follow the runbook with the exact active and previous IDs and check health and routes again. Preserve both releases, user data, certificates and domain proofs. Clean only the current transfer's verified temporary files.

## Evolution Contract

Keep task outcomes and proposed improvements in private goal state, separate from validated guidance. Change this skill only after a later run proves an objective improvement or establishes a stable safety or operational requirement. Record the trigger, exact change, evidence, scope and rollback condition in the task log and [evolution log](references/evolution-log.md). Validate changed instructions, links and executable behavior before relying on them in a later run. Skill updates never expand deployment authority.
