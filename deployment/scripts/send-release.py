"""Workstation transport for a verified, public World XMU release."""
import base64
from contextlib import contextmanager
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile

VM = "vm-world-leikunx"
RECEIVER = Path(__file__).with_name("receive-release.py")
AZURE_PART = 128 * 1024
AZURE_LIMIT = 2 * 1024 * 1024
# Azure Monitor samples arrive a few minutes late. Check current guest CPU
# immediately before each write as well, including the promotion command.
CPU_GUARD = """cpu_sample() {
    read -r label user nice system idle wait irq softirq steal rest < /proc/stat
    test "$label" = cpu
    busy=$((user + nice + system + irq + softirq + steal))
    total=$((busy + idle + wait))
}
cpu_sample
before_busy=$busy
before_total=$total
sleep 1
cpu_sample
test "$total" -gt "$before_total"
test "$busy" -ge "$before_busy"
usage=$((10000 * (busy - before_busy) / (total - before_total)))
printf 'VM_CPU %d.%02d%%\\n' "$((usage / 100))" "$((usage % 100))"
if (( usage >= 7000 )); then
    echo "High VM CPU. Pause deployment and check the live service." >&2
    exit 1
fi
"""
PREFIX = """#!/bin/bash
set -euo pipefail
umask 077
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
work=$(mktemp -d /srv/world/releases/world-xmu/.transfer-XXXXXXXX)
trap 'python3 -I -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
cd "$work"
"""


def validate(archive, digest, revision, expected):
    if not re.fullmatch(r"[0-9a-f]{64}", digest) or any(
        not re.fullmatch("[0-9a-f]{40}", value) for value in (revision, expected)
    ):
        raise ValueError("Invalid digest or revision")
    if revision == expected or archive.is_symlink() or not archive.is_file():
        raise ValueError("Invalid release")


def packet(archive, digest, revision, expected, parts=0):
    validate(archive, digest, revision, expected)
    sources = [("receive-release.py", RECEIVER), ("release.tar.gz", archive)]
    yield PREFIX
    for name, source in sources:
        if parts and source == archive:
            files = " ".join(f'"$stage/{i:04d}"' for i in range(parts))
            yield f"cat -- {files} > {name}\n"
            yield f"echo '{digest}  {name}' | sha256sum -c -\n"
            yield f'rm -- {files}\nrmdir -- "$stage"\n'
            continue
        yield f"base64 -d > {name} <<'WORLD_ASSET'\n"
        checksum = hashlib.sha256()
        with source.open("rb") as stream:
            for chunk in iter(lambda: stream.read(3 * 16384), b""):
                checksum.update(chunk)
                yield base64.b64encode(chunk).decode("ascii") + "\n"
        yield "WORLD_ASSET\n"
        if source == archive and checksum.hexdigest() != digest:
            raise ValueError("Package changed")
        yield f"echo '{checksum.hexdigest()}  {name}' | sha256sum -c -\n"
    yield f'python3 -I -B receive-release.py "$work/release.tar.gz" {digest} {revision} {expected}\n'


def azure_packets(archive, digest, revision, expected):
    """Stage small, independently verified parts. Only the last command can activate."""
    validate(archive, digest, revision, expected)
    if not 0 < archive.stat().st_size <= AZURE_LIMIT:
        raise ValueError("Azure Run Command needs a nonempty delta of at most 2 MiB")
    data = archive.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Package changed")
    # A transient service limits only the transfer and receiver, never the live
    # game. Fail closed if the host cannot provide the CPU and I/O controls.
    start = f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = {VM}
test "$(id -u)" = 0
exec systemd-run --quiet --wait --pipe --collect -p CPUQuota=10% -p Nice=19 -p IOSchedulingClass=idle -- /bin/bash -s <<'WORLD_RECEIPT'
set -euo pipefail
umask 077
base=/srv/world/releases/world-xmu
test "$(readlink /srv/world/services/world-xmu)" = "$base/{expected}"
{CPU_GUARD}
stage="$base/.transfer-{digest}"
test ! -e "$base/.staged-{digest}" && test ! -L "$base/.staged-{digest}" || exit 1
if [[ ! -e $stage ]]; then mkdir -m 700 -- "$stage"; fi
test "$(realpath -- "$stage")" = "$stage"
test "$(stat -c '%u:%a' -- "$stage")" = 0:700
test -d "$stage"
exec 8<"$stage"
flock -n 8
"""
    end = "WORLD_RECEIPT\n"
    count = (len(data) + AZURE_PART - 1) // AZURE_PART
    for index in range(count):
        part = data[index * AZURE_PART:(index + 1) * AZURE_PART]
        checksum = hashlib.sha256(part).hexdigest()
        marker = f"PART_OK {index + 1}/{count} {checksum}"
        # Keep each base64 line short and on a four-character boundary.
        encoded = base64.b64encode(part).decode("ascii")
        lines = "\n".join(encoded[i:i + 65536] for i in range(0, len(encoded), 65536))
        body = f"""cd "$stage"
file={index:04d}
if [[ ! -e $file && ! -L $file ]]; then
    tmp=$(mktemp .part-XXXXXXXX)
    trap 'rm -f -- "$tmp"' EXIT
    base64 -d > "$tmp" <<'WORLD_PART'
{lines}
WORLD_PART
    echo "{checksum}  $tmp" | sha256sum -c --quiet -
    mv -T -- "$tmp" "$file"
fi
test -f "$file" && test ! -L "$file" || exit 1
echo "{checksum}  $file" | sha256sum -c --quiet -
echo '{marker}'
"""
        yield marker, start + body + end
    yield None, start + "".join(packet(archive, digest, revision, expected, count)) + end


def check_before_activation(revision, expected):
    # Run Command transfers can span several minutes. Recheck both pins.
    main = subprocess.check_output([
        "git", "ls-remote", "https://github.com/leikunx/world.git", "refs/heads/main",
    ], text=True).split()
    live = json.loads(subprocess.check_output([
        "curl", "-qfsS", "--max-time", "30", "https://world-xmu.leikunx.com/api/version",
    ]))
    if main != [revision, "refs/heads/main"] or live.get("commitId") != expected:
        raise ValueError("GitHub main or production changed during transfer")


@contextmanager
def command_slot():
    # Azure's action Run Command permits one operation per VM. Share the lock
    # across this user's worktrees. Do not queue a release with stale pins.
    path = Path(tempfile.gettempdir()) / f"world-{os.getuid()}-{VM}.lock"
    flags = os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(path, flags, 0o600), "r+b") as lock:
        info = os.fstat(lock.fileno())
        if not (stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid() and
                info.st_nlink == 1 and stat.S_IMODE(info.st_mode) == 0o600):
            raise ValueError("Unsafe Azure CLI lock")
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise RuntimeError("World VM command busy. Recheck status and pins before retrying.") from error
        yield


def azure(script):
    subscription = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    if group.lower() != "vm-world-leikunx_group":
        raise ValueError("Unexpected Azure resource group")
    target = ["--subscription", subscription, "-g", group, "-n", VM]
    with command_slot():
        reply = subprocess.check_output([
            "az", "vm", "run-command", "invoke", *target,
            "--command-id", "RunShellScript", "--scripts", "@" + str(script),
            "--query", "value[].message", "--output", "json",
        ])
    return "\n".join(json.loads(reply))


def deliver(archive, digest, revision, expected):
    host = os.environ.get("WORLD_XMU_SSH_HOST")
    with tempfile.TemporaryDirectory(prefix="world-transfer-") as directory:
        script = Path(directory) / "release.sh"
        if host:
            if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.@-]+", host):
                raise ValueError("Invalid SSH destination")
            with script.open("w", encoding="ascii", newline="\n") as out:
                out.writelines(packet(archive, digest, revision, expected))
            with script.open("rb") as source:
                result = subprocess.check_output(
                    ["ssh", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", host,
                     "sudo -n /bin/bash -s"], stdin=source, text=True
                )
        else:
            # Pin the receiver and all bytes locally before the first remote call.
            packets = list(azure_packets(archive, digest, revision, expected))
            for marker, body in packets:
                script.write_text(body, encoding="ascii")
                if marker is None:
                    check_before_activation(revision, expected)
                    print("Verified main and live version. Requesting activation.", flush=True)
                result = azure(script)
                if marker is not None:
                    if marker not in result.splitlines():
                        sys.exit("Part not confirmed. Check staging before retrying.\n" + result)
                    print(result, flush=True)
        print(result)
        if "RELEASE_OK " + revision not in result.splitlines():
            sys.exit("Activation not confirmed. Check the live version before retrying.")


if __name__ == "__main__":
    deliver(Path(sys.argv[1]), *sys.argv[2:])
