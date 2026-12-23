#!/usr/bin/env python3
"""Workstation-only, serial delivery to the World VM through authenticated Azure Run Command."""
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
COMMON = runpy.run_path(str(SCRIPTS / "send-release.py"))
PART = COMMON["AZURE_PART"]
VM = COMMON["VM"]
SERVICE = "world-xmu-zhangzhou"
SERVICES = (SERVICE, "world-suzhou", "world-changsha", "world-xmu-malaysia", "world-xmu-xiangan")
HEX = re.compile("[0-9a-f]{40}")
END = "\nZZ_RECEIPT\n"


def envelope(service):
    require(service in SERVICES, "Unsupported delivery target")
    return f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = {VM}
test "$(id -u)" = 0
exec systemd-run --quiet --wait --pipe --collect -p CPUQuota=10% -p Nice=19 -p IOSchedulingClass=idle -- /bin/bash -s <<'ZZ_RECEIPT'
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
base=/srv/world/releases/{service}
current=/srv/world/services/{service}
test "$(realpath /srv/world/releases)" = /srv/world/releases
test "$(stat -c %u:%a /srv/world/releases)" = 0:755
"""


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def local(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True, timeout=70).strip()


def health(service):
    reply = local("curl", "-qfsS", "--retry", "2", "--max-time", "15",
                  "https://" + service + ".leikunx.com/api/health")
    value = json.loads(reply)
    require(value.get("status") == "ok" and value.get("service") == service, "Unhealthy " + service)


def live(service):
    health(service)
    reply = local("curl", "-qfsS", "--retry", "2", "--max-time", "15",
                  "https://" + service + ".leikunx.com/api/version")
    return json.loads(reply)["commitId"]


def cpu():
    sub = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    vm = f"/subscriptions/{sub}/resourceGroups/{group}/providers/Microsoft.Compute/virtualMachines/{VM}"
    points = json.loads(local(
        "az", "monitor", "metrics", "list", "--resource", vm, "--metric", "Percentage CPU",
        "--interval", "PT1M", "--aggregation", "Average", "Maximum", "--offset", "12m",
        "--query", "value[0].timeseries[0].data", "--only-show-errors", "-o", "json"))
    latest = next((p for p in reversed(points) if p.get("maximum") is not None), None)
    require(latest and latest.get("average") is not None, "Missing VM CPU metrics")
    stamp = datetime.fromisoformat(latest["timeStamp"].replace("Z", "+00:00"))
    age = (datetime.now(timezone.utc) - stamp).total_seconds()
    print("Azure CPU", latest, flush=True)
    require(-60 < age < 600 and 0 <= latest["average"] <= latest["maximum"] < 70,
            "Busy VM or stale VM CPU metrics")


def check_pins(revision, expected, siming, service=SERVICE, *, checkout=ROOT):
    git = ["git"] if checkout == ROOT else ["git", "-C", str(checkout)]
    require(local(*git, "rev-parse", "HEAD") == revision and
            not local(*git, "status", "--porcelain", "--untracked-files=all"), "Dirty or wrong checkout")
    remote = local("git", "ls-remote", "https://github.com/leikunx/world.git", "refs/heads/main")
    require(remote.split() == [revision, "refs/heads/main"], "GitHub main changed")
    require(live("world-xmu") == siming, "Siming release changed")
    if expected != "none":
        require(live(service) == expected, service + " release changed")


def encode(name, data):
    text = base64.b64encode(data).decode("ascii")
    lines = "\n".join(text[k:k + 65536] for k in range(0, len(text), 65536))
    return f"""base64 -d > {name} <<'ZZ_DATA'
{lines}
ZZ_DATA
echo "{digest(data)}  {name}" | sha256sum -c --quiet -
"""


class Delivery:
    def __init__(self, archive, revision, expected, siming, service=SERVICE):
        self.service = service
        prefix = envelope(service)
        label = "Zhangzhou" if service == SERVICE else service
        require(HEX.fullmatch(revision) and HEX.fullmatch(siming) and
                (expected == "none" or HEX.fullmatch(expected)) and revision != expected,
                "Pass full Git IDs, or none on the first install")
        require(archive.name == f"{service}-{revision}.tar.gz" and archive.is_file()
                and not archive.is_symlink() and 0 < archive.stat().st_size <= PART * 1024,
                f"Expected a regular {label} archive, at most 128 MiB")
        data = archive.read_bytes()
        self.sha = digest(data)
        check = archive.with_name(archive.name + ".sha256")
        require(not check.is_symlink() and check.read_text() == f"{self.sha}  {archive.name}\n",
                "Archive checksum mismatch")
        self.parts = [data[i:i + PART] for i in range(0, len(data), PART)]
        self.revision, self.expected, self.siming = revision, expected, siming
        self.start = prefix + f'stage="$base/.transfer-{self.sha}"\n'
        self.guard = f'test "$(readlink /srv/world/services/world-xmu)" = /srv/world/releases/world-xmu/{siming}\n'
        self.guard += ('test ! -e "$current" && test ! -L "$current" || exit 1\n' if expected == "none"
                       else f'test "$(readlink "$current")" = "$base/{expected}"\n')
        self.guard += f"""systemctl is-active --quiet nginx
systemctl is-active --quiet world-xmu
{COMMON["CPU_GUARD"]}
"""
        self.lock = """test -d "$base" && test ! -L "$base" || exit 1
test "$(stat -c %u:%a "$base")" = 0:755
test -d "$stage" && test ! -L "$stage" || exit 1
test "$(stat -c %u:%a "$stage")" = 0:700
exec 8<"$stage"
flock -n 8
cd "$stage"
"""

    def status(self):
        script = self.start + f"""printf 'CURRENT %s\\n' "$(readlink "$current" || echo none)"
if [[ -f "$base/.deploy/{self.revision}/archive.sha256" ]]; then
  printf 'RECEIPT %s\\n' "$(cat "$base/.deploy/{self.revision}/archive.sha256")"
fi
if [[ ! -e "$stage" ]]; then echo STAGE_ABSENT; exit 0; fi
{self.lock}
"""
        for n, part in enumerate(self.parts):
            script += f'if [[ ! -f {n:04} || -L {n:04} ]] || ! echo "{digest(part)}  {n:04}" | sha256sum -c --quiet -; then echo "MISSING {n}"; fi\n'
        return script + 'echo STATUS_OK' + END

    def batch(self, first, count):
        require(0 <= first and 1 <= count <= 8 and first + count <= len(self.parts), "Bad transfer range")
        group = self.parts[first:first + count]
        require(sum(map(len, group)) <= COMMON["AZURE_LIMIT"], "Oversize private batch")
        script = self.start + self.guard + """
if [[ ! -e "$base" ]]; then mkdir -m 755 -- "$base"; fi
test "$(realpath "$base")" = "$base"
test "$(stat -c %u:%a "$base")" = 0:755
if [[ ! -e "$stage" ]]; then mkdir -m 700 -- "$stage"; fi
""" + self.lock
        for offset, part in enumerate(group):
            if offset:
                script += COMMON["CPU_GUARD"]
            name = f"{first+offset:04}"
            script += f"""if [[ ! -e {name} && ! -L {name} ]]; then
  temp=$(mktemp .part-XXXXXXXX)
  trap 'rm -f -- "$temp"' EXIT
{encode('"$temp"', part)}
  mv -T -- "$temp" {name}
  trap - EXIT
fi
test -f {name} && test ! -L {name} || exit 1
echo '{digest(part)}  {name}' | sha256sum -c --quiet -
echo 'PART_OK {first+offset} {digest(part)}'
"""
        last = first + len(group)
        marker = f"BATCH_OK {first} {last} {digest(b''.join(group))}"
        files = " ".join(f"{i:04}" for i in range(first, last))
        script += f'cat -- {files} | sha256sum | grep -q "^{digest(b"".join(group))}  -$"\n'
        return script + f"echo '{marker}'" + END, marker

    def activate(self):
        script = self.start + self.guard + self.lock + """
work=$(mktemp -d "$base/.activate-XXXXXXXX")
trap 'python3 -I -B -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
"""
        for n, part in enumerate(self.parts):
            script += f'test -f {n:04} && test ! -L {n:04} || exit 1\necho "{digest(part)}  {n:04}" | sha256sum -c --quiet -\n'
        files = " ".join(f"{i:04}" for i in range(len(self.parts)))
        script += f"""cat -- {files} > "$work/release.tar.gz"
cd "$work"
echo '{self.sha}  release.tar.gz' | sha256sum -c --quiet -
"""
        receiver = "receive-zhangzhou.py"
        extra = ""
        files_to_send = ["receive-release.py", receiver]
        if self.service != SERVICE:
            receiver = "receive-city.py"
            files_to_send.append(receiver)
            extra = " " + self.service
        for name in files_to_send:
            script += encode(name, (SCRIPTS / name).read_bytes())
        script += COMMON["CPU_GUARD"] + f"""
python3 -I -B "$work/{receiver}" "$work/release.tar.gz" {self.sha} {self.revision} {self.expected}{extra}
test "$(readlink "$current")" = "$base/{self.revision}"
test "$(cat "$base/.deploy/{self.revision}/archive.sha256")" = "{self.sha}"
cd "$stage"
rm -- {files}
cd "$base"
rmdir -- "$stage"
echo 'RECEIPT_OK {self.sha}'
"""
        return script + END


def dispatch(delivery, journal, operation, body, markers):
    def record(state):
        # Durably identify each request before and after the Azure call. The
        # log contains public identifiers and checksums, never script bodies.
        entry = {"at": datetime.now(timezone.utc).isoformat(), "target": VM,
                 "service": delivery.service, "revision": delivery.revision, "expected": delivery.expected,
                 "operation": operation, "digest": delivery.sha, "state": state}
        flags = os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK
        fd = os.open(journal, flags, 0o600)
        try:
            info = os.fstat(fd)
            require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid() and
                    stat.S_IMODE(info.st_mode) == 0o600 and info.st_nlink == 1,
                    "Use a private regular operation log owned by this user")
            line = (json.dumps(entry) + "\n").encode("utf-8")
            require(os.write(fd, line) == len(line), "Incomplete operation log")
            os.fsync(fd)
        finally:
            os.close(fd)

    with tempfile.TemporaryDirectory(prefix="zz-release-") as work:
        file = Path(work) / "delivery.sh"
        file.write_text(body, encoding="ascii")
        print("Dispatching", operation, flush=True)
        record("in_flight")
        try:
            reply = COMMON["azure"](file)
            print(reply, flush=True)
            lines = reply.splitlines()
            if operation == "status":
                # Run Command returns a bounded tail. A missing header can mean
                # that earlier MISSING rows were dropped from a long response.
                require(any(line.startswith("CURRENT ") for line in lines) and
                        ("STAGE_ABSENT" in lines or "STATUS_OK" in lines),
                        "Incomplete private stage status. Check the link and stage before continuing")
            else:
                require(markers and all(m in lines for m in markers),
                        "Unconfirmed operation. Inspect status and receipt before retrying")
        except BaseException:
            record("uncertain")
            raise
        record("confirmed")
        return reply


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("status", "stage", "activate"))
    parser.add_argument("--service", choices=SERVICES, default=SERVICE)
    parser.add_argument("revision")
    parser.add_argument("expected", help="Live service commit ID, or none on first install")
    parser.add_argument("siming", help="Pinned live world-xmu commit ID, for the cohost health check")
    parser.add_argument("archive", type=Path)
    parser.add_argument("journal", type=Path, help="Private operation log outside Git")
    # The World VM acknowledges one 128 KiB part per request. Larger
    # scripts can return a successful Azure status with no guest output.
    parser.add_argument("--batch-parts", type=int, choices=range(1, 9), default=1,
                        help="Parts per request. Use the default of one on the World VM.")
    parser.add_argument("--start", type=int, default=0, help="First part after verified interruption")
    parser.add_argument("--stop", type=int, help="Stop before this part, default is the end")
    args = parser.parse_args()
    require(socket.gethostname().split(".")[0].lower() != VM and
            not ROOT.is_relative_to("/srv/world"), "Delivery runs on a workstation only")
    require(not args.journal.is_symlink() and not args.journal.resolve().is_relative_to(ROOT),
            "Keep logs outside this checkout")
    os.umask(0o077)
    d = Delivery(args.archive, args.revision, args.expected, args.siming, args.service)
    count = len(d.parts)
    print(f"{d.service} {d.revision} SHA256 {d.sha} parts {count}", flush=True)
    require(os.environ.get("AZURE_RESOURCE_GROUP", "").lower() == "vm-world-leikunx_group" and
            local("az", "account", "show", "--query", "id", "-o", "tsv", "--only-show-errors") ==
            os.environ.get("AZURE_SUBSCRIPTION_ID"), "Confirm the intended Azure subscription and VM")
    if args.action == "status":
        dispatch(d, args.journal, "status", d.status(), [])
        return
    check_pins(d.revision, d.expected, d.siming, d.service)
    cpu()
    if args.action == "stage":
        end = count if args.stop is None else args.stop
        require(0 <= args.start < end <= count, "Invalid transfer bounds")
        for i in range(args.start, end, args.batch_parts):
            if i != args.start:
                health("world-xmu")
                if args.expected != "none":
                    health(d.service)
                if (i - args.start) % (args.batch_parts * 4) == 0:
                    cpu()
            n = min(args.batch_parts, end - i)
            body, marker = d.batch(i, n)
            dispatch(d, args.journal, f"stage-{i}-{i+n}", body, [marker])
        print("Confirmed through part", end - 1, "of", count, flush=True)
    else:
        require(args.start == 0 and args.stop is None, "Activation requires the full staged package")
        body = d.activate()
        check_pins(d.revision, d.expected, d.siming, d.service)
        dispatch(d, args.journal, "activate", body, [
            "RELEASE_OK " + d.revision, "RECEIPT_OK " + d.sha])
        require(live(d.service) == d.revision, "Public version mismatch")
        require(live("world-xmu") == d.siming, "Check cohost version")
        print("Verified public release", d.revision, flush=True)


if __name__ == "__main__":
    main()
