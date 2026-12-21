"""Workstation transport for a verified, public World XMU release."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

VM = "vm-world-leikunx"
RECEIVER = Path(__file__).with_name("receive-release.py")
PREFIX = """#!/bin/bash
set -euo pipefail
umask 077
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
work=$(mktemp -d /srv/world/releases/world-xmu/.transfer-XXXXXXXX)
trap 'python3 -I -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
cd "$work"
"""


def packet(archive, digest, revision, expected):
    if not re.fullmatch(r"[0-9a-f]{64}", digest) or any(
        not re.fullmatch("[0-9a-f]{40}", value) for value in (revision, expected)
    ):
        raise ValueError("Invalid digest or revision")
    if revision == expected or archive.is_symlink() or not archive.is_file():
        raise ValueError("Invalid release")
    sources = [("receive-release.py", RECEIVER), ("release.tar.gz", archive)]
    yield PREFIX
    for name, source in sources:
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


def azure(script):
    subscription = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    if group.lower() != "vm-world-leikunx_group":
        raise ValueError("Unexpected Azure resource group")
    target = ["--subscription", subscription, "-g", group, "-n", VM]
    reply = subprocess.check_output([
        "az", "vm", "run-command", "invoke", *target,
        "--command-id", "RunShellScript", "--scripts", "@" + str(script),
        "--query", "value[].message", "--output", "json",
    ])
    return "\n".join(json.loads(reply))


def deliver(archive, digest, revision, expected):
    host = os.environ.get("WORLD_XMU_SSH_HOST")
    if not host and archive.stat().st_size > 2 * 1024 * 1024:
        sys.exit("Use SSH for large packages or send a smaller delta via Azure Run Command.")
    with tempfile.TemporaryDirectory(prefix="world-transfer-") as directory:
        script = Path(directory) / "release.sh"
        with script.open("w", encoding="ascii", newline="\n") as out:
            out.writelines(packet(archive, digest, revision, expected))
        if host:
            if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.@-]+", host):
                raise ValueError("Invalid SSH destination")
            with script.open("rb") as source:
                result = subprocess.check_output(
                    ["ssh", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", host,
                     "sudo -n /bin/bash -s"], stdin=source, text=True
                )
        else:
            result = azure(script)
        print(result)
        if "RELEASE_OK " + revision not in result.splitlines():
            sys.exit("Activation not confirmed. Check the live version before retrying.")


if __name__ == "__main__":
    deliver(Path(sys.argv[1]), *sys.argv[2:])
