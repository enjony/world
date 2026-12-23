#!/usr/bin/env python3
"""Upload to a temporary protected World receiver. Never activates a service."""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import http.client
import json
import os
from pathlib import Path
import runpy
import secrets
import socket
import ssl
import stat
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OLD = runpy.run_path(str(HERE / "send-zhangzhou.py"))
GUEST = HERE / "fast-receiver.py"
RX = runpy.run_path(str(GUEST))
SERVICE, HOST = RX["SERVICE"], RX["HOST"]
require = RX["require"]
sha = RX["sha"]
LIMIT = 10.0
PROBE = 10 * 1024 * 1024


def prepare(data, streams, runs, mode, revision, previous, siming, site):
    require(1 <= streams <= 8 and 1 <= runs <= 8, "Invalid trial or stream count")
    secrets_by_trial = [[secrets.token_hex(32) for _ in range(streams)] for _ in range(runs)]
    spec = dict(action=mode, revision=revision, previous=previous, siming=siming,
                size=len(data), digest=sha(data), site=site, id=secrets.token_hex(12),
                tickets=[[sha(k.encode("ascii")) for k in row] for row in secrets_by_trial])
    RX["validate"](spec)
    return spec, secrets_by_trial


def uri(spec):
    return "/_world-transfer/" + spec["id"]


def upload(data, spec, trial, keys, connect, limit=LIMIT):
    """Wall time includes resolution, fresh TLS, all bytes, fsync and a verified receipt."""
    require(len(data) == spec["size"] and sha(data) == spec["digest"], "Local data changed")
    count = len(keys)
    require([sha(k.encode("ascii")) for k in keys] == spec["tickets"][trial], "Wrong tickets")
    started = time.monotonic()

    def send(i):
        first, end = len(data) * i // count, len(data) * (i + 1) // count
        body = memoryview(data)[first:end]
        conn = connect(limit)
        try:
            def budget():
                left = limit - (time.monotonic() - started)
                if left <= 0:
                    raise TimeoutError("Upload exceeded the time budget")
                conn.sock.settimeout(left)
            conn.connect()
            budget()
            conn.request("PUT", uri(spec), body=body, headers={
                "Content-Type": "application/octet-stream", "Content-Length": str(len(body)),
                "Authorization": "Bearer " + keys[i], "Connection": "close"})
            budget()
            res = conn.getresponse()
            raw = res.read(2048)
            require(res.status == 201 and len(raw) < 2048, f"Unconfirmed segment {i}: HTTP {res.status}")
            item = json.loads(raw)
            require(item.get("trial") == trial and item.get("index") == i and
                    item.get("bytes") == len(body) and item.get("piece") == sha(body),
                    "Invalid segment receipt")
            return item
        finally:
            conn.close()

    with ThreadPoolExecutor(max_workers=count) as pool:
        replies = [f.result() for f in as_completed([pool.submit(send, i) for i in range(count)])]
    complete = [r for r in replies if "sha256" in r]
    require(len(complete) == 1 and complete[0]["sha256"] == spec["digest"] and
            complete[0]["objectBytes"] == len(data), "Missing whole-file receipt")
    elapsed = time.monotonic() - started
    return {"trial": trial + 1, "streams": count, "bytes": len(data), "sha256": spec["digest"],
            "seconds": round(elapsed, 6), "mbps": round(8 * len(data) / elapsed / 1e6, 2),
            "withinLimit": elapsed <= limit}


def ready(spec, connect):
    conn = connect(4)
    try:
        conn.request("HEAD", uri(spec), headers={"Cache-Control": "no-store", "Connection": "close"})
        res = conn.getresponse()
        if res.status == 404:
            return False
        require(res.status == 204 and res.getheader("X-World-Upload") == spec["id"],
                f"Unexpected readiness response {res.status}")
        return True
    finally:
        conn.close()


def guest_script(spec):
    RX["validate"](spec)
    # No raw access ticket, archive bytes, account key or login is sent through Run Command.
    text = base64.b64encode(GUEST.read_bytes()).decode("ascii")
    job = json.dumps(spec, separators=(",", ":"))
    require(len(job) < 16384, "Oversized envelope")
    return f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
exec systemd-run --quiet --pipe --collect --wait -p CPUQuota=10% -p Nice=19 \\
  -p IOSchedulingClass=idle -p NoNewPrivileges=yes -- /bin/bash -s <<'WORLD_ONCE'
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
work=$(mktemp -d /run/world-receive-XXXXXXXX)
trap 'rm -f -- "$work/receive.py"; rmdir -- "$work"' EXIT
echo '{text}' | base64 -d > "$work/receive.py"
echo '{sha(GUEST.read_bytes())}  '"$work/receive.py" | sha256sum -c --quiet -
python3 -I -B "$work/receive.py" <<'WORLD_GRANTS'
{job}
WORLD_GRANTS
WORLD_ONCE
"""


def record(path, spec, state, **extra):
    fields = {k: spec[k] for k in ("action", "id", "revision", "previous", "siming", "size", "digest")}
    fields.update(state=state, utc=datetime.now(timezone.utc).isoformat(), **extra)
    flags = os.O_WRONLY | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK
    if state == "in_flight":
        flags |= os.O_CREAT | os.O_EXCL
    fd = os.open(path, flags, 0o600)
    with os.fdopen(fd, "a") as out:
        st = os.fstat(fd)
        require(stat.S_ISREG(st.st_mode) and st.st_uid == os.getuid() and st.st_nlink == 1 and
                stat.S_IMODE(st.st_mode) == 0o600, "Use a private operation log")
        out.write(json.dumps(fields) + "\n")
        out.flush()
        os.fsync(out.fileno())
    print(json.dumps(fields), flush=True)


def healthy(spec):
    if spec["action"] == "stage":
        OLD["check_pins"](spec["revision"], spec["previous"], spec["siming"], SERVICE)
    else:
        require(OLD["live"](SERVICE) == spec["previous"] and
                OLD["live"]("world-xmu") == spec["siming"], "Live revision moved")
    OLD["local"]("curl", "-qfsS", "--max-time", "8", "-o", "/dev/null",
                 "https://world-issues.leikunx.com/api/issues?limit=1")
    OLD["cpu"]()


def confirm(reply, spec):
    lines = reply.splitlines()
    require("ROUTE_RESTORED " + spec["site"] in lines, "Check Nginx restoration")
    expected = "UPLOAD_VERIFIED " + spec["digest"] + " " + str(len(spec["tickets"]))
    require(expected in lines, "No independent VM receipt")
    if spec["action"] == "stage":
        require("STAGED " + spec["digest"] in lines, "Reconcile private stage")


def summary(spec, receipts):
    require(len(receipts) == len(spec["tickets"]), "Incomplete transfer")
    for trial, item in enumerate(receipts):
        require(item["trial"] == trial + 1 and item["streams"] == len(spec["tickets"][trial]) and
                item["bytes"] == spec["size"] and item["sha256"] == spec["digest"] and
                item["seconds"] > 0, "Inconsistent transfer receipts")
    seconds = [item["seconds"] for item in receipts]
    # Check the original unrounded decision even when the displayed time rounds to 10.000000.
    passed = all(item["withinLimit"] is True for item in receipts) and max(seconds) <= LIMIT
    return dict(allWithinLimit=passed, meanSeconds=round(sum(seconds) / len(seconds), 6),
                worstSeconds=max(seconds))


def deliver(data, spec, keys, journal):
    context = ssl.create_default_context()
    context.minimum_version = ssl.TLSVersion.TLSv1_2

    def connection(timeout):
        return http.client.HTTPSConnection(HOST, context=context, timeout=timeout)

    healthy(spec)
    require(not ready(spec, connection), "Transfer path already exists")
    with tempfile.TemporaryDirectory(prefix="world-fast-") as work, ThreadPoolExecutor(1) as pool:
        path = Path(work) / "prepare.sh"
        path.write_text(guest_script(spec), encoding="ascii")
        record(journal, spec, "in_flight")
        start = time.monotonic()
        request = pool.submit(OLD["COMMON"]["azure"], path)
        results = []
        try:
            try:
                while not request.done() and time.monotonic() - start < 110:
                    if ready(spec, connection):
                        RX["stable"](lambda: ready(spec, connection), time.monotonic() + 12)
                        break
                    time.sleep(.75)
                else:
                    raise RuntimeError("Opening the receiver was not confirmed")
                record(journal, spec, "ready", setupSeconds=round(time.monotonic() - start, 3))
                for trial, row in enumerate(keys):
                    if trial and trial % 3 == 0:
                        healthy(spec)
                    receipt = upload(data, spec, trial, row, connection)
                    record(journal, spec, "receipt", receipt=receipt)
                    results.append(receipt)
                finished = time.monotonic()
            finally:
                reply = request.result(timeout=300)
                print(reply[-1800:], flush=True)
                require(not ready(spec, connection), "Receiver still reachable")
                confirm(reply, spec)
            healthy(spec)
            report = summary(spec, results)
        except BaseException:
            record(journal, spec, "uncertain", elapsed=round(time.monotonic() - start, 3))
            raise
        end = time.monotonic()
        record(journal, spec, "confirmed", **report, postflightSeconds=round(end - finished, 3),
               totalSeconds=round(end - start, 3))
        require(report["allWithinLimit"],
                "Transfer missed the 10-second target. Do not activate or retry blindly.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["probe", "stage"])
    parser.add_argument("revision", help="Live Zhangzhou SHA on probe, approved target SHA on stage")
    parser.add_argument("previous", help="Current Zhangzhou SHA")
    parser.add_argument("siming", help="Current Siming SHA")
    parser.add_argument("journal", type=Path, help="New protected journal outside the checkout")
    parser.add_argument("--archive", type=Path, help="Reviewed Zhangzhou upgrade, at most 16 MiB (stage only)")
    parser.add_argument("--streams", default=4, type=int, choices=range(1, 9))
    parser.add_argument("--trials", type=int, choices=range(5, 9), help="10 MiB probes, default 5")
    parser.add_argument("--temporary-https-approved", action="store_true", required=True,
                        help="Confirm prior authorization for the temporary route and graceful reloads")
    args = parser.parse_args()
    if args.action == "stage" and (args.trials is not None or not args.archive):
        parser.error("stage requires --archive and always sends exactly once")
    if args.action == "probe" and (args.archive or args.revision != args.previous):
        parser.error("probe uses a generated fixture and the current revision only")
    os.umask(0o077)
    require(socket.gethostname().split(".")[0].lower() != OLD["VM"] and not ROOT.is_relative_to("/srv/world"),
            "Delivery runs on a workstation only")
    require(not args.journal.resolve().is_relative_to(ROOT) and not os.path.lexists(args.journal),
            "Use a new private journal outside the source checkout")
    require(os.environ["AZURE_RESOURCE_GROUP"].lower() == "vm-world-leikunx_group" and
            OLD["local"]("az", "account", "show", "--query", "id", "-o", "tsv",
                         "--only-show-errors") == os.environ["AZURE_SUBSCRIPTION_ID"],
            "Confirm Azure subscription")
    if args.action == "probe":
        data, trials = os.urandom(PROBE), args.trials or 5
    else:
        delivery = OLD["Delivery"](args.archive, args.revision, args.previous, args.siming)
        require(args.archive.stat().st_size <= RX["MAX_BYTES"], "Use normal transfer over 16 MiB")
        data, trials = args.archive.read_bytes(), 1
        require(sha(data) == delivery.sha, "Package changed")
    site = sha((ROOT / "nginx-routing/nginx/sites-available" / HOST).read_bytes())
    spec, tokens = prepare(data, args.streams, trials, args.action, args.revision,
                           args.previous, args.siming, site)
    deliver(data, spec, tokens, args.journal)


if __name__ == "__main__":
    main()
