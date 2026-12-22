"""Run with python3 -I -B deployment/scripts/tests/receive-release.test.py.

The real receiver and activation script run in a throwaway host tree. The
script's PATH contains only local utilities and fake host/network commands.
"""
import fcntl
import gzip
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("receiver", SCRIPTS / "receive-release.py")
rx = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(rx)
OLD, NEW = "a" * 40, "b" * 40
TIME = 1_800_000_000
ENTRY = "assets/game-12345678.js"
SITE = '<link rel="canonical" href="https://world-xmu.leikunx.com/">'
sha = lambda data: hashlib.sha256(data).hexdigest()


def payload(script=b"#!/bin/bash\nexit 1\n"):
    files = {name: b"new" for name in rx.REQUIRED}
    files["deploy/" + rx.SCRIPT] = script
    files["release/package.json"] = b'{"name":"world-xmu"}'
    files["release/version.json"] = json.dumps(dict(
        version=NEW[:12], commitId=NEW, githubLink="https://github.com/leikunx/world/commit/" + NEW,
        buildTime="2027-01-15T08:00:00Z", timestampSource="git-commit")).encode()
    for page in ("index.html", "campus.html"):
        files[rx.CLIENT + page] = (SITE + '<script src="/' + ENTRY + '"></script>').encode()
    files[rx.CLIENT + "issues.html"] = (
        SITE.replace("world-xmu", "world-issues") + '<script src="/' + ENTRY + '"></script>').encode()
    files[rx.CLIENT + ENTRY] = b"export {}"
    files[rx.CLIENT + "assets/hero-v1.bin"] = b"character"
    for name in list(files):
        if name.endswith((".js", ".glb", ".bin")):
            files[name + ".br"] = b"compressed"
            files[name + ".gz"] = gzip.compress(files[name])
    return files


def archive(files, extra=(), sums=None, reuse=()):
    if reuse:
        files = {**files, rx.REUSE: ("\n".join(reuse) + "\n").encode()}
    out = io.BytesIO()
    checks = "".join(f"{sha(files[k])}  {k}\n" for k in sorted(files)).encode()
    items = [(k, v, tarfile.REGTYPE) for k, v in files.items() if k not in reuse]
    items.extend(extra)
    items.append((rx.MANIFEST, checks if sums is None else sums, tarfile.REGTYPE))
    with tarfile.open(fileobj=out, mode="w:gz", format=tarfile.USTAR_FORMAT) as tar:
        for name, data, kind in items:
            info = tarfile.TarInfo(name)
            info.size, info.mtime, info.type = len(data), TIME, kind
            if kind != tarfile.REGTYPE:
                info.linkname = "/other"
            tar.addfile(info, io.BytesIO(data))
    return out.getvalue()


class Parsing(unittest.TestCase):
    def unpack(self, blob, commit=NEW):
        with tempfile.TemporaryDirectory() as tmp:
            return rx.unpack(io.BytesIO(blob), Path(tmp), commit)

    def test_manifest_and_contract(self):
        files = payload()
        self.assertEqual(self.unpack(archive(files)), {k: sha(v) for k, v in files.items()})
        for blob in (archive(files, sums=b"incomplete\n"), archive(files)[:-4],
                     archive(files) + gzip.compress(b"suffix")):
            with self.assertRaises((ValueError, EOFError, OSError)):
                self.unpack(blob)
        with self.assertRaisesRegex(ValueError, "version"):
            self.unpack(archive(files), OLD)
        del files[rx.CLIENT + ENTRY + ".br"]
        with self.assertRaisesRegex(ValueError, "encoding"):
            self.unpack(archive(files))

    def test_reuse_restores_independent_files_and_canonical_checksums(self):
        files = payload()
        chosen = sorted(k for k in files if k.startswith(rx.CLIENT + "assets/"))
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            old = root / OLD
            for name in chosen:
                prev = old / name[len("release/"):]
                prev.parent.mkdir(parents=True, exist_ok=True)
                prev.write_bytes(files[name])
            blob = archive(files, reuse=chosen)
            release = root / "stage"
            release.mkdir()
            restored = rx.unpack(io.BytesIO(blob), release, NEW, old)
            self.assertEqual(restored, {k: sha(v) for k, v in files.items()})
            self.assertEqual((release / rx.MANIFEST).read_bytes(), rx.manifest(restored))
            for name in chosen:
                prev = old / name[len("release/"):]
                self.assertFalse((release / name).samefile(prev))
                prev.unlink()
                self.assertEqual((release / name).read_bytes(), files[name])

    def test_reuse_fails_closed_on_changed_missing_or_linked_assets_and_invalid_lists(self):
        files = payload()
        name = rx.CLIENT + ENTRY
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            old = root / OLD
            asset = old / "dist/client" / ENTRY
            asset.parent.mkdir(parents=True)
            def reject(blob):
                with tempfile.TemporaryDirectory(dir=root) as temp, self.assertRaises((OSError,ValueError)):
                    rx.unpack(io.BytesIO(blob), Path(temp), NEW, old)
            blob = archive(files, reuse=[name])
            reject(blob)
            asset.write_bytes(b"export []")
            reject(blob)
            asset.unlink()
            other = root / "other"
            other.write_bytes(files[name])
            asset.symlink_to(other)
            reject(blob)
            asset.unlink()
            os.link(other, asset)
            reject(blob)
            asset.unlink()
            asset.write_bytes(files[name])
            for invalid in ([name, name], ["release/version.json"], ["deploy/activate-release.sh"],
                            [rx.CLIENT + "assets/../../.env"], ["/tmp/other"]):
                reject(archive(files, reuse=invalid))
            bad = {**files, rx.REUSE:(name + "\n").encode()}
            reject(archive(bad))
            moved = root / "assets"
            asset.parent.rename(moved)
            asset.parent.symlink_to(moved)
            reject(blob)

    def test_unexpected_paths_duplicates_and_nonregular_entries(self):
        for name in ("../leak", "/etc/passwd", "release/.env", "deploy/other.py", "SHA256SUMS",
                     rx.CLIENT + "assets/../../entry.js", rx.CLIENT + "assets/game.sqlite",
                     "release/source-code/backend-service/pages.ts", "release/version.json"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.unpack(archive(payload(), [(name, b"forged", tarfile.REGTYPE)]))
        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.DIRTYPE, tarfile.FIFOTYPE,
                     tarfile.XHDTYPE, tarfile.GNUTYPE_LONGNAME):
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                self.unpack(archive(payload(), [(rx.CLIENT + "favicon.ico", b"", kind)]))
        info = tarfile.TarInfo(rx.CLIENT + "assets/campus-site.glb")
        info.size = 2 ** 32
        with self.assertRaisesRegex(ValueError, "size limit"):
            self.unpack(gzip.compress(info.tobuf(tarfile.USTAR_FORMAT)))


# Fake host commands are reached only inside the local fixture. No host paths
# or remote requests are delegated to real service managers, Nginx or curl.
SHIM = r'''
import hashlib, json, os, sys
from pathlib import Path
command = Path(sys.argv[0])
base = command.parent.parent
args = sys.argv[1:]
current = (base / "root/services/world-xmu").resolve()
failure = base / "failure"
old = current.name == "a" * 40
lag = base / "lag"
triggered = base / "triggered"
if old and triggered.exists():
    failure.unlink()
    triggered.unlink()
def fail(name):
    if failure.exists() and failure.read_text() == name:
        if name in ("nginx", "restart", "reload"):
            failure.unlink()
        else:
            triggered.touch()
        return True
    return False
with (base / "events").open("a") as f:
    print(command.name, *args, file=f)
if command.name == "mv":
    assert args[0] == "-Tf"
    assert all(Path(p).parent.resolve().is_relative_to(base) for p in args[1:])
    os.replace(args[1], args[2])
elif command.name == "openssl":
    print("does match certificate")
elif command.name == "sha256sum":
    for line in Path(args[-1]).read_text().splitlines():
        digest, name = line.split("  ")
        assert hashlib.sha256(Path(name).read_bytes()).hexdigest() == digest
elif command.name == "nginx":
    if fail("nginx"):
        sys.exit(1)
elif command.name == "systemctl":
    if args[0] == "reload" and fail("reload"):
        sys.exit(1)
    if args[0] == "restart":
        if fail("restart"):
            sys.exit(1)
        (base / "running").write_text(current.name)
elif command.name == "curl":
    assert args[:3] == ["-q", "--noproxy", "*"]
    assert args[args.index("-w") + 1] == "%{http_code}%{redirect_url}"
    url, dest = args[-1], args[args.index("-o") + 1]
    host = "world-xmu.leikunx.com"
    code = 200
    if url.endswith("/api/health"):
        body = b'{"service":"world-xmu","status":"ok"}'
    elif url.endswith("/api/version"):
        body = (current / "version.json").read_bytes() if not fail("version") else b'{}'
    elif url == "https://world-issues.leikunx.com/":
        body = b"stale issues" if fail("board") else (current / "dist/client/issues.html").read_bytes()
    elif url.endswith("/api/issues?limit=1"):
        body = b"{}" if fail("issues") else b'{"counts":{"open":0,"progress":0,"resolved":0},"items":[]}'
    elif url.endswith(".txt"):
        body = (base / "proof").read_bytes()
        if fail(url.split(":")[0] + "-proof"):
            code = 308
    elif url == "http://127.0.0.1:3022/":
        body, code = b"{}", 404
    elif url.endswith(".html?check=release&v=1"):
        assert not old
        route = "/campus" if "campus.html" in url else "/"
        body = b""
        if lag.exists():
            lag.unlink()
            code = 200  # A worker still has the previous routing configuration.
        else:
            query = "" if fail("redirect") else "?check=release&v=1"
            code = "308https://" + host + route + query
    elif url in ("https://" + host + "/", "https://" + host + ("/campus.html" if old else "/campus")):
        page = "index.html" if url.endswith("/") else "campus.html"
        body = b"stale" if fail("static") else (current / "dist/client" / page).read_bytes()
        if old and page == "campus.html" and lag.exists():
            code = "308https://" + host + "/campus"
            lag.unlink()
    else:
        sys.exit(1)
    if dest != os.devnull:
        assert Path(dest).resolve().is_relative_to(base)
        Path(dest).write_bytes(body)
    print(code, end="")
else:
    sys.exit(1)
'''


class Host(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = base = Path(temp.name).resolve()
        rx.ROOT, rx.LOCK = base / "root", base / "lock"
        rx.CONFIG = {key: base / "etc" / str(path).split("/etc/")[-1]
                     for key, path in rx.CONFIG.items()}
        self.current = rx.ROOT / "services/world-xmu"
        self.releases = rx.ROOT / "releases/world-xmu"
        self.current.parent.mkdir(parents=True)
        old = self.releases / OLD
        (old / "dist/client").mkdir(parents=True)
        (old / "dist/client/index.html").write_bytes(b"original")
        (old / "dist/client/campus.html").write_bytes(b"original campus")
        (old / "version.json").write_text(json.dumps({"commitId": OLD}))
        self.current.symlink_to(old)
        (base / "running").write_text(OLD)
        (base / "proof").write_bytes(b"x" * 40)
        (base / "save.sqlite").write_bytes(b"saved game")
        for name, path in rx.CONFIG.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("old " + name)
        site = base / "etc/nginx/sites-enabled" / rx.HOST
        site.parent.mkdir()
        site.symlink_to(rx.CONFIG[rx.HOST])
        tools = base / "tools"
        tools.mkdir()
        for name in ("realpath", "readlink", "wc", "grep", "cmp", "cp", "ln", "mktemp",
                     "rm", "install", "cat"):
            (tools / name).symlink_to(shutil.which(name))
        (tools / "python3").symlink_to(sys.executable)
        (tools / "sleep").write_text("#!/bin/sh\nexit 0\n")
        (tools / "sleep").chmod(0o755)
        for name in ("openssl", "curl", "systemctl", "nginx", "mv", "sha256sum"):
            stub = tools / name
            stub.write_text("#!" + sys.executable + "\n" + SHIM)
            stub.chmod(0o755)
        script = (SCRIPTS / rx.SCRIPT).read_text()
        for original, replacement in {
            "PATH=/usr/sbin:/usr/bin:/sbin:/bin": "PATH=" + shlex.quote(str(tools)),
            "$EUID == 0": "$EUID == " + str(os.geteuid()),
            "attempt<=12": "attempt<=3",
            "root=/srv/world": "root=" + shlex.quote(str(rx.ROOT)),
            "etc=/etc": "etc=" + shlex.quote(str(base / "etc")),
            "lock=/run/lock/world-xmu-deploy": "lock=" + shlex.quote(str(rx.LOCK)),
            "proof=/var/www/world-xmu/$verification": "proof=" + shlex.quote(str(base / "proof")),
        }.items():
            self.assertIn(original, script)
            script = script.replace(original, replacement)
        self.upload = base / "upload.tar.gz"
        self.upload.write_bytes(archive(payload(script.encode())))
        self.checksum = sha(self.upload.read_bytes())

    def receive(self):
        rx.receive(self.upload, self.checksum, NEW, OLD)

    def restored(self):
        self.assertEqual(self.current.resolve(), self.releases / OLD)
        self.assertEqual((self.base / "running").read_text(), OLD)
        for name, path in rx.CONFIG.items():
            self.assertEqual(path.read_text(), "old " + name)
        self.assertEqual((self.base / "save.sqlite").read_bytes(), b"saved game")
        self.assertEqual((self.base / "proof").read_bytes(), b"x" * 40)

    def test_switch_explicit_rollback_and_retry(self):
        lag = self.base / "lag"
        lag.touch()
        self.receive()
        self.assertFalse(lag.exists())
        self.assertEqual(self.current.resolve(), self.releases / NEW)
        self.assertEqual((self.base / "running").read_text(), NEW)
        for path in rx.CONFIG.values():
            self.assertEqual(path.read_text(), "new")
        with self.assertRaisesRegex(ValueError, "Unexpected live release"):
            self.receive()
        script = self.releases / ".deploy" / NEW / rx.SCRIPT
        lag.touch()
        subprocess.run(["/bin/bash", script, OLD, NEW], check=True)
        self.assertFalse(lag.exists())
        self.restored()
        self.receive()
        self.assertEqual(self.current.resolve(), self.releases / NEW)

    def test_lock_wrong_digest_and_linked_upload_do_not_touch_live(self):
        with rx.LOCK.open("w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with self.assertRaises(BlockingIOError):
                self.receive()
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            rx.receive(self.upload, "0" * 64, NEW, OLD)
        link = self.base / "link"
        link.symlink_to(self.upload)
        with self.assertRaises(OSError):
            rx.receive(link, self.checksum, NEW, OLD)
        self.restored()
        self.assertFalse((self.releases / NEW).exists())

    def test_failed_switches_restore_service_link_and_all_configs(self):
        for point in ("nginx", "restart", "reload", "version", "static", "board", "issues", "redirect", "http-proof", "https-proof"):
            with self.subTest(point=point):
                failure = self.base / "failure"
                failure.write_text(point)
                with self.assertRaises(subprocess.CalledProcessError):
                    self.receive()
                self.assertFalse(failure.exists())
                self.restored()
        (self.releases / NEW / "version.json").write_text("{}")
        with self.assertRaisesRegex(ValueError, "Existing release differs"):
            self.receive()
        self.restored()


if __name__ == "__main__":
    unittest.main(verbosity=2)
