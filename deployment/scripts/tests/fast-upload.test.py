"""Offline checks. WORLD_TEST_NGINX optionally points to a local Nginx with TLS."""
from contextlib import contextmanager, redirect_stdout
import hashlib
import http.client
import io
import json
import os
from pathlib import Path
import runpy
import socket
import ssl
import subprocess
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1]
TX = runpy.run_path(str(SCRIPTS / "send-fast.py"))
RX = TX["RX"]
SHA = TX["sha"]
NGINX = os.environ.get("WORLD_TEST_NGINX")
SIZE = 10 * 1024 * 1024


def plan(data, streams=4, runs=1, probe=False, site=None):
    return TX["prepare"](data, streams, runs, "probe" if probe else "stage",
                         ("b" if probe else "a") * 40, "b" * 40, "c" * 40, SHA(site or b"site"))


def consume(state, key, payload):
    claim = state.claim("Bearer " + key, str(len(payload)))
    assert claim
    return state.receive(claim, io.BytesIO(payload))


class Checks(unittest.TestCase):
    def test_azure_only_receives_grant_hashes(self):
        data = os.urandom(SIZE)
        job, tickets = plan(data, 8, 8, True)
        body = TX["guest_script"](job)
        self.assertLess(len(body), 131072)
        for row in tickets:
            for token in row:
                self.assertNotIn(token, body)
                self.assertIn(SHA(token.encode()), body)
        self.assertNotIn("activate-zhangzhou", body)
        subprocess.run(["bash", "-n"], input=body, text=True, check=True)
        self.assertIn("CPUQuota=10%", body)

    def test_wrong_size_unissued_replay_expiry_and_cpu_rejected(self):
        with tempfile.TemporaryFile() as f:
            job, tickets = plan(b"abcdefgh", 2)
            upload = RX["Upload"](job, f.fileno(), lambda: None)
            headers = ["Bearer " + x for x in tickets[0]]
            self.assertIsNone(upload.claim("Bearer " + "0" * 64, "4"))
            self.assertIsNone(upload.claim(headers[0], "8"))
            self.assertIsNone(upload.claim("Basic " + tickets[0][0], "4"))
            self.assertTrue(upload.claim(headers[0], "4"))
            self.assertIsNone(upload.claim(headers[0], "4"))
            upload.expiry = 0
            self.assertIsNone(upload.claim(headers[1], "4"))
            def stop():
                raise ValueError("busy")
            guarded = RX["Upload"](job, f.fileno(), stop)
            with self.assertRaisesRegex(ValueError, "busy"):
                consume(guarded, tickets[0][0], b"abcd")
            self.assertFalse(f.read())

    def test_corruption_or_short_body_does_not_commit(self):
        with tempfile.TemporaryFile() as f:
            for body in (b"ABCDE", b"123"):
                job, keys = plan(b"12345", 1)
                state = RX["Upload"](job, f.fileno(), lambda: None)
                part = state.claim("Bearer " + keys[0][0], "5")
                with self.assertRaises(ValueError):
                    state.receive(part, io.BytesIO(body))
                self.assertFalse(state.passed)

    def test_reordered_commit_matches_official_staging_including_tail(self):
        data = os.urandom(3 * 131072 + 1)
        job, keys = plan(data, 4)
        with tempfile.TemporaryDirectory() as dir_, tempfile.TemporaryFile() as f:
            state = RX["Upload"](job, f.fileno(), lambda: None)
            for i in (2, 0, 3, 1):
                chunk = data[len(data) * i // 4:len(data) * (i+1) // 4]
                out = consume(state, keys[0][i], chunk)
                self.assertEqual(out["piece"], SHA(chunk))
                self.assertEqual("sha256" in out, i == 1)
            self.assertTrue(state.passed)
            root = Path(dir_)
            RX["stage"](f.fileno(), job, root)
            target = root / (".transfer-" + SHA(data))
            self.assertEqual(0o700, target.stat().st_mode & 0o777)
            for i, offset in enumerate(range(0, len(data), 131072)):
                item = target / f"{i:04}"
                self.assertEqual(item.read_bytes(), data[offset:offset+131072])
                self.assertEqual(item.stat().st_mode & 0o777, 0o600)
            with self.assertRaises(ValueError):
                RX["stage"](f.fileno(), job, root)
            with self.assertRaises(ValueError):
                RX["stage"](f.fileno(), {**job, "action": "probe"}, root)
            self.assertEqual(b"".join(x.read_bytes() for x in sorted(target.iterdir())), data)
            archive = root / f"{TX['SERVICE']}-{job['revision']}.tar.gz"
            archive.write_bytes(data)
            archive.with_name(archive.name + ".sha256").write_text(f"{SHA(data)}  {archive.name}\n")
            official = TX["OLD"]["Delivery"](archive, job["revision"], job["previous"], job["siming"])
            self.assertEqual(TX["OLD"]["PART"], RX["BLOCK"])
            self.assertEqual([p.read_bytes() for p in sorted(target.iterdir())], official.parts)
            self.assertIn(".transfer-" + job["digest"], official.status())
            for index, part in enumerate(official.parts):
                self.assertIn(f"{SHA(part)}  {index:04}", official.status())

    def test_restores_original_before_receipt_and_on_reload_failure(self):
        original = b"    location ^~ /api/ { }"
        job, _ = plan(b"hello", 1, site=original)
        with tempfile.TemporaryDirectory() as base:
            site = Path(base) / "site"
            site.write_bytes(original)
            site.chmod(0o644)
            inode = site.stat().st_ino
            for fail in (False, True):
                seen = []
                def reload_site():
                    seen.append(site.read_bytes())
                    if len(seen) == 1 and fail:
                        raise RuntimeError("bad config")
                with self.assertRaises(RuntimeError):
                    with RX["temporary_route"](site, job, "/tmp/socket", reload_site, lambda *_: None):
                        self.assertEqual(site.read_bytes(), original)
                        raise RuntimeError("transfer interrupted")
                self.assertIn(b"proxy_request_buffering off", seen[0])
                self.assertEqual(seen[1], original)
                self.assertEqual(site.stat().st_ino, inode)
                self.assertEqual(site.read_bytes(), original)
            site.write_bytes(b"unrelated")
            with self.assertRaises(ValueError):
                with RX["temporary_route"](site, job, "/tmp/socket", reload_site, lambda *_: None):
                    self.fail("Unexpected route changed")
            self.assertEqual(site.read_bytes(), b"unrelated")

    def test_sender_rejects_missing_restoration_or_malformed_receipt(self):
        job, _ = plan(b"abc", 1)
        restored = "ROUTE_RESTORED " + job["site"]
        verified = "UPLOAD_VERIFIED " + job["digest"] + " 1"
        staged = "STAGED " + job["digest"]
        for reply in ("", restored, verified, restored + "\n" + verified,
                      "\n".join((restored, verified, staged + "0"))):
            with self.assertRaises(ValueError):
                TX["confirm"](reply, job)
        TX["confirm"]("\n".join((restored, verified, staged)), job)

    def test_slowest_upload_and_unrounded_deadline_decide_success(self):
        job, _ = plan(b"x" * SIZE, 4, 5, True)
        results = [dict(trial=i + 1, streams=4, bytes=SIZE, sha256=job["digest"],
                        seconds=t, withinLimit=True) for i, t in enumerate([1, 2, 3, 4, 10])]
        self.assertEqual(TX["summary"](job, results),
                         dict(allWithinLimit=True, meanSeconds=4.0, worstSeconds=10))
        for late in [dict(seconds=10.01), dict(seconds=10.0, withinLimit=False)]:
            trial = [*results[:-1], {**results[-1], **late}]
            self.assertFalse(TX["summary"](job, trial)["allWithinLimit"])
        for invalid in [results[:-1], results[::-1], [*results[:-1], results[0]],
                        [*results[:-1], {**results[-1], "sha256": "0" * 64}]]:
            with self.assertRaises(ValueError):
                TX["summary"](job, invalid)

    def test_private_journal_never_reuses_a_transfer_or_contains_secrets(self):
        job, keys = plan(b"12345", 1)
        with tempfile.TemporaryDirectory() as folder, redirect_stdout(io.StringIO()):
            path = Path(folder) / "tx.jsonl"
            TX["record"](path, job, "in_flight")
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            with self.assertRaises(FileExistsError):
                TX["record"](path, job, "in_flight")
            TX["record"](path, job, "uncertain")
            self.assertNotIn(keys[0][0], path.read_text())
            self.assertNotIn(job["tickets"][0][0], path.read_text())
            self.assertEqual([json.loads(row)["state"] for row in path.read_text().splitlines()],
                             ["in_flight", "uncertain"])
            path.unlink()
            with self.assertRaises(FileNotFoundError):
                TX["record"](path, job, "confirmed")

    def test_no_cloud_request_for_incomplete_or_unauthorized_cli(self):
        for args in ([], ["--temporary-https-approved", "--trials", "4"],
                     ["--temporary-https-approved", "--archive", "unapproved"]):
            cmd = ["python3", "-I", "-B", str(SCRIPTS / "send-fast.py"), "probe",
                   "b" * 40, "b" * 40, "c" * 40, "unused.jsonl", *args]
            result = subprocess.run(cmd, env={"PATH": os.environ["PATH"]}, capture_output=True)
            self.assertEqual(result.returncode, 2)
            self.assertIn(b"usage:", result.stderr)

    def test_stage_stops_on_late_receipt_or_missing_cleanup(self):
        job, keys = plan(b"sample", 1)
        response = f"UPLOAD_VERIFIED {job['digest']} 1\nSTAGED {job['digest']}\n"
        for restored in (True, False):
            sent = threading.Event()
            def azure(_):
                self.assertTrue(sent.wait(3))
                return response + ("ROUTE_RESTORED " + job["site"] if restored else "")
            def upload(*_):
                sent.set()
                return dict(trial=1, streams=1, bytes=6, sha256=job["digest"],
                            seconds=10.01, withinLimit=False)
            with tempfile.TemporaryDirectory() as folder, redirect_stdout(io.StringIO()), \
                    patch.dict(TX["OLD"]["COMMON"], azure=azure), \
                    patch.dict(TX["RX"], stable=lambda *_: None), \
                    patch.dict(TX["deliver"].__globals__, healthy=lambda _: None,
                               ready=lambda *_: next(answers), upload=upload):
                answers = iter([False, True, False])
                path = Path(folder) / "log"
                with self.assertRaisesRegex(ValueError, "10-second" if restored else "restoration"):
                    TX["deliver"](b"sample", job, keys, path)
                end = json.loads(path.read_text().splitlines()[-1])
                self.assertEqual(end["state"], "confirmed" if restored else "uncertain")
                self.assertFalse(end.get("allWithinLimit"))


@contextmanager
def local_https():
    with tempfile.TemporaryDirectory(prefix="world-local-", dir="/tmp") as d:
        p = Path(d)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        subprocess.run(["openssl", "req", "-new", "-x509", "-nodes", "-days", "1",
                        "-newkey", "rsa:2048", "-subj", "/CN=localhost",
                        "-addext", "subjectAltName=IP:127.0.0.1",
                        "-keyout", "key.pem", "-out", "test.pem"], cwd=p, check=True, capture_output=True)
        config = p / "site.conf"
        (p / "logs").mkdir()
        config.write_text(f"""worker_processes 1;
pid {p}/nginx.pid;
daemon off;
events {{ worker_connections 128; }}
http {{ access_log off;
  server {{
    listen 127.0.0.1:{port} ssl;
    ssl_certificate {p}/test.pem;
    ssl_certificate_key {p}/key.pem;
    server_name localhost;
    client_max_body_size 8k;
    location ^~ /api/ {{ return 200; }}
    location / {{ return 404; }}
  }}
}}
""")
        args = [NGINX, "-p", str(p), "-c", str(config)]
        subprocess.run(args + ["-t"], check=True, capture_output=True)
        server = subprocess.Popen(args, cwd=p)
        ctx = ssl.create_default_context(cafile=str(p / "test.pem"))
        def connect(timeout):
            return http.client.HTTPSConnection("127.0.0.1", port, context=ctx, timeout=timeout)
        def reload_site():
            subprocess.run(args + ["-t"], check=True)
            subprocess.run(args + ["-s", "reload"], check=True)
        def observe(spec, on):
            def correct():
                try:
                    return TX["ready"](spec, connect) == on
                except ConnectionRefusedError:
                    pass
                except ValueError as error:
                    # A draining old worker may briefly see the closed Unix socket.
                    # Only a real 404 confirms removal, as in the guest's observe().
                    if on or str(error) != "Unexpected readiness response 502":
                        raise
                return False
            RX["stable"](correct, time.monotonic() + 5)
        try:
            yield config, connect, reload_site, observe
        finally:
            server.terminate()
            server.wait(timeout=5)


@unittest.skipUnless(NGINX, "Set WORLD_TEST_NGINX for real TLS loopback coverage")
class Integration(unittest.TestCase):
    def test_ephemeral_tls_route_with_real_disk_receipts(self):
        data = os.urandom(SIZE)
        with local_https() as (site, connect, reload_site, observe), tempfile.TemporaryFile() as output:
            job, keys = plan(data, 4, 3, True, site.read_bytes())
            unix = site.parent / "file.sock"
            state = RX["Upload"](job, output.fileno(), lambda: time.sleep(1))
            server = RX["Server"](unix, state)
            thread = threading.Thread(target=server.run, daemon=True)
            thread.start()
            observe(job, False)
            try:
                with RX["temporary_route"](site, job, unix, reload_site, observe):
                    bad = connect(3)
                    bad.request("PUT", TX["uri"](job), body=b"invalid")
                    self.assertIn(bad.getresponse().status, (400, 403))
                    bad.close()
                    for j, tokens in enumerate(keys):
                        receipt = TX["upload"](data, job, j, tokens, connect)
                        print("LOOPBACK", json.dumps(receipt))
                        self.assertTrue(receipt["withinLimit"])
                    thread.join(4)
                    self.assertTrue(state.passed)
                    self.assertFalse(thread.is_alive())
                    self.assertEqual(hashlib.sha256(output.read()).hexdigest(), job["digest"])
            finally:
                state.stop.set()
                thread.join(4)
            self.assertFalse(TX["ready"](job, connect))


if __name__ == "__main__":
    unittest.main(verbosity=2)
