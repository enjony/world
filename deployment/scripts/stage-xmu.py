#!/usr/bin/env python3
"""Stage large Siming updates or verify and promote an existing HTTPS stage.

Serial staging uses one authenticated Azure request per 128 KiB part.
Use --from-https only for status, activate or clean. Staging never activates.
The standard sender, receiver, release format and rollback path are unchanged.
"""
import argparse
import base64
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import runpy
import socket
import stat
import subprocess
import tempfile

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parents[1]
TX = runpy.run_path(str(SCRIPTS / "send-release.py"))
PART = TX["AZURE_PART"]
VM = TX["VM"]
SITE = "https://world-xmu.leikunx.com"
BASE = "/srv/world/releases/world-xmu"
LINK = "/srv/world/services/world-xmu"
END = "\nXMU_STAGE\n"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return sha256(data).hexdigest()


def encode(name, data):
    encoded = base64.b64encode(data).decode("ascii")
    lines = "\n".join(encoded[i:i + 65536] for i in range(0, len(encoded), 65536))
    return f"""base64 -d > {name} <<'XMU_BYTES'
{lines}
XMU_BYTES
echo "{digest(data)}  {name}" | sha256sum -c --quiet -
"""


class Release:
    def __init__(self, path, revision, expected, *, from_https=False):
        require(isinstance(from_https, bool), "Invalid transfer mode")
        require(path.name == f"world-xmu-{revision}.tar.gz" and
                not path.is_symlink() and path.is_file(), "Expected a regular Siming archive")
        size = path.stat().st_size
        require(0 < size <= 128 * PART, "Expected a nonempty Siming archive of at most 16 MiB")
        require(from_https or size > TX["AZURE_LIMIT"],
                "Serial model staging requires an archive over 2 MiB")
        self.from_https = from_https
        checksum = path.with_name(path.name + ".sha256")
        require(checksum.is_file() and not checksum.is_symlink(), "Missing checksum")
        proof = checksum.read_text()
        self.sha = proof[:64]
        TX["validate"](path, self.sha, revision, expected)
        data = path.read_bytes()
        require(len(data) == size and digest(data) == self.sha and proof == f"{self.sha}  {path.name}\n",
                "Archive checksum mismatch")
        self.revision, self.expected = revision, expected
        self.parts = [data[i:i + PART] for i in range(0, len(data), PART)]
        self.start = f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = {VM}
test "$(id -u)" = 0
exec systemd-run --quiet --wait --pipe --collect -p CPUQuota=3% -p Nice=19 -p IOSchedulingClass=idle -- /bin/bash -s <<'XMU_STAGE'
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
base={BASE}
current={LINK}
stage="$base/.staged-{self.sha}"
test "$(realpath "$base")" = "$base"
case "$(stat -c %u:%a "$base")" in 0:755|0:700|0:750) ;; *) exit 1 ;; esac
other="$base/.transfer-{self.sha}"
if [[ -e "$other" || -L "$other" ]]; then
  echo 'Conflicting Siming transfer. Reconcile the original upload first.' >&2
  exit 1
fi
"""
        self.lock = """test -d "$stage" && test ! -L "$stage" || exit 1
test "$(stat -c %u:%a "$stage")" = 0:700
exec 8<"$stage"
flock -n 8
cd "$stage"
"""
        self.guard = f"""test "$(readlink "$current")" = "$base/{expected}"
systemctl is-active --quiet nginx
systemctl is-active --quiet world-xmu
{TX["CPU_GUARD"]}
"""
        self.receipt = f'"$base/.deploy/{revision}/archive.sha256"'

    def status(self):
        # Read-only even after a lost activation reply or a rollback. Report a
        # complete fixed-length bitmap so a truncated Azure tail cannot pass.
        script = self.start + f"""echo 'BEGIN {self.sha}'
echo "CURRENT $(readlink "$current")"
echo "PREVIOUS $(readlink "$current-previous" || echo none)"
if [[ -f {self.receipt} ]]; then echo "RECEIPT $(cat {self.receipt})"; else echo 'RECEIPT none'; fi
lock=/run/lock/world-xmu-deploy
if [[ ! -e "$lock" && ! -L "$lock" ]]; then echo 'LOCK absent'
elif [[ -f "$lock" && ! -L "$lock" ]] && (exec 9<"$lock" && flock -n 9); then echo 'LOCK idle'
else echo 'LOCK busy'; fi
bits=
if [[ ! -e "$stage" && ! -L "$stage" ]]; then
  bits={'0' * len(self.parts)}
else
{self.lock}"""
        for i, data in enumerate(self.parts):
            script += f"""if [[ ! -e {i:04} && ! -L {i:04} ]]; then bits+=0
elif [[ -f {i:04} && ! -L {i:04} ]] && echo '{digest(data)}  {i:04}' | sha256sum -c --status -; then bits+=1
else bits+=X; fi
"""
        return script + f"""fi
echo "PARTS $bits"
echo 'END {self.sha}'""" + END

    def parse(self, reply):
        rows = reply.splitlines()
        first = f"BEGIN {self.sha}"
        last = f"END {self.sha}"
        require(rows.count(first) == rows.count(last) == 1, "Incomplete status")
        middle = rows[rows.index(first) + 1:rows.index(last)]
        keys = ["CURRENT", "PREVIOUS", "RECEIPT", "LOCK", "PARTS"]
        require([s.partition(" ")[0] for s in middle] == keys, "Unexpected status")
        info = dict(s.split(" ", 1) for s in middle)
        bits = info["PARTS"]
        require(len(bits) == len(self.parts) and set(bits) <= set("01X"), "Incomplete part map")
        return info

    def part(self, i):
        require(not self.from_https, "An HTTPS transfer cannot send serial parts")
        require(0 <= i < len(self.parts), "Bad part number")
        data = self.parts[i]
        name = f"{i:04}"
        marker = f"PART_OK {i} {digest(data)}"
        body = self.start + self.guard + """if [[ ! -e "$stage" ]]; then mkdir -m 700 -- "$stage"; fi
""" + self.lock + f"""if [[ ! -e {name} && ! -L {name} ]]; then
  temp=$(mktemp .part-XXXXXXXX)
  trap 'rm -f -- "$temp"' EXIT
{encode('"$temp"', data)}  mv -T -- "$temp" {name}
  trap - EXIT
fi
test -f {name} && test ! -L {name} || exit 1
echo '{digest(data)}  {name}' | sha256sum -c --quiet -
echo '{marker}'""" + END
        return body, [marker]

    def verify_parts(self, cleanup=False):
        body = ""
        for i, data in enumerate(self.parts):
            check = f"""test -f {i:04} && test ! -L {i:04} || exit 1
echo '{digest(data)}  {i:04}' | sha256sum -c --quiet -
"""
            if cleanup:
                check = f"if [[ -e {i:04} || -L {i:04} ]]; then\n{check}fi\n"
            body += check
        return body

    @property
    def files(self):
        return " ".join(f"{i:04}" for i in range(len(self.parts)))

    def activate(self):
        # Leave staging intact until the public version and both links have
        # been verified. The receiver owns the shared lock and rollback.
        body = self.start + self.guard + self.lock + self.verify_parts()
        body += f"""work=$(mktemp -d "$base/.activate-XXXXXXXX")
trap 'python3 -I -B -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
cat -- {self.files} > "$work/release.tar.gz"
cd "$work"
echo '{self.sha}  release.tar.gz' | sha256sum -c --quiet -
{encode('receive-release.py', TX['RECEIVER'].read_bytes())}
{TX["CPU_GUARD"]}
python3 -I -B "$work/receive-release.py" "$work/release.tar.gz" {self.sha} {self.revision} {self.expected}
test "$(readlink "$current")" = "$base/{self.revision}"
test "$(readlink "$current-previous")" = "$base/{self.expected}"
test "$(cat {self.receipt})" = "{self.sha}"
echo 'RECEIPT_OK {self.sha}'""" + END
        return body, ["RELEASE_OK " + self.revision, "RECEIPT_OK " + self.sha]

    def clean(self):
        body = self.start + f"""test "$(readlink "$current")" = "$base/{self.revision}"
test "$(readlink "$current-previous")" = "$base/{self.expected}"
test "$(cat {self.receipt})" = "{self.sha}"
{TX["CPU_GUARD"]}
if [[ -e "$stage" || -L "$stage" ]]; then
{self.lock}{self.verify_parts(cleanup=True)}
rm -f -- {self.files}
cd "$base"
rmdir -- "$stage"
fi
echo 'CLEAN_OK {self.sha}'""" + END
        return body, ["CLEAN_OK " + self.sha]


def local(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True, timeout=65).strip()


def cpu():
    sub = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    resource = f"/subscriptions/{sub}/resourceGroups/{group}/providers/Microsoft.Compute/virtualMachines/{VM}"
    rows = json.loads(local(
        "az", "monitor", "metrics", "list", "--resource", resource, "--metric", "Percentage CPU",
        "--interval", "PT1M", "--aggregation", "Average", "Maximum", "--offset", "12m",
        "--query", "value[0].timeseries[0].data", "-o", "json"))
    samples = [r for r in rows if r.get("average") is not None and r.get("maximum") is not None][-3:]
    require(len(samples) == 3, "Missing VM CPU history")
    stamp = datetime.fromisoformat(samples[-1]["timeStamp"].replace("Z", "+00:00"))
    age = (datetime.now(timezone.utc) - stamp).total_seconds()
    print("Azure CPU", samples, flush=True)
    require(-60 < age < 360 and all(p["average"] < 8 and p["maximum"] < 14 for p in samples),
            "Wait for a quiet VM and current CPU history")


def pins(release, live):
    require(local("git", "rev-parse", "HEAD") == release.revision and
            not local("git", "status", "--porcelain", "--untracked-files=all"),
            "Wrong or dirty checkout")
    TX["check_before_activation"](release.revision, live)
    health = json.loads(local("curl", "-qfsS", "--max-time", "12", SITE + "/api/health"))
    require(health.get("service") == "world-xmu" and health.get("status") == "ok", "Service health")


def record(path, release, operation, state):
    entry = {"at": datetime.now(timezone.utc).isoformat(), "target": VM, "service": "world-xmu",
             "revision": release.revision, "expected": release.expected, "digest": release.sha,
             "operation": operation, "state": state}
    if release.from_https:
        entry["transport"] = "https"
    flags = os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(path, flags, 0o600), "ab", buffering=0) as log:
        info = os.fstat(log.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid() and
                stat.S_IMODE(info.st_mode) == 0o600 and info.st_nlink == 1, "Private journal required")
        line = (json.dumps(entry) + "\n").encode()
        require(log.write(line) == len(line), "Incomplete journal write")
        os.fsync(log.fileno())


def dispatch(release, journal, operation, body, markers):
    require(len(body) < 180000 and (markers or operation == "status"), "Unbounded request")
    with tempfile.TemporaryDirectory(prefix="xmu-transfer-") as work:
        script = Path(work) / "request.sh"
        script.write_text(body, encoding="ascii")
        record(journal, release, operation, "in_flight")
        print("Dispatch", operation, flush=True)
        try:
            reply = TX["azure"](script)
            print(reply, flush=True)
            require(all(reply.splitlines().count(marker) == 1 for marker in markers),
                    "Missing acknowledgment. Check status and live version")
            info = release.parse(reply) if operation == "status" else None
        except BaseException:
            record(journal, release, operation, "uncertain")
            raise
        record(journal, release, operation, "confirmed")
        return info


def validate_options(action, from_https, start, stop, restored_previous):
    require(action in ("status", "stage", "activate", "clean"), "Invalid action")
    require(not from_https or action != "stage", "--from-https cannot stage serial parts")
    require(action == "stage" or (start is None and stop is None),
            "--start and --stop are only valid for serial staging")
    require(restored_previous is None or action == "activate", "Rollback retry only for activation")
    require(restored_previous in (None, "none") or
            (isinstance(restored_previous, str) and re.fullmatch("[0-9a-f]{40}", restored_previous)),
            "Expected a restored full Git ID or none")


def deliver(release, journal, action, start=None, stop=None, *, restored_previous=None):
    validate_options(action, release.from_https, start, stop, restored_previous)
    count = len(release.parts)
    start = 0 if start is None else start
    last = count if stop is None else stop
    require(0 <= start < last <= count, "Invalid part range")
    info = dispatch(release, journal, "status", release.status(), [])
    if action == "status":
        return info
    require(info["LOCK"] in ("idle", "absent") and "X" not in info["PARTS"],
            "Busy VM or corrupt staging")
    cpu()
    if action == "clean":
        require(info["CURRENT"] == BASE + "/" + release.revision and
                info["PREVIOUS"] == BASE + "/" + release.expected and
                info["RECEIPT"] == release.sha, "Check both links and receipt")
        pins(release, release.revision)
        dispatch(release, journal, "clean", *release.clean())
        return
    require(info["CURRENT"] == BASE + "/" + release.expected, "Unexpected live release")
    if restored_previous is None:
        require(info["RECEIPT"] == "none", "Reconcile prior receipt")
    else:
        # The receiver writes the receipt before activation. Require an explicit,
        # verified rollback and the exact same archive for that case.
        previous = "none" if restored_previous == "none" else BASE + "/" + restored_previous
        require(info["PREVIOUS"] == previous and info["RECEIPT"] == release.sha,
                "Restored links or prior receipt differ")
    if action == "activate":
        require(info["PARTS"] == "1" * count, "Missing parts")
        body, markers = release.activate()
        pins(release, release.expected)
        dispatch(release, journal, action, body, markers)
        pins(release, release.revision)
        cpu()
        return
    missing = [i for i in range(start, last) if info["PARTS"][i] == "0"]
    for n, i in enumerate(missing):
        if n and n % 4 == 0:
            cpu()
        pins(release, release.expected)
        dispatch(release, journal, "part-" + str(i), *release.part(i))
    print("Verified range", start, last, "new parts", len(missing), flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    cli.add_argument("action", choices=("status", "stage", "activate", "clean"))
    cli.add_argument("revision")
    cli.add_argument("expected", help="Siming version immediately before promotion")
    cli.add_argument("archive", type=Path)
    cli.add_argument("journal", type=Path)
    cli.add_argument("--from-https", action="store_true",
                     help="Check or promote a private HTTPS stage, up to 16 MiB including small updates")
    cli.add_argument("--start", type=int)
    cli.add_argument("--stop", type=int)
    cli.add_argument("--after-rollback", metavar="PREVIOUS",
                     help="Only after verified rollback, pass the restored previous Git ID or none")
    args = cli.parse_args()
    try:
        validate_options(args.action, args.from_https, args.start, args.stop, args.after_rollback)
    except ValueError as error:
        cli.error(str(error))
    os.umask(0o077)
    require(socket.gethostname().split(".")[0].lower() != VM and not ROOT.is_relative_to("/srv/world"),
            "Use a workstation")
    require(not args.journal.is_symlink() and not args.journal.resolve().is_relative_to(ROOT),
            "Journal must stay outside the checkout")
    release = Release(args.archive, args.revision, args.expected, from_https=args.from_https)
    sub = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    require(group.lower() == "vm-world-leikunx_group" and
            local("az", "account", "show", "--query", "id", "-o", "tsv") == sub,
            "Check selected Azure account")
    vm = local("az", "vm", "show", "-d", "--subscription", sub, "-g", group, "-n", VM,
               "--query", "publicIps", "-o", "tsv")
    require(vm == socket.gethostbyname("world-xmu.leikunx.com"), "Unexpected World VM")
    print(release.revision, release.sha, len(release.parts), "parts", flush=True)
    deliver(release, args.journal, args.action, args.start, args.stop,
            restored_previous=args.after_rollback)


if __name__ == "__main__":
    main()
