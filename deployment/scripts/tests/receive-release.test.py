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

MODELS = ("campus-site", "campus-overview", "siming-gate", "siming-detail", "hero", "egret",
          "campus-white", "watersports", "transit", "luxun", "chen-jiageng",
          "library-letters", "jiannan-letters", "haiyun-gables",
          "jiannan-eaves", "qunxian-carvings", "songen-bays", "furong-arcade")
OSM = "assets/osm-siming.json"
LOCAL_MAP = "assets/siming-20261221.json"
IMAGES = ("assets/photo", "assets/materials/atlas-v1")


def model_path(name):
    return f"assets/{name}-{sha(name.encode())[:16]}.bin"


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
    files[rx.CLIENT + "assets/game-12345678.css"] = b"body{}"
    files[rx.CLIENT + OSM + ".gz"] = gzip.compress(b'{"land":[]}')
    files[rx.CLIENT + LOCAL_MAP] = b'{"buildings":[]}'
    for model in MODELS:
        files[rx.CLIENT + model_path(model)] = model.encode()
    for stem in IMAGES:
        files[rx.CLIENT + stem + "-" + sha(stem.encode())[:16] + ".part"] = stem.encode()
    files[rx.CLIENT + "index.html"] += (
        '<link rel="preload" as="fetch" href="/' + model_path("siming-gate") + '" crossorigin>'
    ).encode()
    files[rx.CLIENT + "campus.html"] += (
        '<link rel="preload" as="fetch" href="/' + model_path("campus-overview") + '" crossorigin>'
        '<a href="/assets/osm-siming.json">Map</a><div id="skyTools"></div>'
    ).encode()
    for name in list(files):
        if name.endswith((".js", ".css", ".html", ".svg")):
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

    def test_requires_board_origin_assets_and_api_modules(self):
        files = payload()
        board = rx.CLIENT + "issues.html"
        for entry in (board, "release/source-code/backend-service/issues.ts",
                      "release/source-code/backend-service/issue-images.ts",
                      "release/source-code/backend-service/issue-types.ts"):
            broken = files.copy()
            del broken[entry]
            with self.subTest(entry=entry), self.assertRaisesRegex(ValueError, "Incomplete release"):
                self.unpack(archive(broken))
        with self.assertRaisesRegex(ValueError, "Wrong issues board origin"):
            self.unpack(archive({**files, board: files[board].replace(b"world-issues", b"world-xmu")}))
        with self.assertRaisesRegex(ValueError, "Missing asset"):
            self.unpack(archive({**files, board: files[board] + b"<link href='/assets/gone-01234567.css'>"}))
        self.assertIn(board, self.unpack(archive({**files, board: files[board].ljust(99_999)})))

    def test_compressed_pages_svg_scripts_and_styles(self):
        files = payload()
        for base in ("index.html", "campus.html", "issues.html", "404.html", "favicon.svg", ENTRY,
                     "assets/game-12345678.css"):
            for ext in (".gz", ".br"):
                broken = files.copy()
                del broken[rx.CLIENT + base + ext]
                with self.subTest(base=base, ext=ext), self.assertRaisesRegex(ValueError, "encoding"):
                    self.unpack(archive(broken))

    def test_all_model_names_and_content_addressed_parts(self):
        files = payload()
        for model in MODELS:
            name = rx.CLIENT + model_path(model)
            broken = files.copy()
            del broken[name]
            with self.subTest(model=model), self.assertRaisesRegex(ValueError, "Missing packed models"):
                self.unpack(archive(broken))
        for path in [name for name in files if name.endswith((".bin", ".part"))]:
            # A freshly checksummed archive must still match the immutable URL.
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "Incorrect part digest"):
                self.unpack(archive({**files, path: b"stale bytes"}))
            for suffix in (".br", ".gz"):
                with self.subTest(path=path, suffix=suffix), self.assertRaisesRegex(ValueError, "Unexpected"):
                    self.unpack(archive({**files, path + suffix: b"extra"}))

    def test_rejects_unversioned_models_glbs_legacy_and_unknown_assets(self):
        files = payload()
        for path in ("assets/hero.bin", "assets/egret.bin", "assets/egret.glb",
                     "assets/egret-0123456789abcde.bin", "assets/egret-0123456789ABCDEF.bin",
                     "assets/campus-site-unknown.bin",
                     "assets/hero-0123456789abcde.bin", "assets/hero-0123456789ABCDEF.bin",
                     "assets/other-0123456789abcdef.bin", "assets/hero-0123456789abcdef.bin.br.gz",
                     "assets/hero-v1.bin", "assets/siming-v2.bin", "assets/siming-v3.bin.gz",
                     "assets/campus-site.glb", "assets/watersports.glb.br", "assets/other.glb",
                     "assets/transit.bin", "assets/transit.glb", "assets/transit-9_aB-q02.glb",
                     "assets/other.part", "assets/other-0123456789ABCDEF.part",
                     "assets/unknown/photo-0123456789abcdef.part", "assets/materials/atlas-v1.part",
                     "robots.txt.br", "favicon.ico.gz", OSM, OSM + ".br", LOCAL_MAP + ".gz"):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "Unexpected"):
                self.unpack(archive({**files, rx.CLIENT + path: b"unknown"}))

    def test_maps_use_valid_bounded_json_with_a_gzip_only_osm_download(self):
        files = payload()
        for path in (OSM + ".gz", LOCAL_MAP):
            missing = files.copy()
            del missing[rx.CLIENT + path]
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "Incomplete release"):
                self.unpack(archive(missing))
        direct = files.copy()
        direct[rx.CLIENT + "campus.html"] += b'<a href="/assets/osm-siming.json.gz">OSM</a>'
        with self.assertRaisesRegex(ValueError, "Missing asset"):
            self.unpack(archive(direct))
        for data in (b"{}", gzip.compress(b"not JSON"), gzip.compress(b"\xff"),
                     gzip.compress(b'{"invalid":NaN}')):
            with self.assertRaises((OSError, ValueError)):
                self.unpack(archive({**files, rx.CLIENT + OSM + ".gz": data}))
        with self.assertRaisesRegex(ValueError, "Map size limit"):
            self.unpack(archive({**files, rx.CLIENT + OSM + ".gz": gzip.compress(b" " * rx.MIB + b"{}")}))
        with self.assertRaises(ValueError):
            self.unpack(archive({**files, rx.CLIENT + LOCAL_MAP: b"not JSON"}))

    def test_decimal_size_limit_for_upload_and_reuse(self):
        files = payload()
        for size, suffix, stem in ((98_000, ".bin", "assets/hero-"),
                                   (98_000, ".part", "assets/materials/map-")):
            for length in (size, size + 1):
                data = b"x" * length
                name = rx.CLIENT + stem + sha(data)[:16] + suffix
                blob = archive({**files, name: data})
                if length == size:
                    self.assertEqual(self.unpack(blob)[name], sha(data))
                else:
                    with self.assertRaisesRegex(ValueError, "size limit"):
                        self.unpack(blob)
        valid = {**files, rx.CLIENT + "assets/preview.webp": b"x" * 99_999}
        self.assertIn(rx.CLIENT + "assets/preview.webp", self.unpack(archive(valid)))
        for path in ("robots.txt", "index.html", "index.html.gz", ENTRY, ENTRY + ".br",
                     "issues.html", "issues.html.gz", "issues.html.br",
                     "assets/preview.webp", "favicon.svg", "favicon.ico", OSM + ".gz"):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "size limit"):
                self.unpack(archive({**files, rx.CLIENT + path: b"x" * 100_000}))
        for path, length in ((ENTRY, 100_000), (model_path("hero"), 98_001)):
            with self.subTest(path=path), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp).resolve()
                old = root / OLD
                previous = old / "dist/client" / path
                previous.parent.mkdir(parents=True)
                previous.write_bytes(b"x" * length)
                stage = root / "stage"
                stage.mkdir()
                blob = archive(files, reuse=[rx.CLIENT + path])
                with self.assertRaisesRegex(ValueError, "Unsafe reused asset"):
                    rx.unpack(io.BytesIO(blob), stage, NEW, old)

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
            # A transport can segment one complete tar across gzip members.
            tar = gzip.decompress(archive(files, reuse=chosen))
            blob = gzip.compress(tar[:777], mtime=0) + gzip.compress(tar[777:], mtime=0)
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
        info = tarfile.TarInfo(rx.CLIENT + model_path("campus-site"))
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
legacy = old and not (current.parent / ".deploy" / current.name / "archive.sha256").exists()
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
        assert not legacy
        route = "/campus" if "campus.html" in url else "/"
        body = b""
        if lag.exists():
            lag.unlink()
            code = 200  # A worker still has the previous routing configuration.
        else:
            query = "" if fail("redirect") else "?check=release&v=1"
            code = "308https://" + host + route + query
    elif url.startswith("https://" + host + "/sky-view"):
        assert not old
        body = b"stale" if fail("sky") else (current / "dist/client/campus.html").read_bytes()
    elif url in ("https://" + host + "/", "https://" + host + ("/campus.html" if legacy else "/campus")):
        page = "index.html" if url.endswith("/") else "campus.html"
        body = b"stale" if fail("static") else (current / "dist/client" / page).read_bytes()
        if legacy and page == "campus.html" and lag.exists():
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
        self.prior = rx.ROOT / "services/world-xmu-previous"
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
        requests = (self.base / "events").read_text().splitlines()
        for suffix in ("", "?mode=whitebox", "?mode=sandbox"):
            self.assertTrue(any(line.endswith("/sky-view" + suffix) for line in requests))
        self.assertEqual(self.current.resolve(), self.releases / NEW)
        self.assertEqual(self.prior.readlink(), self.releases / OLD)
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
        self.assertFalse(self.prior.is_symlink())
        self.receive()
        self.assertEqual(self.current.resolve(), self.releases / NEW)
        self.assertEqual(self.prior.readlink(), self.releases / OLD)

    def test_rollback_to_installed_static_release_without_packed_models(self):
        # Existing controls and checksums must remain valid across the change in asset layout.
        previous = self.releases / OLD
        controls = self.releases / ".deploy" / OLD
        controls.mkdir(parents=True)
        for name, path in rx.CONFIG.items():
            shutil.copyfile(path, controls / name)
        with tarfile.open(self.upload) as bundle:
            (controls / rx.SCRIPT).write_bytes(bundle.extractfile("deploy/" + rx.SCRIPT).read())
        checks = rx.hashes(previous, "release/")
        checks.update(rx.hashes(controls, "deploy/"))
        (controls / rx.MANIFEST).write_bytes(rx.manifest(checks))
        (controls / "archive.sha256").write_text(sha(b"previous package") + "\n")
        self.receive()
        subprocess.run(["/bin/bash", self.releases / ".deploy" / NEW / rx.SCRIPT, OLD, NEW], check=True)
        self.restored()
        self.assertEqual(rx.hashes(previous, "release/"), {
            k: v for k, v in checks.items() if k.startswith("release/")
        })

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
        older = self.releases / ("c" * 40)
        older.mkdir()
        for point in ("nginx", "restart", "reload", "version", "static", "sky", "board", "issues", "redirect", "http-proof", "https-proof"):
            with self.subTest(point=point):
                if point == "reload":
                    self.prior.symlink_to(older)
                failure = self.base / "failure"
                failure.write_text(point)
                with self.assertRaises(subprocess.CalledProcessError):
                    self.receive()
                self.assertFalse(failure.exists())
                self.restored()
                if point in ("nginx", "restart"):
                    self.assertFalse(self.prior.is_symlink())
                else:
                    self.assertEqual(self.prior.readlink(), older)
        (self.releases / NEW / "version.json").write_text("{}")
        with self.assertRaisesRegex(ValueError, "Existing release differs"):
            self.receive()
        self.restored()


if __name__ == "__main__":
    unittest.main(verbosity=2)
