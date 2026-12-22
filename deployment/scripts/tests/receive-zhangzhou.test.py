"""Offline Zhangzhou receiver tests. Only a temporary fake installation is used."""
import base64
import fcntl
import hashlib
import importlib.util
import io
import json
import os
import tarfile
import tempfile
import unittest
from pathlib import Path

script = Path(__file__).resolve().parents[1] / "receive-zhangzhou.py"
spec = importlib.util.spec_from_file_location("receiver", script)
rx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rx)

FIRST, SECOND = "1" * 40, "2" * 40
ENTRY = "assets/main-ABCDEFGH.js"
CLIENT = rx.CLIENT


def digest(data):
    return hashlib.sha256(data).hexdigest()


def payload(revision=FIRST):
    files = {entry: b"fixture" for entry in rx.REQUIRED}
    files["release/version.json"] = json.dumps({
        "commitId": revision, "version": revision[:12],
        "githubLink": "https://github.com/leikunx/world/commit/" + revision,
        "timestampSource": "git-commit", "buildTime": "2027-01-15T08:00:00Z",
    }).encode()
    files["release/package.json"] = json.dumps({"name": rx.SERVICE}).encode()
    files[CLIENT + "index.html"] = (
        f'<link rel="canonical" href="{rx.ORIGIN}"><script src="/{ENTRY}"></script>'
    ).encode()
    files[CLIENT + "sitemap.xml"] = rx.ORIGIN.encode()
    files[CLIENT + "robots.txt"] = (rx.ORIGIN + "sitemap.xml").encode()
    files[CLIENT + ENTRY] = b"export {}"
    for stem in ("architecture", "land", "cover", "finishes"):
        data = stem.encode()
        tag = base64.urlsafe_b64encode(hashlib.sha256(data).digest())[:8].decode()
        files[CLIENT + f"assets/{stem}-{tag}.bin"] = data
    for path in list(files):
        if path.endswith((".bin", ".js")):
            files[path + ".gz"] = files[path + ".br"] = b"sidecar"
    # Check that the lock survives exec and the receiver passes the two pins.
    files["deploy/" + rx.SCRIPT] = b'''#!/bin/bash
set -eu
python3 -I -B - "$3" <<'PY'
import fcntl, os, sys
fd = int(sys.argv[1])
assert os.fstat(fd).st_size == 0
fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
PY
printf '%s %s' "$1" "$2" > "$(dirname "$0")/../../receipt"
'''
    return files


def archive(files, reuse=()):
    data = dict(files)
    if reuse:
        data["REUSE"] = ("\n".join(sorted(reuse)) + "\n").encode()
    data["SHA256SUMS"] = rx.core.manifest({k: digest(v) for k, v in data.items()})
    out = io.BytesIO()
    with tarfile.open(mode="w:gz", fileobj=out, format=tarfile.USTAR_FORMAT) as tar:
        for name, value in data.items():
            if name in reuse:
                continue
            item = tarfile.TarInfo(name)
            item.size, item.mtime = len(value), 1_800_000_000
            tar.addfile(item, io.BytesIO(value))
    return out.getvalue()


class Receiver(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.umask, os.umask(0o022))
        base = Path(tmp.name).resolve()
        rx.ROOT, rx.LOCK = base / "root", base / "lock"
        for name in ("releases", "services"):
            (rx.ROOT / name).mkdir(parents=True)
        self.current = rx.ROOT / "services" / rx.SERVICE
        self.releases = rx.ROOT / "releases" / rx.SERVICE
        self.upload = base / "upload.tar.gz"

    def deliver(self, blob, revision=FIRST, expected="none"):
        self.upload.write_bytes(blob)
        rx.receive(self.upload, digest(blob), revision, expected)

    def test_first_install_immutable_replay_and_upgrade(self):
        first = archive(payload())
        self.deliver(first)
        receipt = self.releases / "receipt"
        self.assertEqual(receipt.read_text(), FIRST + " none")
        self.assertEqual((self.releases / ".deploy" / FIRST / "archive.sha256").read_text(),
                         digest(first) + "\n")
        self.deliver(first)
        modified = payload()
        modified["release/source-code/backend-service/index.ts"] = b"different"
        with self.assertRaisesRegex(ValueError, "Existing release differs"):
            self.deliver(archive(modified))
        self.current.symlink_to(self.releases / FIRST)
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.deliver(first)
        with self.assertRaisesRegex(ValueError, "Unexpected live release"):
            self.deliver(archive(payload(SECOND)), SECOND, "f" * 40)
        files = payload(SECOND)
        reuse = [path for path in files if path.startswith(CLIENT + "assets/")]
        self.deliver(archive(files, reuse), SECOND, FIRST)
        self.assertEqual(receipt.read_text(), SECOND + " " + FIRST)
        checks = self.releases / ".deploy" / SECOND / "SHA256SUMS"
        self.assertEqual(checks.read_bytes(), rx.core.manifest({k: digest(v) for k, v in files.items()}))
        asset = "dist/client/" + ENTRY
        self.assertFalse((self.releases / FIRST / asset).samefile(self.releases / SECOND / asset))

    def test_fails_closed_without_touching_live_service(self):
        blob = archive(payload())
        with rx.LOCK.open("wb") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with self.assertRaises(BlockingIOError):
                self.deliver(blob)
        with self.assertRaisesRegex(ValueError, "Archive SHA-256"):
            rx.receive(self.upload, "a" * 64, FIRST, "none")
        self.current.symlink_to(self.releases / "missing")
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.deliver(blob)
        self.assertTrue(self.current.is_symlink())
        self.assertFalse((self.releases / FIRST).exists())

    def test_rejects_unapproved_files_and_wrong_identity(self):
        for extra in ("release/.env", "release/profile.sqlite", "deploy/activate-release.sh",
                      CLIENT + "assets/private.json", CLIENT + "assets/../../local.js"):
            with self.subTest(extra=extra), self.assertRaisesRegex(ValueError, "Unexpected"):
                self.deliver(archive({**payload(), extra: b"unexpected"}))
        for key, replacement in [
            ("release/package.json", b'{"name":"world-xmu"}'), ("release/version.json", b"{}"),
            (CLIENT + "index.html", b"<title>Siming</title>"),
            (CLIENT + "favicon.svg", b"x" * 100_000),
            (next(path for path in payload() if path.endswith(".bin")), b"changed"),
        ]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.deliver(archive({**payload(), key: replacement}))
        for key in [CLIENT + ENTRY + ".br", "deploy/reload-zhangzhou.sh",
                    "release/source-code/backend-service/index.ts"]:
            files = payload()
            del files[key]
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.deliver(archive(files))
        with self.assertRaisesRegex(ValueError, "needs the current release"):
            self.deliver(archive(payload(), [CLIENT + ENTRY]))
        self.assertFalse((self.releases / FIRST).exists())


if __name__ == "__main__":
    unittest.main()
