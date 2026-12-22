#!/usr/bin/env python3
"""Receive one reviewed, locally built world-xmu artifact on the production host."""

import fcntl
import gzip
import hashlib
import json
import os
import re
import stat
import subprocess
import sys
import tarfile
import tempfile
import zlib
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/srv/world")
LOCK = Path("/run/lock/world-xmu-deploy")
HOST = "world-xmu.leikunx.com"
VERIFY = "a535fc15ff8fc233661c047ea66cac62.txt"
CONFIG = {
    HOST: Path("/etc/nginx/sites-available") / HOST,
    "world-xmu.service": Path("/etc/systemd/system/world-xmu.service"),
    "reload-certificate.sh": Path("/etc/letsencrypt/renewal-hooks/deploy/world-xmu"),
}
SCRIPT = "activate-release.sh"
MANIFEST = "SHA256SUMS"
REUSE = "REUSE"
CLIENT = "release/dist/client/"
OSM = "assets/osm-siming.json"
LOCAL_MAP = "assets/siming-20261221.json"
REQUIRED = {
    "release/package.json", "release/version.json",
    *("deploy/" + key for key in [*CONFIG, SCRIPT]),
    *("release/source-code/backend-service/" + name + ".ts"
      for name in ("app", "index", "landmarks", "save", "store", "version", "issue-types", "issue-images", "issues")),
    *(CLIENT + key for key in ("index.html", "404.html", "campus.html", "issues.html", "robots.txt",
                               "sitemap.xml", "favicon.svg", OSM + ".gz", LOCAL_MAP)),
}
MODEL_NAMES = {"campus-site", "campus-overview", "siming-gate", "siming-detail",
               "hero", "egret", "campus-white", "watersports", "transit", "luxun", "chen-jiageng",
               "library-letters", "jiannan-letters", "haiyun-gables",
               "jiannan-eaves", "qunxian-carvings", "songen-bays", "furong-arcade"}
MODEL = re.compile(r"assets/([\w-]+)-([a-f0-9]{16})\.bin", re.ASCII)
IMAGE = re.compile(r"assets/(?:materials/)?([\w-]+)-([a-f0-9]{16})\.part", re.ASCII)
STATIC = re.compile(
    r"(?:(?:index|campus|issues|404)\.html|favicon\.svg)\.(?:gz|br)|"
    r"apple-touch-icon\.png|favicon(?:-192\.png|\.svg|\.ico)|"
    r"assets/(?:arts-inscription-OFL\.txt|projections\.json|"
    r"(?:materials/)?[\w-]+\.(?:ttf|webp)|"
    r"[\w-]+-[\w-]{8}\.(?:css|js)(?:\.gz|\.br)?)", re.ASCII
)
MIB = 1024 * 1024
BLOCK = 512
ZERO = bytes(BLOCK)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def allowed(name):
    if name in (MANIFEST, REUSE) or name in REQUIRED:
        return True
    if not name.startswith(CLIENT):
        return False
    relative = name[len(CLIENT):]
    model = MODEL.fullmatch(relative)
    if model:
        return model[1] in MODEL_NAMES
    return (relative == VERIFY or STATIC.fullmatch(relative) is not None
            or IMAGE.fullmatch(relative) is not None)


def size_limit(name):
    if not name.startswith(CLIENT):
        return MIB
    return 98_000 if name.endswith((".bin", ".part")) else 99_999


def copy_hash(source, size, target=None):
    digest = hashlib.sha256()
    while size:
        chunk = source.read(min(size, MIB))
        require(chunk, "Truncated file")
        digest.update(chunk)
        if target is not None:
            target.write(chunk)
        size -= len(chunk)
    return digest.hexdigest()


def snapshot(path, checksum, destination):
    # Do not reopen an upload that the unprivileged transfer user can change.
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as source:
        info = os.fstat(fd)
        require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= 512 * MIB, "Invalid upload")
        actual = copy_hash(source, info.st_size, destination)
        require(not source.read(1) and actual == checksum, "Archive SHA-256 mismatch")
    destination.seek(0)


def invalid_number(value):
    # Python's JSON decoder accepts NaN and infinities by default.
    raise ValueError("Invalid map number: " + value)


def validate(stage, digests, revision, epoch):
    names = digests.keys()
    require(REQUIRED <= names, "Incomplete release")
    models = set()
    for name in names:
        base = re.sub(r"\.(br|gz)$", "", name)
        if base.endswith((".js", ".css", ".html", ".svg")):
            require({base, base + ".br", base + ".gz"} <= names, "Missing encoding: " + base)
        if name.endswith((".bin", ".part")):
            model = name.endswith(".bin")
            part = (MODEL if model else IMAGE).fullmatch(name[len(CLIENT):])
            require(part and digests[name].startswith(part[2]), "Incorrect part digest: " + name)
            if model:
                models.add(part[1])
    require(MODEL_NAMES <= models,
            "Missing packed models: " + ", ".join(sorted(MODEL_NAMES - models)))
    # Only this download uses gzip_static always. Bound the expansion even
    # when the archive and its declared checksums are internally consistent.
    with gzip.open(stage / CLIENT / (OSM + ".gz"), "rb") as stream:
        osm = stream.read(MIB + 1)
    require(len(osm) <= MIB, "Map size limit")
    json.loads(osm.decode("utf-8"), parse_constant=invalid_number)
    json.loads((stage / CLIENT / LOCAL_MAP).read_text(encoding="utf-8"),
               parse_constant=invalid_number)
    release = stage / "release"
    version = json.loads((release / "version.json").read_bytes())
    require(version == {
        "version": revision[:12],
        "commitId": revision,
        "githubLink": "https://github.com/leikunx/world/commit/" + revision,
        "buildTime": datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "timestampSource": "git-commit",
    }, "Unexpected version metadata")
    require(json.loads((release / "package.json").read_bytes())["name"] == "world-xmu",
            "Wrong service")
    for page in ("index.html", "campus.html", "issues.html"):
        text = (stage / CLIENT / page).read_text(encoding="utf-8")
        require(re.search(r'<script\s[^>]*src="/assets/[^"]+\.js"', text), "Missing client script")
        for ref in re.findall(r"""(?:src|href)=["']/(assets/[^"'?#]+)""", text):
            asset = ref + ".gz" if ref == OSM else ref
            require(CLIENT + asset in names and ref != OSM + ".gz", "Missing asset: " + ref)
        if page == "issues.html":
            require('<link rel="canonical" href="https://world-issues.leikunx.com/"' in text,
                    "Wrong issues board origin")
        if page == "index.html":
            require(f'<link rel="canonical" href="https://{HOST}/"' in text
                    and not re.search(r'page-state|id="(?:world|hud|save)"|<!--app-', text),
                    "Expected a static production entry")
    if CLIENT + VERIFY in names:
        require((stage / CLIENT / VERIFY).stat().st_size == 40, "Invalid verification file")


def manifest(digests):
    return "".join(f"{digests[name]}  {name}\n" for name in sorted(digests)).encode("ascii")


def restore_assets(stage, old, digests, total, checks, accepts=allowed):
    # The list may select only regular files under the expected release's
    # assets directory. Verify each copy and give it a fresh inode.
    require(old is not None, "Delta needs the current release")
    subset = (stage / REUSE).read_bytes()
    names = subset.decode("ascii").splitlines()
    require(0 < len(names) <= 1024 - len(digests)
            and names == sorted(set(names))
            and subset == ("\n".join(names) + "\n").encode("ascii")
            and manifest({REUSE: digests[REUSE]}) in checks,
            "Invalid REUSE list")
    for directory in (old, old / "dist", old / "dist/client", old / "dist/client/assets"):
        trusted(directory, directory=True)
    for name in names:
        require(name.startswith(CLIENT + "assets/") and accepts(name)
                and name not in digests and len(name) <= 100, "Invalid reused asset: " + name)
        previous = old / name[len("release/"):]
        trusted(previous.parent, directory=True)
        trusted(previous)
        path = stage / name
        path.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(previous, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, "rb") as source, path.open("xb") as output:
            info = os.fstat(fd)
            total += info.st_size
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1
                    and 0 < info.st_size <= size_limit(name) and total <= 768 * MIB,
                    "Unsafe reused asset: " + name)
            digest = copy_hash(source, info.st_size, output)
            require(not source.read(1) and manifest({name: digest}) in checks,
                    "Previous asset mismatch: " + name)
            digests[name] = digest


def unpack(archive, stage, revision, old=None, *, accepts=allowed, check=validate):
    # Only the packager's short-name POSIX regular files are valid. Read each
    # header before its body, so even a PAX or sparse header cannot allocate
    # unbounded metadata. No archive path is passed to extract()/extractall().
    digests = {}
    total = 0
    epoch = None
    with gzip.GzipFile(fileobj=archive, mode="rb") as stream:
        while True:
            header = stream.read(BLOCK)
            if header == ZERO:
                tail = stream.read(10241)
                require(BLOCK <= len(tail) <= 10240 and not len(tail) % BLOCK and not any(tail),
                        "Invalid tar ending")
                break
            require(len(header) == BLOCK and header[257:265] == b"ustar\x0000"
                    and header[156:157] == b"0", "Expected a regular ustar member")
            member = tarfile.TarInfo.frombuf(header, "ascii", "strict")
            name = member.name
            require(accepts(name) and name not in digests and len(digests) < 1024,
                    "Unexpected or duplicate entry: " + name)
            require(header[:100] == name.encode("ascii").ljust(100, b"\0")
                    and not any(header[157:257]) and not any(header[345:500])
                    and member.uid == member.gid == 0 and member.mode == 0o644,
                    "Invalid file metadata")
            if epoch is None:
                epoch = member.mtime
            require(epoch == member.mtime and epoch >= 0, "Inconsistent timestamps")
            total += member.size
            require(0 < member.size <= size_limit(name) and total <= 768 * MIB, "Release size limit")
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as output:
                digests[name] = copy_hash(stream, member.size, output)
            require(stream.read(-member.size % BLOCK) == bytes(-member.size % BLOCK),
                    "Invalid tar padding")
    require(digests.pop(MANIFEST, None), "Missing SHA256SUMS")
    checks = (stage / MANIFEST).read_bytes()
    if REUSE in digests:
        restore_assets(stage, old, digests, total, checks, accepts)
    require(checks == manifest(digests), "Invalid SHA256SUMS")
    if digests.pop(REUSE, None):
        # Installed checksums describe a standalone release, independent of
        # whether a full or incremental archive supplied it.
        (stage / MANIFEST).write_bytes(manifest(digests))
    check(stage, digests, revision, epoch)
    return digests


def trusted(path, directory=False):
    info = path.lstat()
    kind = stat.S_ISDIR if directory else stat.S_ISREG
    require(kind(info.st_mode) and info.st_uid == os.geteuid() and not info.st_mode & 0o022
            and path.resolve() == path, "Unsafe release path: " + str(path))


def hashes(directory, prefix):
    result = {}
    for path in directory.rglob("*"):
        require(not path.is_symlink(), "Link in installed release")
        if path.is_dir():
            continue
        trusted(path)
        with path.open("rb") as source:
            result[prefix + path.relative_to(directory).as_posix()] = copy_hash(
                source, os.fstat(source.fileno()).st_size)
    return result


def preserve_legacy(old, controls, stage):
    # The first migration has no stored routing files. Keep an independently
    # usable rollback alongside it, without changing the live release.
    require(not controls.is_symlink(), "Linked control directory")
    if controls.exists():
        trusted(controls, directory=True)
        return
    saved = stage / "previous"
    saved.mkdir(mode=0o700)
    for name, source in CONFIG.items():
        trusted(source)
        (saved / name).write_bytes(source.read_bytes())
    (saved / SCRIPT).write_bytes((stage / "deploy" / SCRIPT).read_bytes())
    data = hashes(old, "release/")
    data.update(hashes(saved, "deploy/"))
    (saved / MANIFEST).write_bytes(manifest(data))
    saved.rename(controls)


def publish(stage, releases, controls, revision, checksum, digests, *, script=SCRIPT):
    # Retrying a failed activation may reuse an immutable, identical release.
    # Never overwrite a different payload with the same commit ID.
    target = releases / revision
    metadata = controls / revision
    require(not target.is_symlink() and not metadata.is_symlink(), "Linked release destination")
    if target.exists():
        trusted(target, directory=True)
        require(hashes(target, "release/") == {
            name: value for name, value in digests.items() if name.startswith("release/")
        }, "Existing release differs")
    if metadata.exists():
        trusted(metadata, directory=True)
        receipt = hashes(metadata, "deploy/")
        require(receipt.pop("deploy/" + MANIFEST, None) ==
                hashlib.sha256((stage / MANIFEST).read_bytes()).hexdigest()
                and receipt.pop("deploy/archive.sha256", None) ==
                hashlib.sha256((checksum + "\n").encode()).hexdigest()
                and receipt == {k: v for k, v in digests.items() if k.startswith("deploy/")},
                "Existing deployment metadata differs")
    else:
        deploy = stage / "deploy"
        deploy.chmod(0o700)
        (stage / MANIFEST).rename(deploy / MANIFEST)
        (deploy / "archive.sha256").write_text(checksum + "\n", encoding="ascii")
        deploy.rename(metadata)
    if not target.exists():
        (stage / "release").rename(target)
    return metadata / script


def receive(path, checksum, revision, expected):
    require(path.is_absolute(), "Expected an absolute archive path")
    require(re.fullmatch("[a-f0-9]{64}", checksum), "Expected a SHA-256")
    for value in (revision, expected):
        require(re.fullmatch("[a-f0-9]{40}", value), "Expected full commit IDs")
    require(revision != expected, "Target is already current")
    releases = ROOT / "releases/world-xmu"
    current = ROOT / "services/world-xmu"
    controls = releases / ".deploy"
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    with os.fdopen(fd, "r+b"):
        trusted(LOCK)
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        trusted(releases, directory=True)
        trusted(current.parent, directory=True)
        old = releases / expected
        require(current.is_symlink() and os.readlink(current) == str(old), "Unexpected live release")
        trusted(old, directory=True)
        trusted(old / "version.json")
        require(json.loads((old / "version.json").read_bytes())["commitId"] == expected,
                "Unexpected current version")
        with tempfile.TemporaryDirectory(dir=releases, prefix=".receive-") as work:
            stage = Path(work)
            with tempfile.TemporaryFile(dir=stage) as archive:
                snapshot(path, checksum, archive)
                digests = unpack(archive, stage, revision, old)
            controls.mkdir(mode=0o700, exist_ok=True)
            trusted(controls, directory=True)
            preserve_legacy(old, controls / expected, stage)
            script = publish(stage, releases, controls, revision, checksum, digests)
        subprocess.run(
            ["/bin/bash", str(script), revision, expected, str(fd)],
            check=True, pass_fds=(fd,), cwd="/", env={"LC_ALL": "C", "PATH": "/usr/sbin:/usr/bin:/sbin:/bin"}
        )


if __name__ == "__main__":
    if len(sys.argv) != 5 or os.geteuid() != 0:
        sys.exit("Run as root: receive-release.py /path/archive.tar.gz sha256 commit expected-current")
    os.umask(0o022)
    try:
        receive(Path(sys.argv[1]), *sys.argv[2:])
    except (OSError, ValueError, KeyError, TypeError, EOFError, zlib.error, tarfile.TarError,
            subprocess.CalledProcessError) as error:
        sys.exit(f"Release rejected: {error}")
