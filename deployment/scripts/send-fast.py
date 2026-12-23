#!/usr/bin/env python3
"""Upload to a temporary protected World receiver. Never activates a service."""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import http.client
import io
import json
import os
from pathlib import Path
import runpy
import secrets
import socket
import ssl
import stat
import tarfile
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OLD = runpy.run_path(str(HERE / "send-zhangzhou.py"))
XMU = runpy.run_path(str(HERE / "stage-xmu.py"))
GUEST = HERE / "fast-receiver.py"
RX = runpy.run_path(str(GUEST))
SERVICE = OLD["SERVICE"]  # Keep the original Zhangzhou CLI compatible.
SIMING = RX["SIMING"]
require = RX["require"]
sha = RX["sha"]
LIMIT = 10.0
PROBE = 10 * 1024 * 1024


def prepare(data, streams, runs, mode, revision, previous, siming, site, service=SERVICE):
    require(1 <= streams <= 8 and 1 <= runs <= 8, "Invalid trial or stream count")
    secrets_by_trial = [[secrets.token_hex(32) for _ in range(streams)] for _ in range(runs)]
    spec = dict(action=mode, service=service, revision=revision, previous=previous, siming=siming,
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
    target = RX["validate"](spec)
    # No raw access ticket, archive bytes, account key or login is sent through Run Command.
    text = base64.b64encode(GUEST.read_bytes()).decode("ascii")
    job = json.dumps(spec, separators=(",", ":"))
    require(len(job) < 16384, "Oversized envelope")
    return f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
exec systemd-run --quiet --pipe --collect --wait -p CPUQuota={target.quota}% -p Nice=19 \\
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
    fields = {k: spec[k] for k in ("action", "service", "site", "id", "revision", "previous",
                                  "siming", "size", "digest")}
    fields.update(state=state, utc=datetime.now(timezone.utc).isoformat(),
                  receiver=sha(GUEST.read_bytes()), **extra)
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


def healthy(spec, checkout=ROOT):
    service = spec["service"]
    if spec["action"] == "stage":
        OLD["check_pins"](spec["revision"], spec["previous"], spec["siming"], service, checkout=checkout)
    else:
        for name, pin in {service: spec["previous"], SIMING: spec["siming"]}.items():
            require(OLD["live"](name) == pin, "Live revision moved")
    OLD["local"]("curl", "-qfsS", "--max-time", "8", "-o", "/dev/null",
                 "https://world-issues.leikunx.com/api/issues?limit=1")
    (XMU if service == SIMING else OLD)["cpu"]()


def confirm(reply, spec):
    lines = reply.splitlines()
    require(lines.count("ROUTE_RESTORED " + spec["site"]) == 1, "Check Nginx restoration")
    require(lines.count("TRANSFER_OK " + spec["service"] + " " + spec["id"]) == 1,
            "Unexpected service or transfer receipt")
    expected = "UPLOAD_VERIFIED " + spec["digest"] + " " + str(len(spec["tickets"]))
    require(lines.count(expected) == 1, "No independent VM receipt")
    if spec["action"] == "stage":
        require(lines.count("STAGED " + spec["digest"]) == 1, "Reconcile private stage")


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


def check_probes(paths, spec):
    """Do not accept another service's measurements, incomplete trials or a duplicated run."""
    ids, digests = set(), set()
    require(len(paths) == 2, "Supply both independent probe journals")
    for path in paths:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd) as stream:
            st = os.fstat(fd)
            require(stat.S_ISREG(st.st_mode) and st.st_uid == os.getuid() and st.st_nlink == 1 and
                    stat.S_IMODE(st.st_mode) == 0o600 and st.st_size <= 65536,
                    "Expected a private probe journal")
            rows = [json.loads(line) for line in stream]
        count = len(rows) - 3
        require(5 <= count <= 8 and [r["state"] for r in rows] ==
                ["in_flight", "ready", *(["receipt"] * count), "confirmed"], "Incomplete probe")
        start, end = rows[0], rows[-1]
        identity = dict(action="probe", service=spec["service"], site=spec["site"],
                        revision=spec["previous"], previous=spec["previous"], siming=spec["siming"],
                        receiver=sha(GUEST.read_bytes()), id=start["id"], digest=start["digest"], size=PROBE)
        require(all(row.items() >= identity.items() for row in rows), "Probe target or receiver changed")
        require(start["id"] not in ids and start["digest"] not in digests, "Duplicate benchmark")
        ids.add(start["id"])
        digests.add(start["digest"])
        report = summary(dict(identity, tickets=spec["tickets"] * count),
                         [r["receipt"] for r in rows[2:-1]])
        require(report["allWithinLimit"] and end.items() >= report.items(), "Probe missed its limit")


def deliver(data, spec, keys, journal, *, checkout=ROOT):
    target = RX["validate"](spec)
    context = ssl.create_default_context()
    context.minimum_version = ssl.TLSVersion.TLSv1_2

    def connection(timeout):
        return http.client.HTTPSConnection(target.host, context=context, timeout=timeout)

    healthy(spec, checkout)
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
                        healthy(spec, checkout)
                    receipt = upload(data, spec, trial, row, connection)
                    record(journal, spec, "receipt", receipt=receipt)
                    results.append(receipt)
                finished = time.monotonic()
            finally:
                reply = request.result(timeout=300)
                print(reply[-1800:], flush=True)
                require(not ready(spec, connection), "Receiver still reachable")
                confirm(reply, spec)
            healthy(spec, checkout)
            report = summary(spec, results)
        except BaseException:
            record(journal, spec, "uncertain", elapsed=round(time.monotonic() - start, 3))
            raise
        end = time.monotonic()
        record(journal, spec, "confirmed", **report, postflightSeconds=round(end - finished, 3),
               totalSeconds=round(end - start, 3))
        require(report["allWithinLimit"],
                "Transfer missed the 10-second target. Do not activate or retry blindly.")


def reviewed_site(target, checkout=ROOT):
    inventory = json.loads((checkout / "nginx-routing/production.json").read_bytes())
    service = inventory["services"][target.name]
    require(inventory["root"] == "/srv/world" and service["mode"] == "api" and
            service["hostname"] == target.host and service["unit"] == target.name + ".service" and
            service["staticRoot"] == str(RX["LINKS"] / target.name / "dist/client"),
            "Target differs from reviewed inventory")
    site = (checkout / "nginx-routing/nginx/sites-available" / target.host).read_bytes()
    require(site.count(b"    location ^~ /api/ {") == 1 and
            ("server_name " + target.host + ";").encode() in site and
            ("root " + service["staticRoot"] + ";").encode() in site and
            f'proxy_pass http://127.0.0.1:{service["port"]};'.encode() in site,
            "Check this service's HTTPS site before use")
    return sha(site)


def check_checkout(checkout, target):
    # Transport tooling can be reviewed separately from a pinned release.
    # Never import code from a supplied application checkout.
    for path in {ROOT, checkout}:
        git = ("git", "-C", str(path))
        require(not path.is_relative_to("/srv/world") and
                OLD["local"](*git, "rev-parse", "--show-toplevel") == str(path) and
                not OLD["local"](*git, "status", "--porcelain", "--untracked-files=all"),
                "Use clean workstation checkouts for the tool and release")
    site = reviewed_site(target)
    require(checkout == ROOT or reviewed_site(target, checkout) == site,
            "Tool and release disagree on the target site")
    return site


def reviewed_archive(path, service, revision, previous, siming):
    require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= RX["MAX_BYTES"],
            "Use a regular release archive up to 16 MiB")
    if service == SIMING:
        require(previous == siming, "Conflicting Siming pins")
        release = XMU["Release"](path, revision, previous, from_https=True)
    else:
        release = OLD["Delivery"](path, revision, previous, siming, service)
    # Check the same bytes the official sender pinned, even if a different
    # service's tarball and checksum were both renamed. No extraction here.
    data = b"".join(release.parts)
    require(sha(data) == release.sha, "Archive changed")
    metadata = {}
    with tarfile.open(fileobj=io.BytesIO(data), mode="r|gz") as archive:
        for member in archive:
            if member.name in ("release/package.json", "release/version.json"):
                require(member.isfile() and member.size <= 1024 * 1024 and member.name not in metadata,
                        "Invalid release metadata")
                metadata[member.name] = json.load(archive.extractfile(member))
    require(metadata.get("release/package.json", {}).get("name") == service and
            metadata.get("release/version.json", {}).get("commitId") == revision,
            "Wrong archive service or revision")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("action", choices=["probe", "stage"])
    parser.add_argument("--service", choices=RX["SERVICES"], default=SERVICE,
                        help="Use the selected site's own TLS listener and private receiver layout")
    parser.add_argument("--release-checkout", type=Path, default=ROOT,
                        help="Clean application checkout if using separately reviewed transfer tools")
    parser.add_argument("revision", help="Live service SHA on probe, approved target SHA on stage")
    parser.add_argument("previous", help="Current service SHA")
    parser.add_argument("siming", help="Current Siming SHA")
    parser.add_argument("journal", type=Path, help="New protected journal outside the checkout")
    parser.add_argument("--archive", type=Path, help="Reviewed service upgrade, at most 16 MiB (stage only)")
    parser.add_argument("--streams", default=4, type=int, choices=range(1, 9))
    parser.add_argument("--trials", type=int, choices=range(5, 9), help="10 MiB probes, default 5")
    parser.add_argument("--probes", type=Path, nargs=2, metavar=("FIRST", "SECOND"),
                        help="Two verified probe journals for this service and stream count")
    parser.add_argument("--temporary-https-approved", action="store_true", required=True,
                        help="Confirm prior authorization for the temporary route and graceful reloads")
    args = parser.parse_args()
    if args.action == "stage" and (args.trials is not None or not args.archive):
        parser.error("stage requires --archive and always sends exactly once")
    if args.action == "stage" and not args.probes and args.service != SERVICE:
        parser.error("New targets require --probes FIRST SECOND")
    if args.action == "probe" and (args.archive or args.probes or args.revision != args.previous):
        parser.error("probe uses a generated fixture and the current revision only")
    os.umask(0o077)
    require(socket.gethostname().split(".")[0].lower() != OLD["VM"] and not ROOT.is_relative_to("/srv/world"),
            "Delivery runs on a workstation only")
    checkout = args.release_checkout.resolve(strict=True)
    require(not any(args.journal.resolve().is_relative_to(tree) for tree in (ROOT, checkout))
            and not os.path.lexists(args.journal),
            "Use a new private journal outside the source checkout")
    target = RX["Target"](args.service)
    site = check_checkout(checkout, target)
    if args.action == "probe":
        data, trials = os.urandom(PROBE), args.trials or 5
    else:
        data = reviewed_archive(args.archive, args.service, args.revision, args.previous, args.siming)
        trials = 1
    spec, tokens = prepare(data, args.streams, trials, args.action, args.revision,
                           args.previous, args.siming, site, args.service)
    if args.probes:
        check_probes(args.probes, spec)
    group, sub = os.environ["AZURE_RESOURCE_GROUP"], os.environ["AZURE_SUBSCRIPTION_ID"]
    require(group.lower() == "vm-world-leikunx_group" and
            OLD["local"]("az", "account", "show", "--query", "id", "-o", "tsv",
                         "--only-show-errors") == sub, "Confirm Azure subscription")
    address = OLD["local"]("az", "vm", "show", "-d", "--subscription", sub, "-g", group, "-n",
                           OLD["VM"], "--query", "publicIps", "-o", "tsv", "--only-show-errors")
    require(address == socket.gethostbyname(target.host), "Service DNS does not match the World VM")
    deliver(data, spec, tokens, args.journal, checkout=checkout)


if __name__ == "__main__":
    main()
