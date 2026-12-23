# Verified HTTPS upload for World

Use this option for an **approved Zhangzhou upgrade** on the existing World VM. The [Zhangzhou runbook](zhangzhou.md) still controls the build, identity, publication, live checks and rollback. This option covers only the transfer. Other services retain their own receivers. Confirm that the scope includes temporary HTTPS access and graceful Nginx reloads. No new public ports, paid storage or persistent receiver are required.

The serial Azure path incurs a VM command round trip for every 128 KiB of the archive. The fast path sends a single control request to the VM and transfers the entire object directly over the existing HTTPS listener. Four connections each carry one disjoint range. After the transfer the VM restores the route and, for `stage` only, writes the original private part layout.

## Pass condition

The test sends a 10 MiB (10,485,760 byte) incompressible fixture on each trial. Each trial starts a monotonic timer before opening fresh TLS connections. It stops after every payload byte has been sent, the receiver has called `fsync`, read back and matched the complete SHA-256, and the workstation has verified the receipts. Include every trial. The slowest must finish within 10.000 seconds, with matching byte counts and hashes. The journal must end in `confirmed` with `allWithinLimit` true. A timeout, lost reply, digest mismatch, changed release, failed health check or incomplete cleanup fails the run.

Measure and report the other phases separately. The one-time Azure operation, waiting for other releases, route setup, actual data transfer, route cleanup, staging checks, activation and public verification have different durations. A 10 MiB object alone requires at least 8.39 Mbit/s over ten seconds. Allow additional capacity for TLS, network latency, contention and verification. Repeat on the actual network when the host, proxy, link, receiver or parallelism changes. A loopback test proves behavior only.

## Safety and setup

- Use a clean reviewed checkout and the intended Azure subscription. Follow the host and health checks in the service guide. Set `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `EXPECTED`, `SIMING` and a private `OUT` outside the checkout. Confirm the exact live SHA values, site file, certificate, disk, low CPU and other sites. Coordinate the VM command slot and the deployment lock. The receiver checks the current links and requires the installed Zhangzhou Nginx file to match the local site and installed receipt byte for byte.
- The Azure request carries the trusted receiver, object size and SHA-256, current releases and hashes of one-use credentials. The workstation generates a random token per PUT and sends it only in the HTTPS authorization header. Never put a token in a URL, shell argument, log or repository. Use the standard certificate trust store. Never disable TLS validation or follow a redirect carrying authorization.
- A scoped Nginx location on the existing TLS listener streams bounded PUTs to a Unix socket. The receiver drops privileges, maps each one-use token to a fixed byte range, checks CPU and writes to an unnamed temporary file. It accepts no user-provided destination path. Failed or expired objects cannot be activated. The deployment lock, CPU quota, nice value and idle I/O priority apply through cleanup.
- The controller restores the original Nginx file directly after loading the temporary configuration. It reloads the original configuration when the transfer finishes or expires. A fresh 404 at the exact transfer path and a matching configuration digest are mandatory. A command that loses its connection requires reconciliation.

## Verify the link

Use a new journal per attempt. During the probe, keep application traffic healthy and pause on stale metrics, a degraded site or CPU at or above 70%. Only a synthetic fixture is accepted for a probe.

```sh
python3 -I -B deployment/scripts/send-fast.py probe \
  "$EXPECTED" "$EXPECTED" "$SIMING" "$OUT/probe.jsonl" \
  --temporary-https-approved --streams 4 --trials 5
```

Use the [sender](../scripts/send-fast.py) from the reviewed checkout. Keep the CLI exit code and the private journal. During setup, allow the previous Nginx workers to drain. The sender requires consecutive matching readiness responses on fresh connections. It starts four concurrent PUTs per trial and runs the trials sequentially with fresh, single-use credentials. Each new probe invocation generates a new random object.

Require **at least five consecutive passes** per benchmark. Check all `receipt` rows, the VM's `UPLOAD_VERIFIED` for the same digest and count, and `ROUTE_RESTORED` for the original site digest. Require a successful exit, `confirmed` and `allWithinLimit: true` together. Retain failures in the report. For a new transport or a changed environment, repeat with a fresh journal and fixture. Throughput on a shared network varies. Use the same limit on the actual archive and stop on a miss.

| Journal field | What to report |
|---|---|
| `setupSeconds` | Azure dispatch through confirmed readiness, including any wait after dispatch starts |
| `receipt` | Trial number, streams, bytes, SHA-256, elapsed seconds and effective Mbit/s |
| `meanSeconds` and `worstSeconds` | Mean for context and slowest transfer for acceptance |
| `postflightSeconds` | Time after the final receipt through the VM response, cleanup confirmation and final health checks |
| `totalSeconds` | Operation after preflight, including setup, transfers, inter-trial checks and postflight. Record separate build, activation and application checks outside this interval. |

## Stage a reviewed archive

Use this procedure for an upgrade of `world-xmu-zhangzhou` with a verified archive up to 16 MiB. Use the [standard guide](zhangzhou.md#stage-and-activate) for first installations, incompatible site configuration, existing stages, larger archives, or when temporary HTTPS access is outside the approved scope. Its serial Azure path can take much longer. If ten seconds is required, resolve the incompatibility or obtain an explicit timing exception before using a slower path. Never mix transfer methods for a single in-flight archive.

1. Complete the local build, tests, release authorization, publication and pin checks from the service guide. Use its Bash variables and `deliver_zhangzhou` function. Keep `JOURNAL` for the standard commands and use a new, separate `fast.jsonl` for the HTTPS upload. Confirm the two live Git IDs and verify GitHub main equals the tested local `REVISION`.
2. Run `deliver_zhangzhou status`. Require the correct `CURRENT`, `STAGE_ABSENT` and no existing target receipt. Recheck CPU and capacity. Ensure the benchmark passed under the intended conditions.
3. Replace only the standard `deliver_zhangzhou stage` step with this command.

```sh
set -euo pipefail
umask 077
python3 -I -B deployment/scripts/send-fast.py stage \
  "$REVISION" "$EXPECTED" "$SIMING" "$OUT/fast.jsonl" \
  --archive "$ARCHIVE" --temporary-https-approved --streams 4
```

4. Check the one measured archive transfer against the same time limit. Require matching `ROUTE_RESTORED`, `STAGED` and `UPLOAD_VERIFIED` receipts, a passing journal and the cleanup checks below. Only the verified bytes are split into the existing private `.transfer-<sha256>` layout. Each 128 KiB part, including the shorter tail, uses the normal receiver's numbering and digest checks. The stage command cannot activate a release.
5. Run `deliver_zhangzhou status` and `check_world_cpu` separately. Require the original `CURRENT`, `STATUS_OK`, zero `MISSING` entries, unchanged pins and healthy sites. Only then, with activation approval, resume at `deliver_zhangzhou activate` in the service guide. Check the new link, archive receipt, stage removal and all public routes. Retain the existing rollback procedure.

## Check cleanup and recover

- For both `probe` and `stage`, confirm that a fresh HTTPS HEAD to `https://world-xmu-zhangzhou.leikunx.com/_world-transfer/<journal-id>` returns 404. The sender checks this after the VM command. Check the restored site's SHA-256 against the preflight digest and the installed release receipt, verify `nginx -t`, the deployment lock, both service versions, health and the issue board. Review the delayed Azure CPU window. Probes leave no staged bytes.
- On any missing response, timeout, nonzero exit, `uncertain`, or failure to meet the limit, stop before activation. A missing client receipt can coexist with a completed private stage. Wait for the pending VM operation to finish, inspect the journal and redo the cleanup checks. The [receiver](../scripts/fast-receiver.py) expires credentials after 180 seconds and attempts cleanup on exit. Check the actual result even after expiration. Never log or reuse a token.
- If the temporary route persists, keep publication paused. Under the deployment lock, verify the unchanged release, current site and installed receipt. For a known original configuration on disk, test it and gracefully reload Nginx under the approved recovery procedure. Resolve any concurrent edits before restoring anything. Recheck 404 and site health.
- For a stage, reconcile `deliver_zhangzhou status` and the live receipt with the exact archive digest. Preserve unexpected files for investigation. If already live, verify the release and never replay activation. If still on the previous revision, resolve any existing stage before another attempt. Record the failure, fix the bottleneck and repeat the benchmark with a new journal and new credentials. Never count a retry as the original trial.

## Diagnose slow transfers

| Observation | What to check |
|---|---|
| Long setup with fast receipts | Check the Azure command queue, guest load, Nginx configuration test and readiness. Coordinate a free VM slot. Keep one control request in flight. |
| One or more slow receipts | Calculate effective Mbit/s as `8 × bytes / seconds / 1,000,000`. Compare the slowest trial with the required throughput. Check link contention, proxy buffering, latency, CPU and disk. After conditions improve, repeat the full benchmark with the same workload. |
| Probe passes but the archive misses | Compare actual bytes with the fixture. A 16 MiB archive needs at least 13.42 Mbit/s before overhead. Rebuild an incremental package locally if the installed manifest permits reuse. Recheck the new digest and reconcile the old stage. |
| Fast receipts with long postflight | Verify the VM receipt, lock, restored site, fresh 404 and health checks. Wait for the original command to settle before preparing another transfer. |

For another service, first confirm its exact site configuration, receiver protocol, part layout and host limits. Verify compatibility with its existing status, activation and rollback controls in isolation. An approved, measured path on that target is required before using it there. Keep transport credentials, limits and tests scoped to the target.

## Local validation

```sh
python3 -I -B deployment/scripts/tests/fast-upload.test.py
python3 -I -B deployment/scripts/tests/send-zhangzhou.test.py
python3 -I -B deployment/scripts/tests/receive-zhangzhou.test.py
```

Set `WORLD_TEST_NGINX` to the absolute path of a local TLS-enabled Nginx binary to include a private loopback upload, real filesystem verification and graceful reload checks. The test uses a temporary certificate, an ephemeral loopback port and a temporary Nginx prefix. The tests require no cloud account. Confirm that the TLS test ran before treating the local transport as verified.
