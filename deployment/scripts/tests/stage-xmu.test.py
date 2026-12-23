"""Local checks for the protected large-model transfer. No external services."""
import base64
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone, timedelta
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("xmu", SCRIPTS / "stage-xmu.py")
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)
NEW, OLD = "a" * 40, "b" * 40

# Restricted path, native file hashing, OS shims and a simulated service switch.
SHIMS = r'''
exec 7<"$sandbox/cpu"
sleep() { :; }
stat() {
    [[ $1 == -c && $2 == %u:%a && $3 == "$sandbox"/* ]] || return 1
    if [[ $OSTYPE == darwin* ]]; then command stat -f '0:%Lp' "$3"
    else command stat -c '0:%a' "$3"; fi
}
mv() { [[ $1 == -T && $2 == -- ]] && command mv "$3" "$4"; }
systemctl() { [[ $* == 'is-active --quiet nginx' || $* == 'is-active --quiet world-xmu' ]]; }
flock() { [[ $* == '-n 8' || $* == '-n 9' ]]; }
python3() {
    if [[ $3 == -c ]]; then return 0; fi
    [[ $1 == -I && $2 == -B && $3 == "$work/receive-release.py" ]]
    [[ $4 == "$work/release.tar.gz" && $5 == "$sha" && $6 == "$rev" && $7 == "$old" ]]
    cmp "$4" "$archive"
    cmp "$3" "$scripts/receive-release.py"
    ln -sfn "$base/$7" "$current-previous"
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
        self.archive = root / f"world-xmu-{NEW}.tar.gz"
        self.check = root / (self.archive.name + ".sha256")
        self.journal = root / "ops.jsonl"
        self.data = b"".join(bytes([i]) * tx.PART for i in range(16)) + b"tail"
        self.archive.write_bytes(self.data)
        self.check.write_text(f"{tx.digest(self.data)}  {self.archive.name}\n")
        self.release = d = tx.Release(self.archive, NEW, OLD)
        self.base = root / "releases/world-xmu"
        self.base.mkdir(parents=True, mode=0o755)
        self.base.chmod(0o755)
        self.stage = self.base / (".staged-" + d.sha)
        self.link = root / "services/world-xmu"
        self.link.parent.mkdir()
        self.link.symlink_to(self.base / OLD)
        (root / "lock").touch()
        tools = root / "tools"
        tools.mkdir()
        for tool in "base64 cat cmp ln mkdir mktemp mv readlink realpath rm rmdir sha256sum stat".split():
            (tools / tool).symlink_to(shutil.which(tool))

    def guest(self, script, *, fail=False, busy=3):
        for guard in ("CPUQuota=3%", "Nice=19", "IOSchedulingClass=idle", tx.VM):
            self.assertIn(guard, script)
        self.assertLess(len(script), 180000)
        self.assertNotRegex(script, r"https?://|git clone|bun run|npm install")
        subprocess.run(["/bin/bash", "-n"], input=script, text=True, check=True)
        body = script.split("<<'XMU_STAGE'\n", 1)[1].rsplit("XMU_STAGE", 1)[0]
        body = body.replace("/srv/world", str(self.root)).replace("/run/lock/world-xmu-deploy",
                                                                  str(self.root / "lock"))
        body = body.replace(" < /proc/stat", " <&7")
        body = body.replace("PATH=/usr/sbin:/usr/bin:/sbin:/bin", 'PATH="$sandbox/tools"')
        rows = f"cpu 0 0 0 0 0 0 0 0\ncpu {busy} 0 0 {100-busy} 0 0 0 0\n"
        (self.root / "cpu").write_text(rows * 2)
        env = dict(sandbox=str(self.root), rev=NEW, old=OLD, sha=self.release.sha,
                   scripts=str(SCRIPTS), archive=str(self.archive), PATH=str(self.root / "tools"))
        result = subprocess.run(["/bin/bash"], cwd=self.root, input=SHIMS + body, env=env,
                                text=True, capture_output=True, timeout=30)
        self.assertEqual(result.returncode == 0, not fail, result.stdout + result.stderr)
        return result.stdout.replace(str(self.root), "/srv/world")

    def test_scope_and_limit(self):
        with self.assertRaises(ValueError):
            next(tx.TX["azure_packets"](self.archive, self.release.sha, NEW, OLD))
        for i in (-1, len(self.release.parts)):
            with self.assertRaises(ValueError):
                self.release.part(i)
        for old in (NEW, "invalid", "a" * 39 + "\n"):
            with self.assertRaises(ValueError):
                tx.Release(self.archive, NEW, old)
        self.check.write_text("0" * 64 + "  " + self.archive.name + "\n")
        with self.assertRaises(ValueError):
            tx.Release(self.archive, NEW, OLD)
        for size in (tx.TX["AZURE_LIMIT"], tx.PART * 128 + 1):
            with self.archive.open("wb") as f:
                f.truncate(size)
            with self.assertRaises(ValueError):
                tx.Release(self.archive, NEW, OLD)

    def https_release(self, data):
        self.archive.write_bytes(data)
        self.check.write_text(f"{tx.digest(data)}  {self.archive.name}\n")
        self.release = tx.Release(self.archive, NEW, OLD, from_https=True)
        self.stage = self.base / (".staged-" + self.release.sha)
        return self.release

    def test_https_size_and_transport_scope(self):
        for size in (1, tx.PART, tx.PART + 1, tx.TX["AZURE_LIMIT"], tx.PART * 128):
            with self.subTest(size=size):
                d = self.https_release(bytes(size))
                self.assertEqual(len(d.parts), (size + tx.PART - 1) // tx.PART)
                self.assertIn(".staged-" + d.sha, d.status())
                if size <= tx.TX["AZURE_LIMIT"]:
                    with self.assertRaises(ValueError):
                        tx.Release(self.archive, NEW, OLD)
                with self.assertRaises(ValueError):
                    d.part(0)
                with patch.object(tx, "dispatch") as dispatch:
                    with self.assertRaises(ValueError):
                        tx.deliver(d, self.journal, "stage")
                    dispatch.assert_not_called()
        for size in (0, tx.PART * 128 + 1):
            with self.assertRaises(ValueError):
                self.https_release(bytes(size))
        self.https_release(b"small update")
        with self.assertRaises(ValueError):
            tx.Release(self.archive, NEW, OLD, from_https="yes")
        self.archive.write_bytes(b"altered")
        with self.assertRaises(ValueError):
            tx.Release(self.archive, NEW, OLD, from_https=True)

    def test_https_cli_scope(self):
        d = self.https_release(b"small update")
        for action in ("status", "activate", "clean"):
            argv = ["stage-xmu.py", action, NEW, OLD, str(self.archive), str(self.journal), "--from-https"]
            previous = "none" if action == "activate" else None
            if previous:
                argv.extend(["--after-rollback", previous])
            with self.subTest(action=action), patch.object(sys, "argv", argv), \
                    patch.dict(os.environ, AZURE_SUBSCRIPTION_ID="sub-id",
                               AZURE_RESOURCE_GROUP="VM-WORLD-LEIKUNX_GROUP"), \
                    patch.object(tx, "local", side_effect=["sub-id", "192.0.2.1"]), \
                    patch.object(tx.socket, "gethostbyname", return_value="192.0.2.1"), \
                    patch.object(tx, "deliver") as deliver, redirect_stdout(io.StringIO()):
                tx.main()
                release = deliver.call_args.args[0]
                self.assertTrue(release.from_https)
                self.assertEqual(release.sha, d.sha)
                deliver.assert_called_once_with(release, self.journal, action, None, None,
                                                restored_previous=previous)

    def test_https_cli_rejects_invalid_combinations_before_identity_check(self):
        for action, options in (
            ("stage", ["--from-https"]),
            ("stage", ["--from-https", "--start", "1"]),
            ("status", ["--from-https", "--start", "0"]),
            ("clean", ["--from-https", "--stop", "1"]),
            ("clean", ["--from-https", "--after-rollback", "none"]),
            ("activate", ["--from-https", "--after-rollback", "short"]),
            ("activate", ["--from-ht"]),
        ):
            argv = ["stage-xmu.py", action, NEW, OLD, str(self.archive), str(self.journal), *options]
            with self.subTest(argv=argv), patch.object(sys, "argv", argv), \
                    patch.object(tx, "local") as local, redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as error:
                    tx.main()
                self.assertEqual(error.exception.code, 2)
                local.assert_not_called()

    def test_https_handoff_and_cleanup(self):
        d = self.https_release(b"x" * tx.PART + b"tail")
        with patch.dict(tx.TX, azure=lambda script: self.guest(script.read_text())), \
                patch.object(tx, "cpu"), patch.object(tx, "pins"), redirect_stdout(io.StringIO()):
            self.assertEqual(tx.deliver(d, self.journal, "status")["PARTS"], "00")
            self.stage.mkdir(mode=0o700)
            (self.stage / "0000").write_bytes(d.parts[0])
            with self.assertRaisesRegex(ValueError, "Missing parts"):
                tx.deliver(d, self.journal, "activate")
            (self.stage / "0001").write_bytes(b"wrong")
            with self.assertRaisesRegex(ValueError, "corrupt staging"):
                tx.deliver(d, self.journal, "activate")
            (self.stage / "0001").write_bytes(d.parts[1])
            self.assertEqual(tx.deliver(d, self.journal, "status")["PARTS"], "11")
            self.guest(d.activate()[0], fail=True, busy=70)
            self.assertEqual(self.link.readlink(), self.base / OLD)
            tx.deliver(d, self.journal, "activate")
            info = tx.deliver(d, self.journal, "status")
            self.assertEqual(info["RECEIPT"], d.sha)
            self.assertEqual(info["CURRENT"], tx.BASE + "/" + NEW)
            self.assertEqual(info["PREVIOUS"], tx.BASE + "/" + OLD)
            self.assertEqual(info["PARTS"], "11")
            with self.assertRaisesRegex(ValueError, "Unexpected live release"):
                tx.deliver(d, self.journal, "activate")
            tx.deliver(d, self.journal, "clean")
            self.assertFalse(self.stage.exists())
            self.assertEqual(tx.deliver(d, self.journal, "status")["PARTS"], "00")
            self.assertTrue(all(json.loads(line)["transport"] == "https"
                                for line in self.journal.read_text().splitlines()))

    def test_https_refuses_other_transport_even_if_dangling(self):
        d = self.https_release(b"small")
        other = self.base / (".transfer-" + d.sha)
        other.mkdir(mode=0o700)
        self.guest(d.status(), fail=True)
        self.stage.mkdir(mode=0o700)
        part = self.stage / "0000"
        part.write_bytes(d.parts[0])
        self.guest(d.status(), fail=True)
        self.guest(d.activate()[0], fail=True)
        self.assertEqual(self.link.readlink(), self.base / OLD)
        other.rmdir()
        self.guest(d.activate()[0])
        other.symlink_to(self.root / "missing")
        self.guest(d.clean()[0], fail=True)
        self.assertEqual(part.read_bytes(), b"small")
        self.assertTrue(other.is_symlink())

    def test_largest_allowed(self):
        self.archive.write_bytes(self.data[:tx.PART * 16] * 8)
        self.check.write_text(f"{tx.digest(self.archive.read_bytes())}  {self.archive.name}\n")
        d = tx.Release(self.archive, NEW, OLD)
        self.assertEqual(len(d.parts), 128)
        for script in [d.status(), d.part(127)[0], d.activate()[0], d.clean()[0]]:
            self.assertLess(len(script), 180000)
            subprocess.run(["bash", "-n"], input=script, text=True, check=True)
        data = b"".join(base64.b64decode(re.search(r"<<'XMU_BYTES'\n(.*?)XMU_BYTES\n",
                                                   d.part(i)[0], re.S)[1]) for i in range(128))
        self.assertEqual(data, self.archive.read_bytes())

    def test_interrupt_and_reconcile(self):
        d = self.release
        out = self.guest(d.status())
        self.assertEqual(d.parse(out)["PARTS"], "0" * 17)
        lock = self.root / "lock"
        lock.unlink()
        self.assertEqual(d.parse(self.guest(d.status()))["LOCK"], "absent")
        lock.symlink_to(self.archive)
        self.assertEqual(d.parse(self.guest(d.status()))["LOCK"], "busy")
        lock.unlink()
        lock.touch()
        for broken in (out[8:], out[:-5], out.replace("000", "00"), out + out):
            with self.assertRaises(ValueError):
                d.parse(broken)
        self.guest(d.part(0)[0], fail=True, busy=70)
        self.assertFalse(self.stage.exists())
        self.guest(d.part(0)[0])
        self.guest(d.part(0)[0])
        self.guest(d.activate()[0], fail=True)
        part = self.stage / "0000"
        part.write_bytes(b"wrong")
        self.assertEqual(d.parse(self.guest(d.status()))["PARTS"], "X" + "0" * 16)
        self.guest(d.part(0)[0], fail=True)
        part.unlink()
        part.symlink_to(self.archive)
        self.guest(d.activate()[0], fail=True)
        self.guest(d.part(0)[0], fail=True)
        part.unlink()
        self.guest(d.part(3)[0])
        self.assertEqual(self.link.readlink(), self.base / OLD)

        def fake_azure(script):
            reply = self.guest(script.read_text())
            if "RELEASE_OK" in reply:
                raise TimeoutError("Reply lost")
            return reply

        with patch.dict(tx.TX, azure=fake_azure), patch.object(tx, "pins") as pins, \
                patch.object(tx, "cpu"), redirect_stdout(io.StringIO()):
            tx.deliver(d, self.journal, "stage", 2, 6)
            self.assertEqual(pins.call_count, 3)
            self.assertEqual(tx.deliver(d, self.journal, "status")["PARTS"], "001111" + "0" * 11)
            with self.assertRaises(ValueError):
                tx.deliver(d, self.journal, "activate")
            tx.deliver(d, self.journal, "stage")
            self.guest(d.activate()[0], fail=True, busy=93)
            self.guest(d.clean()[0], fail=True)
            with self.assertRaises(TimeoutError):
                tx.deliver(d, self.journal, "activate")
            logs = [json.loads(s) for s in self.journal.read_text().splitlines()]
            self.assertEqual(logs[-1]["state"], "uncertain")
            info = tx.deliver(d, self.journal, "status")
            self.assertEqual(info["CURRENT"], tx.BASE + "/" + NEW)
            self.assertEqual(info["PREVIOUS"], tx.BASE + "/" + OLD)
            self.assertEqual(info["RECEIPT"], d.sha)
            with self.assertRaises(ValueError):
                tx.deliver(d, self.journal, "activate")
            # Simulate automated restoration after a failed switch. The old
            # server has both restored links, the new receipt remains on disk.
            self.link.unlink()
            self.link.symlink_to(self.base / OLD)
            self.link.with_name("world-xmu-previous").unlink()
            with self.assertRaises(ValueError):
                tx.deliver(d, self.journal, "activate")
            with self.assertRaises(ValueError):
                tx.deliver(d, self.journal, "activate", restored_previous=OLD)
            with self.assertRaises(ValueError):
                tx.deliver(d, self.journal, "stage", restored_previous="none")
            with patch.dict(tx.TX, azure=lambda script: self.guest(script.read_text())):
                tx.deliver(d, self.journal, "activate", restored_previous="none")
            part.unlink()  # Interrupted cleanup.
            tx.deliver(d, self.journal, "clean")
            self.assertFalse(self.stage.exists())
            self.assertEqual(self.link.readlink(), self.base / NEW)
            tx.deliver(d, self.journal, "clean")
            self.guest(d.part(4)[0], fail=True)

    def test_cpu_history(self):
        def sample(age=120, avg=2, peak=3):
            at = datetime.now(timezone.utc) - timedelta(seconds=age)
            return dict(timeStamp=at.isoformat(), average=avg, maximum=peak)
        with patch.dict(os.environ, AZURE_SUBSCRIPTION_ID="test", AZURE_RESOURCE_GROUP="test"), \
                patch.object(tx, "local") as metrics, redirect_stdout(io.StringIO()):
            for bad in ([], [sample()], [sample(700)] * 3, [sample(peak=30)] * 3,
                        [sample(avg=9)] * 3, [sample(avg=None)] * 3):
                metrics.return_value = json.dumps(bad)
                with self.assertRaises(ValueError):
                    tx.cpu()
            metrics.return_value = json.dumps([sample()] * 3)
            tx.cpu()

    def test_journal_and_unconfirmed_operation(self):
        d = self.release
        with patch.dict(tx.TX, azure=lambda _: "Enable succeeded"), redirect_stdout(io.StringIO()):
            for op, parts in (("status", (d.status(), [])), ("part-0", d.part(0))):
                with self.assertRaises(ValueError):
                    tx.dispatch(d, self.journal, op, *parts)
        self.assertEqual([json.loads(s)["state"] for s in self.journal.read_text().splitlines()],
                         ["in_flight", "uncertain"] * 2)
        self.journal.chmod(0o644)
        with self.assertRaises(ValueError):
            tx.record(self.journal, d, "part-0", "in_flight")


if __name__ == "__main__":
    unittest.main()
