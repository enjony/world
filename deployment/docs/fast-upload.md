# Verified HTTPS upload for World

Use the [shared sender](../scripts/send-fast.py) for a reviewed service upgrade on the existing World VM. Confirm authorization for temporary upload access and graceful Nginx reloads on that specific host. A successful test or approval on one hostname confers no authority on another. Keep builds, comparison, compression, archive creation, tests and rehearsal on the workstation. The receiver only handles delivery and verification. Run the existing activation separately.

## Select a service

Set `SERVICE` to the exact name in the [production inventory](../../nginx-routing/production.json). The sender checks the hostname, unit, root, proxy, Azure account, VM IP, live versions, archive identity and site receipt. The guest independently derives the destination from a fixed list. The feedback board is a frontend of Siming.

| SERVICE | Package on the workstation | Status, activation and recovery | Guest CPU limit |
|---|---|---|---|
| `world-suzhou`, `world-changsha` | `package-city.ts` | [City procedure](cities.md#deliver-one-city) | 10% |
| `world-xmu-malaysia` | `package-city.ts` | [Malaysia procedure](malaysia.md) and shared city sender | 10% |
| `world-xmu-xiangan` | `package-city.ts` | [Xiang’an procedure](xiangan.md) and shared city sender | 10% |
| `world-xmu-zhangzhou` | `package-zhangzhou.ts` | [Zhangzhou procedure](zhangzhou.md#stage-and-activate) | 10% |
| `world-xmu` | `package-release.ts` | [Siming procedure](siming-model-transfer.md) with `--from-https` | 3% |

These are supported layouts. Qualify each target on its own network before use. The procedure below requires a working deployment with a valid site receipt and TLS certificate. For the first installation, a changed site, an archive over 16 MiB or unavailable HTTPS permission, use the service's regular procedure. Reconcile any existing stage first. A small authorized delta often fits in one serial request and can save the setup cost of HTTPS.

When the reviewed transfer tools are in a separate clean worktree, run the sender there and add `--release-checkout "$RELEASE_ROOT"` to both probes and the stage. Both worktrees must be clean and agree on the service site. The application worktree must still match the tested revision and GitHub main during staging. Use its official status, activation and rollback commands. Rehearse their compatibility with the exact package before dispatch.

For a smaller package, reconstruct the exact previous release locally and compare with the installed receipt. Use the [city delta option](cities.md#incremental-package) or the previous service directory argument in the Siming and Zhangzhou guides. Replay the package locally against that pinned release. An upgrade always includes its entry pages, backend, version, control files and complete manifest. Reused assets must match byte for byte, including each compressed representation.

The serial Azure path incurs a VM command round trip for every 128 KiB of the archive. The fast path sends a single control request to the VM and transfers the entire object directly over the existing HTTPS listener. Each connection carries a disjoint range. The sender defaults to four connections and accepts one to eight via `--streams`. After the transfer the VM restores the route and, for `stage` only, writes the original private part layout.

## Pass condition

The test sends a 10 MiB (10,485,760 byte) incompressible fixture on each trial. Each trial starts a monotonic timer before opening fresh TLS connections. It stops after every payload byte has been sent, the receiver has called `fsync`, read back and matched the complete SHA-256, and the workstation has verified the receipts. Include every trial. The slowest must finish within 10.000 seconds, with matching byte counts and hashes. The journal must end in `confirmed` with `allWithinLimit` true. A timeout, lost reply, digest mismatch, changed release, failed health check or incomplete cleanup fails the run.

Measure and report the other phases separately. The one-time Azure operation, waiting for other releases, route setup, actual data transfer, route cleanup, staging checks, activation and public verification have different durations. A 10 MiB object alone requires at least 8.39 Mbit/s over ten seconds. Allow additional capacity for TLS, network latency, contention and verification. Repeat on the actual network when the host, proxy, link, receiver or parallelism changes. A loopback test proves behavior only.

## Safety and setup

- Use a clean reviewed checkout and the intended Azure subscription. Follow the host and health checks in the service guide. Set `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `EXPECTED`, `SIMING` and a private `OUT` outside the checkout. Confirm the exact live SHA values, site file, certificate, disk, low CPU and other sites. Coordinate the VM command slot and the deployment lock. The receiver checks the current links and requires the selected Nginx site file to match the local site and installed receipt byte for byte.
- The workstation uses a per-user lock in the temporary directory for cooperating checkouts. Coordinate other clients separately. The VM accepts one Run Command at a time. Arrange a short serial window for staging, status and activation and release it on any failed check. A busy local lock can stop the sender before the VM receives a command. Check which operation actually ran and refresh the version pins, CPU and health after waiting. Never remove another operator’s lock.
- The Azure request carries the trusted receiver, object size and SHA-256, current releases and hashes of one-use credentials. The workstation generates a random token per PUT and sends it only in the HTTPS authorization header. Never put a token in a URL, shell argument, log or repository. Use the standard certificate trust store. Never disable TLS validation or follow a redirect carrying authorization.
- A scoped Nginx location on the existing TLS listener streams bounded PUTs to a Unix socket. The receiver drops privileges, maps each one-use token to a fixed byte range, checks CPU and writes to an unnamed temporary file. It accepts no user-provided destination path. Failed or expired objects cannot be activated. The deployment lock, CPU quota, nice value and idle I/O priority apply through cleanup.
- The controller restores the original Nginx file directly after loading the temporary configuration. It reloads the original configuration when the transfer finishes or expires. A fresh 404 at the exact transfer path and a matching configuration digest are mandatory. A command that loses its connection requires reconciliation.

## Monitor production

From the workstation, record UTC times for queue entry, dispatch, the final transfer receipt, cleanup, activation and public verification. Check VM load and public health before uploading, during the transfer, just before activation and afterwards. Query Azure Monitor independently of the Run Command slot. Supply the verified VM resource ID and a time range covering the operation, including the minute before dispatch.

```sh
az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" \
  --interval PT1M --aggregation Average Maximum \
  --start-time "$START_UTC" --end-time "$END_UTC" \
  --query 'value[0].timeseries[0].data' --only-show-errors --output json
```

- Track both average and maximum. Inspect the one-second guest CPU samples in the receiver output while Azure publishes its minutes. Exclude trailing minutes that Azure has yet to report. Treat gaps, stale samples, CPU at or above 70%, increased response times and failing health checks as reasons to pause further writes. Keep the stricter Siming thresholds below.
- If public health times out, compare DNS, TCP and TLS timings from the workstation with VM loopback health, Nginx status and same-minute CPU metrics. A connection timeout alone cannot identify the cause. If it happened after a confirmed stage but before activation, check the journal and live version. Once public health has recovered, verify the installed receipt, deployment lock, original site and every staged part again. A complete matching stage can proceed to the normal activation checks without another upload.
- If production is affected, inspect the service health endpoints, recent guest load and active release first. Keep unrelated processes running. Follow the service rollback guide when the new release is responsible. Resume only after health, CPU and both live versions are verified again.
- Extend the query until the returned samples cover the first full minute after activation. Check every minute in the interval, including the switch. Report the peak one-minute metric and highest guest reading separately.

## Verify the link

Use a new private `OUT` and a new journal per attempt. Set `EXPECTED` to the current service revision and `SIMING` to the current Siming revision. For Siming these two pins must match. During the probe, keep application traffic healthy and pause on stale metrics, a degraded site or CPU at or above 70%. Only a synthetic fixture is accepted for a probe.

Check available uplink capacity before opening the temporary route. Use one value of `STREAMS` for both probe groups and the archive. Four is the default. Select a different value before both groups if measurements warrant it. Changing the stream count invalidates earlier measurements for that release. Keep separate journals of every failed attempt and confirm the remaining authorization before starting a new group.

```sh
set -euo pipefail
umask 077
STREAMS=4
for trial in 1 2; do
  python3 -I -B deployment/scripts/send-fast.py probe --service "$SERVICE" \
    "$EXPECTED" "$EXPECTED" "$SIMING" "$OUT/probe-$trial.jsonl" \
    --temporary-https-approved --streams "$STREAMS" --trials 5
done
```

The two independent runs must use different fixtures and separate IDs. The sender compares their service, site, CPU-specific receiver, live pins, stream count and every receipt before staging. The original Zhangzhou command remains compatible with previously reviewed evidence. Repeat qualification after a network or transport change. Use the [sender](../scripts/send-fast.py) from the reviewed checkout. Keep the CLI exit code and the private journal. During setup, allow the previous Nginx workers to drain. The sender requires consecutive matching readiness responses on fresh connections. Each trial issues one PUT per stream. Trials run sequentially with fresh, single-use credentials. Each new probe invocation generates a new random object.

Require **at least five consecutive passes in each of two independent groups**. Check all `receipt` rows, the VM's `UPLOAD_VERIFIED` for the same digest and count, and `ROUTE_RESTORED` for the original site digest. Require a successful exit, `confirmed` and `allWithinLimit: true` together. Retain failures in the report. For a new transport or a changed environment, repeat with a fresh journal and fixture. Throughput on a shared network varies. Use the same limit on the actual archive and stop on a miss.

| Journal field | What to report |
|---|---|
| `setupSeconds` | Azure dispatch through confirmed readiness, including any wait after dispatch starts |
| `receipt` | Trial number, streams, bytes, SHA-256, elapsed seconds and effective Mbit/s |
| `meanSeconds` and `worstSeconds` | Mean for context and slowest transfer for acceptance |
| `postflightSeconds` | Time after the final receipt through the VM response, cleanup confirmation and final health checks |
| `totalSeconds` | Operation after preflight, including setup, transfers, inter-trial checks and postflight. Record separate build, activation and application checks outside this interval. |

## Stage a reviewed archive

Run the service guide’s tests, build, publication and preflight. Use the reviewed revision on GitHub main. Check the two live pins, the deployment lock, disk capacity, health and fresh Azure PT1M average and maximum. Stop on missing metrics, degraded health or CPU of 70% or higher. Siming also needs three consecutive recent samples below 8% average and 14% maximum, as in its [model transfer guide](siming-model-transfer.md).

Use Bash from the clean checkout. Keep `OUT` outside Git. Use separate journals for control and data. For Siming, use its dedicated receiver for status, activation and cleanup, even for an HTTPS delta of 2 MiB or less.

```sh
ARCHIVE="$OUT/$SERVICE-$REVISION.tar.gz"
release_control() {
  if test "$SERVICE" = world-xmu; then
    python3 -I -B deployment/scripts/stage-xmu.py "$1" --from-https \
      "$REVISION" "$EXPECTED" "$ARCHIVE" "$OUT/control.jsonl"
  else
    python3 -I -B deployment/scripts/send-zhangzhou.py --service "$SERVICE" "$1" \
      "$REVISION" "$EXPECTED" "$SIMING" "$ARCHIVE" "$OUT/control.jsonl"
  fi
}
release_control status
```

Require the expected `CURRENT`, no target receipt and `STAGE_ABSENT`. Siming's equivalent is the expected pair of release links, idle lock, receipt `none` and an all-zero part map. After both benchmarks and a fresh preflight, run the transfer once in the same shell with the qualified `STREAMS` value. Set the two journal paths to the passing groups. Keep failed journals intact.

```sh
python3 -I -B deployment/scripts/send-fast.py stage --service "$SERVICE" \
  "$REVISION" "$EXPECTED" "$SIMING" "$OUT/fast.jsonl" \
  --probes "$OUT/probe-1.jsonl" "$OUT/probe-2.jsonl" \
  --archive "$ARCHIVE" --temporary-https-approved --streams "$STREAMS"
release_control status
```

Require exit status zero, `confirmed` with `allWithinLimit: true`, `ROUTE_RESTORED`, `TRANSFER_OK` with the selected service and journal ID, `STAGED` and `UPLOAD_VERIFIED` for the archive digest. The guest writes verified 128 KiB parts and a shorter tail to a private directory under the service’s own release root. The sender uses `.staged-<sha256>` for Siming and `.transfer-<sha256>` for the other services. Never mix the two layouts.

Confirm unchanged links and no candidate receipt. Require `STATUS_OK` with zero `MISSING` rows or Siming's complete all-ones map and idle lock. Recheck GitHub, live versions, CPU and application health. Only with publication approval run `release_control activate` once, then `release_control status`. Verify the public version, archive receipt and all routes from the service guide. Siming retains the verified stage until both links and public checks pass. Run `release_control clean` for Siming only, then verify the all-zero map. Other services remove their confirmed stage on activation.

## Check cleanup and recover

- For both `probe` and `stage`, confirm that a fresh HTTPS HEAD to `https://<service>.leikunx.com/_world-transfer/<journal-id>` returns 404. The sender checks this after the VM command. Check the restored site's SHA-256 against the preflight digest and the installed release receipt, verify `nginx -t`, the deployment lock, both service versions, health and the issue board. Review the delayed Azure CPU window. Probes leave no staged bytes.
- On any missing response, timeout, nonzero exit, `uncertain`, or failure to meet the limit, stop before activation. A missing client receipt can coexist with a completed private stage. Wait for the pending VM operation to finish, inspect the journal and redo the cleanup checks. The [receiver](../scripts/fast-receiver.py) expires credentials after 180 seconds and attempts cleanup on exit. Check the actual result even after expiration. Never log or reuse a token.
- If the temporary route persists, keep publication paused. Under the deployment lock, verify the unchanged release, current site and installed receipt. For a known original configuration on disk, test it and gracefully reload Nginx under the approved recovery procedure. Resolve any concurrent edits before restoring anything. Recheck 404 and site health.
- For a stage, reconcile `release_control status` and the live receipt with the exact archive digest. Preserve unexpected files for investigation. If already live, verify the release and never replay activation. If still on the previous revision, resolve any existing stage before another attempt. Record the failure, fix the bottleneck and repeat the benchmark with a new journal and new credentials. Never count a retry as the original trial.

## When main advances

1. Stop before activation and inspect the operation journal. Distinguish a workstation refusal before dispatch from a VM operation awaiting a receipt. Recheck the public revisions, installed receipt, private stage and deployment lock. Keep the HTTPS journal separate from the status and activation journal.
2. Compare the old and new Git trees, including shared libraries, build inputs, receivers and routing. Build and package the new main revision on the workstation. Repeat affected tests and replay the archive. The [archive writer](../scripts/release-archive.ts) uses the commit timestamp in each header. Even if every client file is identical, the archive digest and version metadata can change. Keep the original filename and checksum with each archive.
3. Match the old private stage to the original digest, active links and journal before cleaning up superseded parts. Preserve installed releases and other transfers. Start the replacement in an empty stage with a new journal. Confirm authorization covers the replacement transfer before opening a temporary route.
4. Retain both original passing probe journals and all failed attempts. The sender checks the live revision of the selected service and of Siming, site digest, receiver, stream count, distinct fixtures and all trial receipts. A change to the candidate alone does not invalidate passing probes if these values, network and authorization still match. Recheck main, live pins, CPU and health after waiting for the shared VM slot.

## Diagnose slow transfers

| Observation | What to check |
|---|---|
| Long setup with fast receipts | Check the Azure command queue, guest load, Nginx configuration test and readiness. Coordinate a free VM slot. Keep one control request in flight. |
| One or more slow receipts | Calculate effective Mbit/s as `8 × bytes / seconds / 1,000,000`. Compare the slowest trial with the required throughput. Check link contention, proxy buffering, latency, CPU and disk. After conditions improve, repeat the full benchmark with the same workload. |
| Probe passes but the archive misses | Compare actual bytes with the fixture. A 16 MiB archive needs at least 13.42 Mbit/s before overhead. Rebuild an incremental package locally if the installed manifest permits reuse. Recheck the new digest and reconcile the old stage. |
| Fast receipts with long postflight | Verify the VM receipt, lock, restored site, fresh 404 and health checks. Wait for the original command to settle before preparing another transfer. |

For a new service outside the table, first confirm its exact site configuration, receiver protocol, part layout and host limits. Verify compatibility with its existing status, activation and rollback controls in isolation. An approved, measured path on that target is required before using it there. Keep transport credentials, limits and tests scoped to the target.

## Local validation

```sh
python3 -I -B deployment/scripts/tests/fast-upload.test.py
python3 -I -B deployment/scripts/tests/stage-xmu.test.py
python3 -I -B deployment/scripts/tests/city-release.test.py
python3 -I -B deployment/scripts/tests/send-release.test.py
python3 -I -B deployment/scripts/tests/send-zhangzhou.test.py
python3 -I -B deployment/scripts/tests/receive-zhangzhou.test.py
```

Set `WORLD_TEST_NGINX` to the absolute path of a local TLS-enabled Nginx binary to include a private loopback upload, real filesystem verification and graceful reload checks. The test uses a temporary certificate, an ephemeral loopback port and a temporary Nginx prefix. The tests require no cloud account. Confirm that the TLS test ran before treating the local transport as verified.
