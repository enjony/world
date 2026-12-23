"""Exercise the Zhangzhou transfer locally. No account, network or root privileges needed."""
from contextlib import redirect_stdout
from datetime import datetime, timedelta, timezone
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

SCRIPTS = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("sender", SCRIPTS / "send-zhangzhou.py")
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)
NEW, OLD, SIMING = "1" * 40, "2" * 40, "3" * 40


def digest(data):
    return hashlib.sha256(data).hexdigest()


# Restrict the guest shell to local file tools. Emulate a root-owned VM tree,
# systemd and the receiver. Use actual base64, SHA, batch and receipt checks.
GUEST = r'''
exec 7<"$sandbox/cpu"
sleep() { :; }
stat() {
    [[ $1 == -c && $2 == %u:%a && $3 == "$sandbox"/* ]] || return 1
    if [[ $OSTYPE == darwin* ]]; then command stat -f '0:%Lp' "$3"
    else command stat -c '0:%a' "$3"; fi
}
mv() { [[ $1 == -T && $2 == -- ]] && command mv "$3" "$4"; }
systemctl() { [[ $* == 'is-active --quiet nginx' || $* == 'is-active --quiet world-xmu' ]]; }
flock() { [[ $* == '-n 8' ]]; }
python3() {
    if [[ $3 == -c ]]; then return 0; fi  # TemporaryDirectory cleans up.
    [[ $1 == -I && $2 == -B && $3 == "$work/receive-zhangzhou.py" ]]
    [[ $4 == "$work/release.tar.gz" && $5 == "$sha" && $6 == "$rev" && $7 == "$expected" ]]
    cmp "$4" "$archive"
    cmp "$3" "$scripts/receive-zhangzhou.py"
    cmp "$work/receive-release.py" "$scripts/receive-release.py"
    echo "$6 $7" >> "$sandbox/activated"
    ln -sfn "$base/$6" "$current"
    mkdir -p "$base/.deploy/$6"
    echo "$5" > "$base/.deploy/$6/archive.sha256"
    echo "RELEASE_OK $6"
}
'''


class Transfer(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.umask, os.umask(0o077))
        self.root = root = Path(tmp.name).resolve()
        self.journal = root / "journal.jsonl"
        self.archive = root / f"{tx.SERVICE}-{NEW}.tar.gz"
        self.data = bytes(range(256)) * (tx.PART // 256) + b"b" * tx.PART + b"\xff"
        self.archive.write_bytes(self.data)
        self.check = root / (self.archive.name + ".sha256")
        self.check.write_text(f"{digest(self.data)}  {self.archive.name}\n")
        self.d = tx.Delivery(self.archive, NEW, "none", SIMING)
        self.base = root / "releases" / tx.SERVICE
        self.base.parent.mkdir()
        self.base.parent.chmod(0o755)
        self.stage = self.base / (".transfer-" + self.d.sha)
        self.current = root / "services" / tx.SERVICE
        self.current.parent.mkdir()
        self.cohost = self.current.with_name("world-xmu")
        self.cohost.symlink_to(root / "releases/world-xmu" / SIMING)
        self.activated = root / "activated"
        tools = root / "tools"
        tools.mkdir()
        for tool in "base64 cat cmp grep ln mkdir mktemp mv readlink realpath rm rmdir sha256sum stat".split():
            (tools / tool).symlink_to(shutil.which(tool))

    def guest(self, script, busy=(10, 25, 35), *, fail=False, expected="none"):
        for guard in ("CPUQuota=10%", "Nice=19", "IOSchedulingClass=idle", tx.VM):
            self.assertIn(guard, script)
        subprocess.run(["/bin/bash", "-n"], input=script, text=True, check=True)
        body = script.split("<<'ZZ_RECEIPT'\n", 1)[1].rsplit("ZZ_RECEIPT", 1)[0]
        body = body.replace("/srv/world", str(self.root)).replace(" < /proc/stat", " <&7")
        body = body.replace("PATH=/usr/sbin:/usr/bin:/sbin:/bin", 'PATH="$sandbox/tools"')
        rows = "".join(f"cpu 0 0 0 0 0 0 0 0\ncpu {n} 0 0 {100-n} 0 0 0 0\n" for n in busy)
        (self.root / "cpu").write_text(rows)
        env = dict(sandbox=str(self.root), rev=NEW, expected=expected, sha=self.d.sha,
                   scripts=str(SCRIPTS), archive=str(self.archive), PATH=str(self.root / "tools"))
        result = subprocess.run(["/bin/bash"], cwd=self.root, input=GUEST + body, env=env,
                                text=True, capture_output=True, timeout=15)
        self.assertEqual(result.returncode == 0, not fail, result.stdout + result.stderr)
        return result.stdout.splitlines()

    def test_ranges_identity_and_source_checksum(self):
        self.assertEqual(list(map(len, self.d.parts)), [131072, 131072, 1])
        for start, count in [(-1, 1), (0, 0), (0, 9), (3, 1), (2, 2)]:
            with self.subTest(start=start, count=count), self.assertRaises(ValueError):
                self.d.batch(start, count)
        with patch.object(self.d, "parts", [self.d.parts[0]] * 9):
            body, marker = self.d.batch(1, 8)
            self.assertLess(len(body), tx.COMMON["AZURE_LIMIT"])
            self.assertIn("BATCH_OK 1 9 ", marker)
            with self.assertRaises(ValueError):
                self.d.batch(0, 9)
        for ids in [(OLD, "none", SIMING), (NEW, NEW, SIMING), (NEW, "", SIMING), (NEW, OLD, "bad")]:
            with self.assertRaises(ValueError):
                tx.Delivery(self.archive, *ids)
        for size in (0, tx.PART * 1024 + 1):
            with self.archive.open("wb") as out:
                out.truncate(size)
            with self.assertRaisesRegex(ValueError, "regular Zhangzhou archive"):
                tx.Delivery(self.archive, NEW, OLD, SIMING)
        self.archive.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "checksum"):
            tx.Delivery(self.archive, NEW, OLD, SIMING)

    def test_staging_resumption_and_explicit_activation(self):
        self.assertIn("STAGE_ABSENT", self.guest(self.d.status()))
        for start, count in [(0, 2), (0, 2), (2, 1)]:
            body, marker = self.d.batch(start, count)
            self.assertNotIn("receive-zhangzhou.py", body)
            self.assertEqual(body.count(tx.COMMON["CPU_GUARD"]), count)
            lines = self.guest(body)
            stop = start + count
            self.assertEqual(marker, f"BATCH_OK {start} {stop} {digest(self.data[start*tx.PART:stop*tx.PART])}")
            self.assertIn(marker, lines)
            self.assertEqual(self.stage.stat().st_mode & 0o777, 0o700)
            for index in range(start, stop):
                part = (self.stage / f"{index:04}").read_bytes()
                self.assertEqual(part, self.data[index * tx.PART:(index + 1) * tx.PART])
                self.assertIn(f"PART_OK {index} {digest(part)}", lines)
            if stop == 2:
                self.assertIn("MISSING 2", self.guest(self.d.status()))
                self.guest(self.d.activate(), fail=True)
            self.assertFalse(self.activated.exists())
        self.assertIn("STATUS_OK", self.guest(self.d.status()))
        self.guest(self.d.activate(), (15, 70), fail=True)
        self.assertFalse(self.activated.exists())
        lines = self.guest(self.d.activate())
        self.assertIn("RELEASE_OK " + NEW, lines)
        self.assertIn("RECEIPT_OK " + self.d.sha, lines)
        self.assertFalse(self.stage.exists())
        self.assertIn("RECEIPT " + self.d.sha, self.guest(self.d.status()))
        self.guest(self.d.activate(), fail=True)
        self.assertEqual(self.activated.read_text(), NEW + " none\n")

    def test_guest_cpu_and_both_version_pins_precede_writes(self):
        d = tx.Delivery(self.archive, NEW, OLD, SIMING)
        body, marker = d.batch(0, 2)
        self.guest(body, fail=True)
        self.current.symlink_to(self.base / OLD)
        self.guest(self.d.batch(0, 1)[0], fail=True)
        self.guest(body, (70,), fail=True)
        self.cohost.unlink()
        self.cohost.symlink_to(self.root / "releases/world-xmu" / OLD)
        self.guest(body, fail=True)
        self.assertFalse(self.base.exists())
        self.cohost.unlink()
        self.cohost.symlink_to(self.root / "releases/world-xmu" / SIMING)
        self.assertNotIn(marker, self.guest(body, (69, 70), fail=True))
        self.assertEqual([p.name for p in self.stage.iterdir()], ["0000"])
        self.guest(d.batch(1, 2)[0])
        part = self.stage / "0001"
        part.write_bytes(b"corrupt")
        self.assertIn("MISSING 1", self.guest(d.status()))
        self.guest(body, fail=True)
        self.guest(d.activate(), fail=True, expected=OLD)
        self.assertFalse(self.activated.exists())
        self.assertEqual(part.read_bytes(), b"corrupt")
        self.assertEqual(self.current.readlink(), self.base / OLD)

    def states(self):
        entries = [json.loads(line) for line in self.journal.read_text().splitlines()]
        for entry in entries:
            self.assertEqual((entry["digest"], entry["revision"], entry["target"]),
                             (self.d.sha, NEW, tx.VM))
        return [entry["state"] for entry in entries]

    def test_private_journal_distinguishes_receipts_failures_and_ambiguous_replies(self):
        release, receipt = "RELEASE_OK " + NEW, "RECEIPT_OK " + self.d.sha
        for operation, reply, ok in [
            ("status", "Enable succeeded", False), ("status", "CURRENT none\nSTAGE_ABSENT", True),
            ("status", "CURRENT none\nMISSING 0\nSTATUS_OK", True),
            ("status", "MISSING 0\nSTATUS_OK", False), ("activate", release, False),
            ("activate", "prefix" + release + "\n" + receipt, False),
            ("activate", release + "\nRECEIPT_OK " + "0" * 64, False),
            ("activate", subprocess.CalledProcessError(1, "az"), False),
            ("activate", release + "\n" + receipt, True),
        ]:
            def send(path):
                self.assertEqual(self.states()[-1], "in_flight")
                self.assertEqual(path.read_text(), "PRIVATE_SCRIPT")
                if isinstance(reply, Exception):
                    raise reply
                return reply

            markers = [] if operation == "status" else [release, receipt]
            with patch.dict(tx.COMMON, azure=send), redirect_stdout(io.StringIO()):
                args = self.d, self.journal, operation, "PRIVATE_SCRIPT", markers
                if ok:
                    tx.dispatch(*args)
                else:
                    with self.assertRaises((ValueError, subprocess.CalledProcessError)):
                        tx.dispatch(*args)
            self.assertEqual(self.states()[-2:], ["in_flight", "confirmed" if ok else "uncertain"])
        self.assertEqual(self.journal.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("PRIVATE_SCRIPT", self.journal.read_text())

    def test_unsafe_journals_stop_before_dispatch(self):
        target = self.root / "other"
        target.write_text("unchanged")
        upload = Mock()
        with patch.dict(tx.COMMON, azure=upload), redirect_stdout(io.StringIO()):
            for kind in ("symlink", "hardlink", "public"):
                if kind == "symlink":
                    self.journal.symlink_to(target)
                elif kind == "hardlink":
                    os.link(target, self.journal)
                else:
                    self.journal.touch()
                    self.journal.chmod(0o644)
                with self.assertRaises((ValueError, OSError)):
                    tx.dispatch(self.d, self.journal, "status", "body", [])
                self.journal.unlink()
        upload.assert_not_called()
        self.assertEqual(target.read_text(), "unchanged")

    def test_default_dispatches_one_verified_part_per_azure_request(self):
        argv = ["sender", "stage", NEW, "none", SIMING, str(self.archive), str(self.journal)]
        env = dict(AZURE_SUBSCRIPTION_ID="test-sub", AZURE_RESOURCE_GROUP="VM-WORLD-LEIKUNX_GROUP")
        sent = []

        def azure(path):
            body, marker = self.d.batch(len(sent), 1)
            self.assertTrue(path.read_text() == body, "Expected one part per Azure request")
            sent.append(marker)
            return marker

        with patch.dict(os.environ, env), patch.object(sys, "argv", argv), patch.dict(tx.COMMON, azure=azure), \
                patch.object(tx, "local", return_value="test-sub"), patch.object(tx, "cpu"), \
                patch.object(tx, "check_pins"), patch.object(tx, "health"), redirect_stdout(io.StringIO()):
            tx.main()
        self.assertEqual(len(sent), 3)
        self.assertEqual(self.states(), ["in_flight", "confirmed"] * 3)

    def test_cpu_requires_both_azure_measurements(self):
        env = dict(AZURE_SUBSCRIPTION_ID="test", AZURE_RESOURCE_GROUP="vm-world-leikunx_group")
        stamp = datetime.now(timezone.utc).isoformat()
        with patch.dict(os.environ, env), redirect_stdout(io.StringIO()):
            for sample in ({"maximum": 2}, {"average": 1}, {"maximum": 1, "average": 2}):
                with patch.object(tx, "local", return_value=json.dumps([dict(sample, timeStamp=stamp)])):
                    with self.assertRaisesRegex(ValueError, "CPU metrics"):
                        tx.cpu()

    def test_cli_bounds_cpu_health_and_version_drift(self):
        body, marker = tx.Delivery(self.archive, NEW, OLD, SIMING).batch(1, 1)
        upload = Mock(return_value=marker)
        remote = NEW
        siming = SIMING
        public = OLD
        health = "ok"
        maximum = 69
        stamp = datetime.now(timezone.utc)
        baseline = stamp

        def local(*cmd):
            if cmd[0] == "git":
                return {"rev-parse": NEW, "status": "", "ls-remote": remote + "\trefs/heads/main"}[cmd[1]]
            if cmd[:2] == ("az", "account"):
                return "test-sub"
            if cmd[:2] == ("az", "monitor"):
                return json.dumps([{"maximum": maximum, "average": 1, "timeStamp": stamp.isoformat()}])
            self.assertEqual(cmd[0], "curl")
            service = cmd[-1].split("//")[1].split(".")[0]
            if cmd[-1].endswith("/health"):
                return json.dumps({"service": service, "status": health})
            return json.dumps({"commitId": siming if service == "world-xmu" else public})

        def cli(action, *flags):
            argv = ["sender", action, NEW, OLD, SIMING, str(self.archive), str(self.journal), *flags]
            with patch.object(sys, "argv", argv):
                tx.main()

        env = dict(AZURE_SUBSCRIPTION_ID="test-sub", AZURE_RESOURCE_GROUP="VM-WORLD-LEIKUNX_GROUP")
        with patch.dict(os.environ, env), patch.dict(tx.COMMON, azure=upload), \
                patch.object(tx, "local", local), redirect_stdout(io.StringIO()):
            for action, flags in [("stage", ["--start", "-1"]), ("stage", ["--stop", "4"]),
                                  ("stage", ["--start", "1", "--stop", "1"]), ("activate", ["--stop", "1"])]:
                with self.assertRaises(ValueError):
                    cli(action, *flags)
            for maximum, stamp in [(None, baseline), (70, baseline), (1, baseline - timedelta(minutes=12))]:
                with self.assertRaisesRegex(ValueError, "CPU metrics"):
                    cli("stage")
            maximum, stamp = 69, baseline
            for remote, siming, public in [(OLD, SIMING, OLD), (NEW, NEW, OLD), (NEW, SIMING, NEW)]:
                with self.assertRaisesRegex(ValueError, "changed"):
                    cli("activate")
            remote, siming, public = NEW, SIMING, OLD
            health = "error"
            with self.assertRaisesRegex(ValueError, "Unhealthy"):
                cli("stage")
            health = "ok"
            upload.assert_not_called()
            upload.side_effect = lambda path: marker if path.read_text() == body else "unexpected packet"
            cli("stage", "--start", "1", "--stop", "2")
            upload.assert_called_once()
            upload.side_effect = None
            with self.assertRaisesRegex(ValueError, "Unconfirmed"):
                cli("stage", "--batch-parts", "1")
            self.assertEqual(upload.call_count, 2)
            self.assertEqual(self.states(), ["in_flight", "confirmed", "in_flight", "uncertain"])
            upload.return_value = "RELEASE_OK " + NEW + "\nRECEIPT_OK " + self.d.sha
            with self.assertRaisesRegex(ValueError, "Public version mismatch"):
                cli("activate")


if __name__ == "__main__":
    unittest.main()
