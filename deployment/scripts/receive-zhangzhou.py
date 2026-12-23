#!/usr/bin/env python3
"""Install a verified, workstation-built Zhangzhou release without touching other sites."""
import base64
import fcntl
import importlib.util
import json
import os
import re
import subprocess
import sys
import tarfile
import tempfile
import zlib
from datetime import datetime, timezone
from pathlib import Path

# Both files are sent together in the private, root-owned transfer directory.
# Loading the exact sibling keeps the CLI usable with python3 -I -B.
spec = importlib.util.spec_from_file_location("release", Path(__file__).with_name("receive-release.py"))
core = importlib.util.module_from_spec(spec)
spec.loader.exec_module(core)
require, CLIENT = core.require, core.CLIENT
ROOT, LOCK = core.ROOT, core.LOCK
SERVICE = "world-xmu-zhangzhou"
HOST = SERVICE + ".leikunx.com"
ORIGIN = "https://" + HOST + "/"
SCRIPT = "activate-zhangzhou.sh"
REQUIRED = {
    "release/package.json", "release/version.json", "release/source-code/backend-service/index.ts",
    "deploy/" + SCRIPT, "deploy/reload-zhangzhou.sh", "deploy/" + HOST, "deploy/" + SERVICE + ".service",
    *(CLIENT + name for name in ("index.html", "favicon.svg", "robots.txt", "sitemap.xml")),
}
ASSET = re.compile(
    CLIENT + r"assets/[\w-]+-([\w-]{8})\.(?:(?:js|css|glb|bin)(?:\.gz|\.br)?|webp)", re.ASCII
)


def allowed(name):
    return name in (core.MANIFEST, core.REUSE) or name in REQUIRED or ASSET.fullmatch(name) is not None


def validate(stage, digests, revision, epoch):
    names = digests.keys()
    require(REQUIRED <= names, "Incomplete Zhangzhou release")
    version = json.loads((stage / "release/version.json").read_bytes())
    require(version == {
        "version": revision[:12],
        "commitId": revision,
        "githubLink": "https://github.com/leikunx/world/commit/" + revision,
        "buildTime": datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "timestampSource": "git-commit",
    }, "Unexpected version metadata")
    require(json.loads((stage / "release/package.json").read_bytes())["name"] == SERVICE,
            "Wrong service")
    client = stage / CLIENT
    html = (client / "index.html").read_text(encoding="utf-8")
    require(f'<link rel="canonical" href="{ORIGIN}"' in html
            and re.search(r'<script\s[^>]*src="/assets/[^"]+\.js"', html)
            and ORIGIN in (client / "sitemap.xml").read_text(encoding="utf-8")
            and ORIGIN + "sitemap.xml" in (client / "robots.txt").read_text(encoding="utf-8"),
            "Wrong production origin or entry")
    for ref in re.findall(r"""(?:src|href)=["']/([^"'?#]+)["']""", html):
        require(CLIENT + ref in names, "Missing asset: " + ref)
    for name in names:
        if not name.startswith(CLIENT + "assets/"):
            continue
        base = re.sub(r"\.(br|gz)$", "", name)
        if not base.endswith(".webp"):
            require({base, base + ".br", base + ".gz"} <= names, "Missing encoding: " + base)
        if name.endswith((".glb", ".bin", ".webp")):
            digest = base64.urlsafe_b64encode(bytes.fromhex(digests[name])).decode("ascii")
            require(digest.startswith(ASSET.fullmatch(name)[1]) and (stage / name).stat().st_size <= 96_000,
                    "Incorrect resource part: " + name)
    for stem in ("architecture", "land", "cover", "finishes"):
        require(any(name.startswith(CLIENT + "assets/" + stem + "-")
                    and name.endswith((".glb", ".bin")) for name in names),
                "Missing resource: " + stem)


def unpack(archive, stage, revision, old=None):
    return core.unpack(archive, stage, revision, old, accepts=allowed, check=validate)


def receive(path, checksum, revision, expected, *, service=SERVICE, extract=unpack):
    # Pin the directory and activation file together, independently of tar contents.
    scripts = {SERVICE: SCRIPT, "world-suzhou": "activate-world-suzhou.sh",
               "world-changsha": "activate-world-changsha.sh",
               "world-xmu-malaysia": "activate-world-xmu-malaysia.sh",
               "world-xmu-xiangan": "activate-world-xmu-xiangan.sh"}
    require(service in scripts, "Unsupported destination")
    require(path.is_absolute(), "Expected an absolute archive path")
    require(re.fullmatch("[a-f0-9]{64}", checksum), "Expected a SHA-256")
    require(re.fullmatch("[a-f0-9]{40}", revision) and
            (expected == "none" or re.fullmatch("[a-f0-9]{40}", expected)), "Expected full commit IDs")
    require(revision != expected, "Target is already current")
    releases = ROOT / "releases" / service
    current = ROOT / "services" / service
    controls = releases / ".deploy"
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    with os.fdopen(fd, "r+b"):
        core.trusted(LOCK)
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        core.trusted(current.parent, directory=True)
        core.trusted(releases.parent, directory=True)
        old = None
        if expected == "none":
            require(not os.path.lexists(current), "A release already exists")
            releases.mkdir(mode=0o755, exist_ok=True)
        else:
            old = releases / expected
            require(current.is_symlink() and os.readlink(current) == str(old), "Unexpected live release")
            core.trusted(old, directory=True)
            core.trusted(old / "version.json")
            require(json.loads((old / "version.json").read_bytes())["commitId"] == expected,
                    "Unexpected current version")
        core.trusted(releases, directory=True)
        require(releases.stat().st_mode & 0o001, "Release directory must allow traversal")
        with tempfile.TemporaryDirectory(dir=releases, prefix=".receive-") as work:
            stage = Path(work)
            with tempfile.TemporaryFile(dir=stage) as archive:
                core.snapshot(path, checksum, archive)
                digests = extract(archive, stage, revision, old)
            controls.mkdir(mode=0o700, exist_ok=True)
            core.trusted(controls, directory=True)
            script = core.publish(stage, releases, controls, revision, checksum, digests, script=scripts[service])
        subprocess.run(
            ["/bin/bash", str(script), revision, expected, str(fd)], pass_fds=(fd,), check=True,
            cwd="/", env={"LC_ALL": "C", "PATH": "/usr/sbin:/usr/bin:/sbin:/bin"},
        )


if __name__ == "__main__":
    if len(sys.argv) != 5 or os.geteuid() != 0:
        sys.exit("Run as root: receive-zhangzhou.py /path/archive.tar.gz sha256 commit expected-current|none")
    os.umask(0o022)
    try:
        receive(Path(sys.argv[1]), *sys.argv[2:])
    except (OSError, ValueError, KeyError, TypeError, EOFError, zlib.error, tarfile.TarError,
            subprocess.CalledProcessError) as error:
        sys.exit(f"Zhangzhou release rejected: {error}")
