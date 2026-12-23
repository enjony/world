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
import tarfile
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


def plan(data, streams=4, runs=1, probe=False, site=None, service=TX["SERVICE"]):
    return TX["prepare"](data, streams, runs, "probe" if probe else "stage",
                         ("b" if probe else "a") * 40, "b" * 40,
                         ("b" if service == TX["SIMING"] else "c") * 40, SHA(site or b"site"), service)


def transfer_ok(job):
    return "TRANSFER_OK " + job["service"] + " " + job["id"]


def consume(state, key, payload):
    claim = state.claim("Bearer " + key, str(len(payload)))
    assert claim
    return state.receive(claim, io.BytesIO(payload))


class Checks(unittest.TestCase):
    def test_inventory_and_sender_agree_on_sites_layout_and_receiver_limits(self):
        inventory = json.loads((TX["ROOT"] / "nginx-routing/production.json").read_bytes())
        self.assertEqual(set(RX["SERVICES"]), set(inventory["services"]))
        self.assertEqual(RX["TRANSFER_SERVICES"], TX["OLD"]["SERVICES"])
        data = os.urandom(RX["BLOCK"] + 7)
        for service in RX["SERVICES"]:
            with self.subTest(service=service), tempfile.TemporaryDirectory() as tmp, \
                    tempfile.TemporaryFile() as f:
                target = RX["Target"](service)
                self.assertEqual(target.host, inventory["services"][service]["hostname"])
                self.assertEqual(target.base, Path("/srv/world/releases") / service)
                site = TX["ROOT"] / "nginx-routing/nginx/sites-available" / target.host
                self.assertEqual(TX["reviewed_site"](target), SHA(site.read_bytes()))
                job, _ = plan(data, site=site.read_bytes(), service=service)
                request = TX["guest_script"](job)
                siming = service == "world-xmu"
                self.assertIn("CPUQuota=3%" if siming else "CPUQuota=10%", request)
                self.assertIn("Nice=19", request)
                self.assertIn("IOSchedulingClass=idle", request)
                root = Path(tmp)
                archive = root / f"{service}-{job['revision']}.tar.gz"
                archive.write_bytes(data)
                archive.with_name(archive.name + ".sha256").write_text(f"{SHA(data)}  {archive.name}\n")
                if siming:
                    official = TX["XMU"]["Release"](archive, job["revision"], job["previous"], from_https=True)
                else:
                    official = TX["OLD"]["Delivery"](archive, job["revision"], job["previous"],
                                                        job["siming"], service)
                f.write(data)
                f.flush()
                other = root / ((".transfer-" if siming else ".staged-") + job["digest"])
                other.symlink_to(root / "absent")
                with self.assertRaisesRegex(ValueError, "Reconcile"):
                    RX["stage"](f.fileno(), job, root)
                other.unlink()
                RX["stage"](f.fileno(), job, root)
                path = root / (target.prefix + job["digest"])
                self.assertIn(str(target.base), official.status())
                self.assertIn(path.name, official.status())
                self.assertEqual([p.read_bytes() for p in sorted(path.iterdir())], official.parts)

    def test_refuses_unregistered_target_conflicting_pins_and_cross_service_receipt(self):
        job, _ = plan(b"abcdefgh", service="world-suzhou")
        for name in ("", "../world-suzhou", "world-suzhou.leikunx.com", "world-issues",
                     "xmu-xiangan", "world-xmu"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                TX["guest_script"]({**job, "service": name})
        for extra in [dict(host="world-issues.leikunx.com"), dict(path="/tmp"), dict(quota=100),
                      dict(size=True), dict(size=RX["MAX_BYTES"] + 1)]:
            with self.assertRaises(ValueError):
                TX["guest_script"]({**job, **extra})
        reply = "\n".join(("ROUTE_RESTORED " + job["site"], "STAGED " + job["digest"],
                           "UPLOAD_VERIFIED " + job["digest"] + " 1", transfer_ok(job)))
        TX["confirm"](reply, job)
        for unexpected in (reply.replace("world-suzhou", "world-changsha"),
                           reply.replace(job["id"], "0" * 24), reply + "\n" + transfer_ok(job)):
            with self.assertRaises(ValueError):
                TX["confirm"](unexpected, job)

    def test_separate_tool_and_release_require_matching_clean_checkouts(self):
        target = RX["Target"]("world-suzhou")
        root = TX["ROOT"]
        with tempfile.TemporaryDirectory() as tmp:
            checkout = Path(tmp).resolve()
            dirty = set()
            def local(*args):
                self.assertEqual(args[:2], ("git", "-C"))
                if args[3] == "rev-parse":
                    return args[2]
                self.assertEqual(args[3], "status")
                return "modified" if Path(args[2]) in dirty else ""
            with patch.dict(TX["OLD"], local=local), \
                    patch.dict(TX["check_checkout"].__globals__, reviewed_site=lambda *_: "site"):
                self.assertEqual(TX["check_checkout"](checkout, target), "site")
                for directory in (root, checkout):
                    dirty.add(directory)
                    with self.assertRaisesRegex(ValueError, "clean"):
                        TX["check_checkout"](checkout, target)
                    dirty.clear()
            with patch.dict(TX["OLD"], local=local), \
                    patch.dict(TX["check_checkout"].__globals__, reviewed_site=lambda _, folder=root: str(folder)):
                with self.assertRaisesRegex(ValueError, "disagree"):
                    TX["check_checkout"](checkout, target)

    def test_selected_service_controls_load_threshold_and_release_pin(self):
        for name in RX["SERVICES"]:
            job, _ = plan(b"abcde", service=name)
            calls = []
            checkout = Path("/verified-release")
            def pins(revision, previous, siming, service, **kwargs):
                calls.append((revision, previous, siming, service, kwargs["checkout"]))
            with patch.dict(TX["OLD"], check_pins=pins, local=lambda *_: "",
                            cpu=lambda: calls.append("city")), \
                    patch.dict(TX["XMU"], cpu=lambda: calls.append("siming")):
                TX["healthy"](job, checkout)
            self.assertEqual(calls, [(job["revision"], job["previous"], job["siming"], name, checkout),
                                     "siming" if name == "world-xmu" else "city"])

    def test_renamed_archive_cannot_cross_service_or_revision(self):
        service = "world-suzhou"
        revision = "a" * 40
        with tempfile.TemporaryDirectory() as folder:
            archive = Path(folder) / f"{service}-{revision}.tar.gz"
            args = (archive, service, revision, "b" * 40, "c" * 40)
            for name, pin in [(service, revision), (service, "b" * 40), ("world-changsha", revision)]:
                with tarfile.open(archive, "w:gz") as out:
                    for key, obj in [("package", {"name": name}), ("version", {"commitId": pin})]:
                        data = json.dumps(obj).encode()
                        item = tarfile.TarInfo("release/" + key + ".json")
                        item.size = len(data)
                        out.addfile(item, io.BytesIO(data))
                digest = SHA(archive.read_bytes())
                archive.with_name(archive.name + ".sha256").write_text(f"{digest}  {archive.name}\n")
                if name == service and pin == revision:
                    self.assertEqual(TX["reviewed_archive"](*args), archive.read_bytes())
                else:
                    with self.assertRaisesRegex(ValueError, "Wrong archive"):
                        TX["reviewed_archive"](*args)

    def test_guest_requires_matching_service_link_site_receipt_and_active_release(self):
        job, _ = plan(b"abcdefgh", service="world-suzhou")
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            sites, links, releases = (root / name for name in ("sites", "links", "releases"))
            sites.mkdir()
            links.mkdir()
            for service, pin in [(job["service"], job["previous"]), ("world-xmu", job["siming"])]:
                release = releases / service / pin
                release.mkdir(parents=True)
                (release / "version.json").write_text(json.dumps({"commitId": pin}))
                (links / service).symlink_to(release)
            host = job["service"] + ".leikunx.com"
            receipt = releases / job["service"] / ".deploy" / job["previous"]
            receipt.mkdir(parents=True)
            (receipt / "archive.sha256").write_text("d" * 64 + "\n")
            (receipt / host).write_bytes(b"site")
            (sites / host).write_bytes(b"site")
            with patch.dict(RX["pins"].__globals__, RELEASES=releases, LINKS=links, SITES=sites,
                            command=lambda *_: None):
                RX["pins"](job)
                with self.assertRaises(ValueError):
                    RX["pins"]({**job, "previous": "e" * 40})
                (sites / host).write_bytes(b"changed")
                with self.assertRaisesRegex(ValueError, "differs"):
                    RX["pins"](job)
                (sites / host).write_bytes(b"site")
                (receipt / "archive.sha256").write_text("incomplete")
                with self.assertRaisesRegex(ValueError, "receipt"):
                    RX["pins"](job)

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
        TX["confirm"]("\n".join((restored, verified, staged, transfer_ok(job))), job)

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

    def test_stage_requires_two_distinct_matching_benchmarks(self):
        stage, _ = plan(b"abcd", service="world-suzhou")
        with tempfile.TemporaryDirectory() as folder, redirect_stdout(io.StringIO()):
            logs = [Path(folder) / name for name in ("one", "two")]
            for path in logs:
                job, _ = plan(os.urandom(SIZE), 4, 5, True, service="world-suzhou")
                TX["record"](path, job, "in_flight")
                TX["record"](path, job, "ready")
                receipts = []
                for i in range(5):
                    row = dict(trial=i + 1, streams=4, bytes=SIZE, sha256=job["digest"],
                               seconds=i + 1, withinLimit=True)
                    TX["record"](path, job, "receipt", receipt=row)
                    receipts.append(row)
                TX["record"](path, job, "confirmed", **TX["summary"](job, receipts))
            TX["check_probes"](logs, stage)
            for bad in ([logs[0]], [logs[0], logs[0]]):
                with self.assertRaises(ValueError):
                    TX["check_probes"](bad, stage)
            for key, value in [("service", "world-changsha"), ("site", "0" * 64),
                               ("tickets", [["x", "y"]]), ("previous", "e" * 40)]:
                with self.assertRaises(ValueError):
                    TX["check_probes"](logs, {**stage, key: value})
            original = logs[1].read_text()
            for changed in [original.replace("confirmed", "uncertain"),
                            original.replace('"seconds": 1', '"seconds": 11'),
                            original.replace('"withinLimit": true', '"withinLimit": false')]:
                logs[1].write_text(changed)
                with self.assertRaises(ValueError):
                    TX["check_probes"](logs, stage)
            logs[1].write_text(original)
            logs[1].chmod(0o644)
            with self.assertRaises(ValueError):
                TX["check_probes"](logs, stage)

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
        response = f"UPLOAD_VERIFIED {job['digest']} 1\nSTAGED {job['digest']}\n{transfer_ok(job)}\n"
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
                    patch.dict(TX["deliver"].__globals__, healthy=lambda *_: None,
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
