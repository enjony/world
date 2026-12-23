# Large Siming model updates

This workstation-only transfer is available for a reviewed World XMU archive over 2 MiB through 16 MiB when a verified SSH route is unavailable. A change to one relief can change every compressed chunk of a large Blender scene. The default sender keeps its 2 MiB archive limit. This option uses one private directory keyed by the full archive digest and the original Siming receiver. It sends a single 128 KiB part per authenticated Azure Run Command. Staging cannot change the running service.

For an approved [HTTPS upgrade](fast-upload.md), use the same private layout and 3% CPU limit. During status, activation and cleanup add `--from-https` to `stage-xmu.py`. This accepts an already staged archive of up to 16 MiB, including small deltas. Use the HTTPS sender for the stage itself. Confirm `EXPECTED` and `SIMING` both equal the current Siming revision. A competing regular transfer for the same digest must be reconciled first.

## Before sending

Follow the [World runbook](../../nginx-routing/README.md) and [deployment checklist](../../.agents/skills/deploy-services/SKILL.md). Verify the account, DNS, VM, space, active and previous links, installed manifest, health, CPU history and availability of the shared deployment lock. Coordinate with other uploads. Use the exact reviewed commit and tested archive from the clean workstation build. Verify local reconstruction, compare its base with the installed release and check the checksum file. Keep the archive, journal and evidence private and outside Git. Only public release contents may enter the package. Do not pass keys, signed URLs, data, credentials or source checkouts to the VM.

Run the transport and receiver tests before publishing. Keep a game tab open without loading feedback. After the authorized fast-forward, verify GitHub main equals `REVISION` and the live service still reports `CURRENT`. Use the verified subscription, resource group and private `OUT` from the checklist. All commands run from the repository root.

```sh
python3 -I -B deployment/scripts/tests/stage-xmu.test.py
python3 -I -B deployment/scripts/tests/send-release.test.py
python3 -I -B deployment/scripts/tests/receive-release.test.py
stage_xmu_release() {
  local action="$1"
  shift
  python3 -I -B deployment/scripts/stage-xmu.py "$action" "$REVISION" "$CURRENT" \
    "$OUT/world-xmu-$REVISION.tar.gz" "$OUT/$REVISION-journal.jsonl" "$@"
}
stage_xmu_release status
```

Check the current link, previous link and any prior receipt. Before first delivery expect the current link to end in `CURRENT`, receipt `none`, lock `idle` and zeroes in the part map. Stop on an unexpected link, missing response, partial result, conflicting operation or a mismatched receipt. A busy VM, degraded health or stale CPU measurements require a pause. The three most recent Azure samples must each have average CPU below 8% and maximum below 14%, with the latest sample under six minutes old. The guest independently stops at 70% and limits the transfer and receiver to 3% of one CPU, nice 19 and idle I/O. Keep watching both games during the operation.

## Stage and check

```sh
stage_xmu_release stage
stage_xmu_release status
```

Each part has its own SHA-256 receipt and a private operation journal entry. The stage is `/srv/world/releases/world-xmu/.staged-<archive-sha256>` with mode 0700. A zero in the part map means absent, a one means verified and X means a mismatch. Staging skips verified parts. For a bounded transfer use zero-based indices, for example `stage_xmu_release stage --start 0 --stop 4` for the first four parts. This operation never overwrites conflicting contents.

After interruption, compare the journal against the live API, both links, target receipt and complete status map. Confirm no prior operation is still running. With unchanged pins, resume the same package only for missing parts. A corrupt or linked part needs operator inspection. Keep both service releases and all unrelated transfers intact.

## Activate once

Require an all-ones map and the expected links, no candidate receipt, an idle lock, healthy sites and current CPU observations. Recheck both Git IDs. The activation step verifies each part and the full digest and hands the archive to the standard locked receiver. Its first public check follows the switch. Explicitly verify the two acknowledgments, active and previous links, archive receipt and public version.

```sh
stage_xmu_release activate
stage_xmu_release status
bun run services:status --public
```

If a reply is missing, use status even if production or main already moved. A live target needs verification. Never repeat an uncertain switch. For a failed switch or rollback follow the [recovery procedure](../../nginx-routing/README.md#recover). Preserve the staging area while investigating.

After a VM reboot the lock can report `absent`. Verify there is no active rollout and repeat all readiness checks. The standard receiver recreates the lock. If the receiver installed a receipt before a failed switch, normal activation refuses to repeat it. Confirm automatic rollback of both links and configuration, resolve the failure, then verify the old release is healthy, all parts are present and the receipt matches the identical archive. For this recovery only, use `stage_xmu_release activate --after-rollback "$PREVIOUS"` with the verified previous full Git ID from before the failed attempt, or `none` if that link was absent.

After all [public checks](../../nginx-routing/README.md#transfer-and-check) including the prior game tab and delayed CPU history, use `stage_xmu_release clean` and check status once more. Cleanup verifies the live and previous links, installed receipt and any remaining part before removing only the known transfer files. A completed cleanup leaves the target receipt and an all-zero part map.
