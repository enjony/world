#!/usr/bin/env python3
"""Validate the selected city's release before using the shared locked installer."""
from datetime import datetime, timezone
import base64
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import zlib

spec = importlib.util.spec_from_file_location("installer", Path(__file__).with_name("receive-zhangzhou.py"))
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)
core, require, CLIENT = installer.core, installer.require, installer.CLIENT
PORTS = {"world-suzhou": 3032, "world-changsha": 3030, "world-xmu-malaysia": 3026, "world-xmu-xiangan": 3023}
ASSET = re.compile(CLIENT + r"assets/[\w-]+-([\w-]{8})\.(?:js|css|glb|bin)(?:\.gz|\.br)?", re.ASCII)


class City:
    def __init__(self, name):
        require(name in PORTS, "Unknown city")
        self.name = name
        self.host = name + ".leikunx.com"
        self.malaysia = name == "world-xmu-malaysia"
        self.campus = name in ("world-xmu-malaysia", "world-xmu-xiangan")
        self.asset = installer.ASSET if self.campus else ASSET
        self.pages = ("index.html", "whitebox.html", "sandbox.html") if self.malaysia else ("index.html", "white.html")
        if name == "world-xmu-xiangan":
            self.pages = ("index.html",)
        self.required = {
            "release/package.json", "release/version.json", "release/source-code/backend-service/index.ts",
            "deploy/activate-" + name + ".sh", "deploy/reload-city.sh", "deploy/" + self.host,
            "deploy/" + name + ".service",
            *(CLIENT + leaf for leaf in (*self.pages, "favicon.svg", "robots.txt", "sitemap.xml")),
        }

    def allowed(self, path):
        return path in self.required or path in (core.MANIFEST, core.REUSE) or self.asset.fullmatch(path) is not None

    def validate(self, stage, digests, revision, epoch):
        names = digests.keys()
        require(self.required <= names, "Incomplete city release")
        version = json.loads((stage / "release/version.json").read_bytes())
        require(version == {
            "version": revision[:12], "commitId": revision,
            "githubLink": "https://github.com/leikunx/world/commit/" + revision,
            "buildTime": datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "timestampSource": "git-commit",
        }, "Unexpected version metadata")
        require(json.loads((stage / "release/package.json").read_bytes())["name"] == self.name,
                "Wrong service")
        root = "/srv/world/services/" + self.name
        port = str(PORTS[self.name])
        site = (stage / "deploy" / self.host).read_text(encoding="utf-8")
        unit = (stage / "deploy" / (self.name + ".service")).read_text(encoding="utf-8")
        require("server_name " + self.host + ";" in site and "root " + root + "/dist/client;" in site
                and "proxy_pass http://127.0.0.1:" + port + ";" in site
                and "WorkingDirectory=" + root + "\n" in unit and "Environment=PORT=" + port + "\n" in unit,
                "Wrong site or unit")
        client = stage / CLIENT
        origin = "https://" + self.host + "/"
        require(origin in (client / "sitemap.xml").read_text(encoding="utf-8")
                and origin + "sitemap.xml" in (client / "robots.txt").read_text(encoding="utf-8"),
                "Wrong site origin")
        for page in self.pages:
            html = (client / page).read_text(encoding="utf-8")
            if page == "index.html" or self.malaysia:
                suffix = {"index.html": "", "whitebox.html": "sky-view", "sandbox.html": "sky-view?mode=sandbox"}
                require(f'<link rel="canonical" href="{origin}{suffix[page]}"' in html, "Wrong canonical origin")
            require(re.search(r'<script\s[^>]*src="/assets/[^"]+\.js"', html), "Missing client entry")
            for ref in re.findall(r"""(?:src|href)=["']/(assets/[^"'?#]+)["']""", html):
                require(CLIENT + ref in names, "Missing asset: " + ref)
        for path in names:
            if not path.startswith(CLIENT + "assets/"):
                continue
            base = re.sub(r"\.(br|gz)$", "", path)
            if not base.endswith(".webp"):
                require({base, base + ".br", base + ".gz"} <= names, "Missing encoding: " + base)
            if path.endswith((".bin", ".glb", ".webp")):
                checksum = digests[path]
                if self.campus:
                    checksum = base64.urlsafe_b64encode(bytes.fromhex(checksum)).decode("ascii")
                limit = 99_499 if self.campus else 96_000
                require(checksum.startswith(self.asset.fullmatch(path)[1])
                        and (stage / path).stat().st_size <= limit, "Incorrect resource: " + path)

    def unpack(self, archive, stage, revision, old=None):
        def accepts(path):
            if path == core.REUSE:
                # The installer pins the active link and commit. Also bind the
                # baseline to this service before restoring any matching bytes.
                require(old is not None, "Delta needs the current release")
                core.trusted(old, directory=True)
                package = old / "package.json"
                core.trusted(package)
                require(json.loads(package.read_bytes())["name"] == self.name, "Wrong previous service")
            return self.allowed(path)

        return core.unpack(archive, stage, revision, old, accepts=accepts, check=self.validate)

    def receive(self, path, checksum, revision, expected):
        installer.receive(path, checksum, revision, expected, service=self.name, extract=self.unpack)


if __name__ == "__main__":
    if len(sys.argv) != 6 or os.geteuid() != 0:
        sys.exit("Run as root: receive-city.py /path/archive.tar.gz sha256 commit expected-current|none city")
    os.umask(0o022)
    try:
        City(sys.argv[5]).receive(Path(sys.argv[1]), *sys.argv[2:5])
    except (OSError, ValueError, KeyError, TypeError, EOFError, zlib.error, tarfile.TarError,
            subprocess.CalledProcessError) as error:
        sys.exit(f"City release rejected: {error}")
