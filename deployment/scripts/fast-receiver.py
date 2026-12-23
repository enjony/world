"""One short-lived, pre-authorized World upload. No deployment or public listener."""
import contextlib
import fcntl
import grp
import hashlib
from http.server import BaseHTTPRequestHandler
import json
import os
from pathlib import Path
import pwd
import re
import signal
import socket
import socketserver
import stat
import subprocess
import sys
import tempfile
import threading
import time

# This file is sent alone to the VM. Never accept paths, hostnames, CPU
# settings or receiver names from an HTTP request or the control envelope.
TRANSFER_SERVICES = ("world-xmu-zhangzhou", "world-suzhou", "world-changsha",
                     "world-xmu-malaysia", "world-xmu-xiangan")
SIMING = "world-xmu"
SERVICES = (*TRANSFER_SERVICES, SIMING)
RELEASES = Path("/srv/world/releases")
LINKS = Path("/srv/world/services")
SITES = Path("/etc/nginx/sites-available")
LOCK = "/run/lock/world-xmu-deploy"
BLOCK = 128 * 1024
MAX_BYTES = 16 * 1024 * 1024
TTL = 180


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


class Target:
    """Map the approved service to the existing receiver's private layout."""
    def __init__(self, name):
        require(name in SERVICES, "No verified staging protocol for this service")
        self.name = name
        self.host = name + ".leikunx.com"
        self.base = RELEASES / name
        self.site = SITES / self.host
        self.quota = 3 if name == SIMING else 10
        self.prefix = ".staged-" if name == SIMING else ".transfer-"


def cpu():
    def counters():
        with open("/proc/stat") as f:
            fields = f.readline().split()
        require(fields[0] == "cpu", "CPU data unavailable")
        busy = sum(int(fields[i]) for i in (1, 2, 3, 6, 7, 8))
        return busy, busy + int(fields[4]) + int(fields[5])

    a, b = counters()
    time.sleep(1)
    c, d = counters()
    require(d > b and c >= a, "CPU data unavailable")
    busy = (c - a) * 100 / (d - b)
    print(f"VM_CPU {busy:.2f}%", flush=True)
    require(busy < 70, "CPU guard")


def validate(spec):
    require(set(spec) == {"service", "action", "revision", "previous", "siming", "site",
                          "id", "size", "digest", "tickets"}, "Unexpected transfer fields")
    target = Target(spec["service"])
    if target.name == SIMING:
        require(spec["previous"] == spec["siming"], "Conflicting Siming pins")
    require(re.fullmatch("[a-f0-9]{24}", spec["id"]), "Unexpected transfer ID")
    for key in ("previous", "siming", "revision"):
        require(re.fullmatch("[a-f0-9]{40}", spec[key]), "Invalid Git pin")
    for key in ("digest", "site"):
        require(re.fullmatch("[a-f0-9]{64}", spec[key]), "Invalid digest")
    require(type(spec["size"]) is int and 0 < spec["size"] <= MAX_BYTES, "Invalid object size")
    require(spec["action"] in ("probe", "stage"), "Unknown request")
    tries = spec["tickets"]
    if spec["action"] == "stage":
        require(len(tries) == 1 and spec["previous"] != spec["revision"], "Stage once")
    else:
        require(spec["revision"] == spec["previous"], "Probe must pin the current release")
        require(spec["size"] == 10 * 1024 * 1024 and 1 <= len(tries) <= 8, "Probe bound")
    seen = set()
    for row in tries:
        require(1 <= len(row) <= 8 and len(row) <= spec["size"], "Invalid stream count")
        for item in row:
            require(re.fullmatch("[a-f0-9]{64}", item) and item not in seen, "Invalid ticket")
            seen.add(item)
    return target


def verify_file(fd, spec):
    require(os.fstat(fd).st_size == spec["size"], "Wrong stored length")
    hasher = hashlib.sha256()
    for i in range(0, spec["size"], BLOCK):
        hasher.update(os.pread(fd, BLOCK, i))
    require(hasher.hexdigest() == spec["digest"], "Whole-file SHA-256 mismatch")


class Upload:
    """Tickets are hash commitments. No request supplies a path, offset or expected SHA."""
    def __init__(self, spec, fd, guard=cpu):
        validate(spec)
        self.spec, self.fd, self.guard = spec, fd, guard
        self.lock = threading.Lock()
        self.stop = threading.Event()
        self.expiry = time.monotonic() + TTL
        self.ticket = {v: (j, i) for j, row in enumerate(spec["tickets"])
                       for i, v in enumerate(row)}
        self.trial = 0
        self.completed = 0
        self.passed = False

    def claim(self, header, length):
        if not re.fullmatch("Bearer [a-f0-9]{64}", header):
            return None
        key = sha(header[7:].encode("ascii"))
        with self.lock:
            if self.stop.is_set() or time.monotonic() >= self.expiry:
                return None
            pos = self.ticket.get(key)
            if pos is None or pos[0] != self.trial:
                return None
            trial, i = pos
            n = len(self.spec["tickets"][trial])
            start = self.spec["size"] * i // n
            size = self.spec["size"] * (i + 1) // n - start
            if length != str(size):
                return None
            del self.ticket[key]
            return trial, i, start, size

    def receive(self, part, stream):
        trial, index, offset, size = part
        self.guard()
        digest = hashlib.sha256()
        left = size
        while left:
            require(time.monotonic() < self.expiry and not self.stop.is_set(), "Expired")
            data = stream.read(min(BLOCK, left))
            require(data and os.pwrite(self.fd, data, offset) == len(data), "Short write")
            digest.update(data)
            offset += len(data)
            left -= len(data)
        result = {"trial": trial, "index": index, "bytes": size, "piece": digest.hexdigest()}
        with self.lock:
            self.completed += 1
            if self.completed == len(self.spec["tickets"][trial]):
                os.fsync(self.fd)
                verify_file(self.fd, self.spec)
                require(time.monotonic() < self.expiry, "Expired")
                result.update(objectBytes=self.spec["size"], sha256=self.spec["digest"])
                self.trial += 1
                self.completed = 0
                if self.trial == len(self.spec["tickets"]):
                    self.passed = True
                else:
                    os.ftruncate(self.fd, 0)
        return result


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(13)

    def do_HEAD(self):
        self.send_response(204)
        self.send_header("X-World-Upload", self.server.upload.spec["id"])
        self.end_headers()

    def do_PUT(self):
        state = self.server.upload
        if (self.path != "/" or self.headers.get("Transfer-Encoding") or
                len(self.headers.get_all("Content-Length", [])) != 1 or
                len(self.headers.get_all("Authorization", [])) != 1):
            return self.send_error(400)
        claim = state.claim(self.headers.get("Authorization"), self.headers.get("Content-Length"))
        if claim is None:
            return self.send_error(403)
        try:
            body = json.dumps(state.receive(claim, self.rfile)).encode("ascii")
            self.send_response(201)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            self.wfile.flush()
        except Exception:
            state.stop.set()
            self.send_error(422)
        finally:
            if state.passed:
                state.stop.set()


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    request_queue_size = 16
    daemon_threads = False

    def __init__(self, path, upload):
        self.slots = threading.BoundedSemaphore(10)
        self.upload = upload
        super().__init__(str(path), Handler)

    def process_request(self, request, address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        super().process_request(request, address)

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()

    def handle_error(self, request, address):
        self.upload.stop.set()

    def run(self):
        self.timeout = .15
        with self:
            while not self.upload.stop.is_set() and time.monotonic() < self.upload.expiry:
                self.handle_request()
        require(self.upload.passed, "No complete verified receipt")


def location(spec, unix):
    validate(spec)
    require(re.fullmatch(r"/[A-Za-z0-9_./-]+", str(unix)), "Unsafe socket path")
    bound = max((spec["size"] + len(row) - 1) // len(row) for row in spec["tickets"])
    return f"""
    location = /_world-transfer/{spec['id']} {{
        if ($request_method !~ ^(HEAD|PUT)$) {{ return 404; }}
        client_max_body_size {bound};
        client_body_timeout 13s;
        access_log off;
        add_header Cache-Control no-store always;
        proxy_pass http://unix:{unix}:/;
        proxy_http_version 1.1;
        proxy_pass_request_headers off;
        proxy_set_header Host localhost;
        proxy_set_header Connection close;
        proxy_set_header Authorization $http_authorization;
        proxy_set_header Content-Length $content_length;
        proxy_request_buffering off;
        proxy_buffering off;
        proxy_next_upstream off;
        proxy_connect_timeout 2s;
        proxy_read_timeout 16s;
        proxy_send_timeout 16s;
    }}
""".encode("ascii")


def command(*args, timeout=12):
    return subprocess.run(args, check=True, text=True, capture_output=True, timeout=timeout).stdout


def reload_site():
    command("nginx", "-t")
    command("systemctl", "reload", "nginx")


def stable(check, deadline):
    # Old workers can still accept a fresh socket briefly after graceful reload.
    hits = 0
    while time.monotonic() < deadline:
        hits = hits + 1 if check() else 0
        if hits == 3:
            return
        time.sleep(.2)
    raise RuntimeError("Nginx state unconfirmed")


def observe(spec, enabled):
    host = Target(spec["service"]).host
    url = f"https://{host}/_world-transfer/{spec['id']}"
    def correct():
        text = command("curl", "-qsS", "--noproxy", "*", "--resolve", host + ":443:127.0.0.1",
                       "--max-time", "3", "-I", url)
        status = text.splitlines()[0].split()[1]
        if enabled:
            return status == "204" and "x-world-upload: " + spec["id"] in text.lower()
        return status == "404"
    stable(correct, time.monotonic() + 10)


@contextlib.contextmanager
def temporary_route(site, spec, unix, reload_fn=reload_site, observe_fn=observe):
    """Restore the original inode as soon as the new Nginx workers have loaded."""
    original = site.read_bytes()
    marker = b"    location ^~ /api/ {"
    require(sha(original) == spec["site"] and original.count(marker) == 1, "Unreviewed site")
    require(b"/_world-transfer/" not in original, "Unexpected transfer block")
    edited = original.replace(marker, location(spec, unix) + marker)
    meta = site.lstat()
    require(stat.S_ISREG(meta.st_mode) and meta.st_nlink == 1 and
            meta.st_uid == os.geteuid() and not meta.st_mode & 0o022, "Unsafe site")
    with tempfile.TemporaryDirectory(dir=site.parent, prefix=".world-install-") as folder:
        before, after = Path(folder) / "previous", Path(folder) / "candidate"
        after.write_bytes(edited)
        os.chown(after, meta.st_uid, meta.st_gid)
        os.chmod(after, stat.S_IMODE(meta.st_mode))
        os.link(site, before)
        require(os.path.samestat(meta, before.lstat()), "Site changed")
        os.replace(after, site)
        try:
            try:
                reload_fn()
                observe_fn(spec, True)
            finally:
                require(site.read_bytes() == edited, "Site changed concurrently, check manually")
                os.replace(before, site)
            yield
        finally:
            require(sha(site.read_bytes()) == spec["site"], "Review live configuration")
            reload_fn()
            observe_fn(spec, False)
            print("ROUTE_RESTORED", spec["site"], flush=True)


def vacant(base, digest):
    for prefix in (".transfer-", ".staged-"):
        require(not os.path.lexists(base / (prefix + digest)), "Reconcile the existing stage before retrying")


def stage(fd, spec, base):
    """Atomic, offline-only handoff to the existing status and activation commands."""
    require(spec["action"] == "stage", "Probe cannot stage a release")
    verify_file(fd, spec)
    target = base / (validate(spec).prefix + spec["digest"])
    vacant(base, spec["digest"])
    with tempfile.TemporaryDirectory(dir=base, prefix=".pending-") as folder:
        for i, offset in enumerate(range(0, spec["size"], BLOCK)):
            data = os.pread(fd, BLOCK, offset)
            with (Path(folder) / f"{i:04}").open("xb") as out:
                os.fchmod(out.fileno(), 0o600)
                out.write(data)
                out.flush()
                os.fsync(out.fileno())
        vacant(base, spec["digest"])
        os.rename(folder, target)
    print("STAGED", spec["digest"], flush=True)


def pins(spec):
    target = validate(spec)
    require(LINKS.resolve(strict=True) == LINKS, "Bad service root")
    for svc, pin in {target.name: spec["previous"], SIMING: spec["siming"]}.items():
        correct = RELEASES / svc / pin
        link = LINKS / svc
        require(link.is_symlink() and link.readlink() == correct and
                link.resolve(strict=True) == correct, "Installed release moved")
        require(json.loads((correct / "version.json").read_bytes())["commitId"] == pin,
                "Installed metadata changed")
        command("systemctl", "is-active", "--quiet", svc)
    receipt = target.base / ".deploy" / spec["previous"]
    require(receipt.resolve(strict=True) == receipt and
            re.fullmatch(rb"[0-9a-f]{64}\n", (receipt / "archive.sha256").read_bytes()),
            "Missing or invalid release receipt")
    require((receipt / target.host).read_bytes() == target.site.read_bytes(),
            "Active Nginx site differs from receipt")
    require(sha(target.site.read_bytes()) == spec["site"], "Unexpected live site")
    command("systemctl", "is-active", "--quiet", "nginx")
    if spec["action"] == "stage":
        vacant(target.base, spec["digest"])
        require(not os.path.lexists(target.base / spec["revision"]) and
                not os.path.lexists(target.base / ".deploy" / spec["revision"]), "Target exists")


def serve_as_guest(srv, lock):
    """The only process that parses HTTP has no release write privilege."""
    try:
        os.close(lock)
        account = pwd.getpwnam("nobody")
        os.chdir("/")
        os.setgroups([])
        os.setgid(account.pw_gid)
        os.setuid(account.pw_uid)
        require(os.geteuid() != 0 and os.getegid() != 0, "Failed to drop privileges")
        srv.run()
    except BaseException:
        os._exit(1)
    os._exit(0)


def run(spec):
    target = validate(spec)
    require(os.geteuid() == 0 and socket.gethostname().split(".")[0] == "vm-world-leikunx",
            "Unexpected guest")
    os.umask(0o077)
    for folder in [target.base, RELEASES, SITES]:
        require(folder.resolve(strict=True) == folder and folder.is_dir() and
                folder.stat().st_uid == 0 and not folder.stat().st_mode & 0o022, "Unsafe root")
    require((Path("/etc/nginx/sites-enabled") / target.host).resolve(strict=True) == target.site,
            "Unexpected enabled site")
    with open(os.open(LOCK, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK), "r+b") as lock:
        meta = os.fstat(lock.fileno())
        require(stat.S_ISREG(meta.st_mode) and meta.st_uid == 0 and
                os.path.samestat(meta, os.lstat(LOCK)), "Invalid deployment lock")
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        pins(spec)
        cpu()
        with tempfile.TemporaryDirectory(dir="/run", prefix="world-put-") as folder, \
                tempfile.TemporaryFile(dir=target.base) as obj:
            unix = Path(folder) / "http.sock"
            group = grp.getgrnam("www-data").gr_gid
            os.chown(folder, 0, group)
            os.chmod(folder, 0o710)
            srv = Server(unix, Upload(spec, obj.fileno()))
            os.chown(unix, 0, group)
            os.chmod(unix, 0o660)
            child = os.fork()
            if not child:
                serve_as_guest(srv, lock.fileno())
            srv.server_close()
            try:
                with temporary_route(target.site, spec, unix):
                    _, status = os.waitpid(child, 0)
                    child = None
                    require(status == 0, "Upload rejected or expired")
            finally:
                if child is not None:
                    with contextlib.suppress(ProcessLookupError):
                        os.kill(child, signal.SIGTERM)
                    os.waitpid(child, 0)
            verify_file(obj.fileno(), spec)
            pins(spec)
            if spec["action"] == "stage":
                cpu()
                stage(obj.fileno(), spec, target.base)
            print("TRANSFER_OK", target.name, spec["id"], flush=True)
            print("UPLOAD_VERIFIED", spec["digest"], len(spec["tickets"]), flush=True)


if __name__ == "__main__":
    def terminate(*_):
        raise SystemExit("Terminated")

    signal.signal(signal.SIGTERM, terminate)
    run(json.loads(sys.stdin.buffer.read(16384)))
