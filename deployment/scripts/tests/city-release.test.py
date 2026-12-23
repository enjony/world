"""Exercise the exact Azure payload and receivers offline for the independent services."""
import base64
import hashlib
import io
import json
from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

TESTS = Path(__file__).resolve().parent
SCRIPTS = TESTS.parent
ROOT = SCRIPTS.parents[1]
archive = runpy.run_path(str(TESTS / "receive-zhangzhou.test.py"))["archive"]
City = runpy.run_path(str(SCRIPTS / "receive-city.py"))["City"]
Delivery = runpy.run_path(str(SCRIPTS / "send-zhangzhou.py"))["Delivery"]
REVISION, SIMING = "a" * 40, "b" * 40
CITIES = ("world-suzhou", "world-changsha")
CLIENT = "release/dist/client/"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fixture(city):
    files = {path: b"fixture" for path in city.required}
    files["release/package.json"] = json.dumps({"name": city.name}).encode()
    files["release/version.json"] = json.dumps({
        "commitId": REVISION, "version": REVISION[:12],
        "githubLink": "https://github.com/leikunx/world/commit/" + REVISION,
        "timestampSource": "git-commit", "buildTime": "2027-01-15T08:00:00Z",
    }).encode()
    unit = city.name + ".service"
    files["deploy/" + unit] = (ROOT / "nginx-routing/systemd" / unit).read_bytes()
    files["deploy/" + city.host] = (ROOT / "nginx-routing/nginx/sites-available" / city.host).read_bytes()
    origin = "https://" + city.host + "/"
    files[CLIENT + "robots.txt"] = (origin + "sitemap.xml").encode()
    files[CLIENT + "sitemap.xml"] = origin.encode()
    model = b"model data"
    checksum = base64.urlsafe_b64encode(hashlib.sha256(model).digest()).decode() if city.campus else digest(model)
    part = "assets/model-" + checksum[:8] + ".glb"
    files[CLIENT + part] = model
    for entry in city.pages:
        page = entry.removesuffix(".html")
        suffix = {"whitebox": "sky-view", "sandbox": "sky-view?mode=sandbox"}.get(page, "")
        script = "assets/" + page + "-12345678.js"
        files[CLIENT + page + ".html"] = (
            f'<link rel="canonical" href="{origin}{suffix}"><script src="/{script}"></script>'
        ).encode()
        files[CLIENT + script] = f'export default "/{part}"'.encode()
    for name in list(files):
        if name.endswith((".js", ".glb")):
            files[name + ".gz"] = files[name + ".br"] = b"sidecar"
    return files


class Release(unittest.TestCase):
    def unpack(self, city, files):
        with tempfile.TemporaryDirectory() as root:
            return city.unpack(io.BytesIO(archive(files)), Path(root), REVISION)

    def test_xiangan_requires_the_single_campus_entry_and_its_own_unit(self):
        city = City("world-xmu-xiangan")
        files = fixture(city)
        self.assertEqual(city.pages, ("index.html",))
        self.assertEqual(self.unpack(city, files), {k: digest(data) for k, data in files.items()})
        with self.assertRaises(ValueError):
            self.unpack(city, {**files, CLIENT + "campus.glb": b"stale"})
        with self.assertRaises(ValueError):
            self.unpack(city, {**files, "deploy/" + city.name + ".service": b"wrong unit"})
        with self.assertRaises(ValueError):
            self.unpack(City("world-xmu-malaysia"), files)

    def test_malaysia_requires_both_modes_and_exact_resource_hashes(self):
        city = City("world-xmu-malaysia")
        files = fixture(city)
        photo = b"texture"
        key = base64.urlsafe_b64encode(hashlib.sha256(photo).digest()).decode()[:8]
        image = CLIENT + f"assets/roof-{key}.webp"
        files[image] = photo
        self.assertEqual(self.unpack(city, files), {key: digest(data) for key, data in files.items()})
        for other in CITIES:
            with self.assertRaises(ValueError):
                self.unpack(City(other), files)
        for page in ("whitebox.html", "sandbox.html"):
            with self.assertRaises(ValueError):
                self.unpack(city, {k: v for k, v in files.items() if k != CLIENT + page})
            with self.assertRaises(ValueError):
                self.unpack(city, {**files, CLIENT + page: files[CLIENT + "index.html"]})
        with self.assertRaises(ValueError):
            self.unpack(city, {**files, image: b"changed"})

    def test_target_is_explicit_and_receivers_are_disjoint(self):
        for name in ("world-xmu", "world-changsha-mingde", "../world-suzhou", ""):
            with self.assertRaises(ValueError):
                City(name)
            with self.assertRaises(ValueError):
                Delivery(None, REVISION, "none", SIMING, name)
        for name, other in (CITIES, CITIES[::-1]):
            city = City(name)
            files = fixture(city)
            self.assertEqual(self.unpack(city, files), {key: digest(data) for key, data in files.items()})
            with self.assertRaises(ValueError):
                self.unpack(City(other), files)
            part = next(key for key in files if key.endswith(".glb"))
            for key, data in [
                ("release/version.json", b"{}"),
                ("release/.env", b"private"),
                ("deploy/" + city.host, b"wrong virtual host"),
                ("deploy/" + city.name + ".service", b"wrong port"),
                (CLIENT + "favicon.svg", b"x" * 100000),
                (CLIENT + "white.html", b"no script"),
                (CLIENT + "assets/model.json", b"private"),
                (part, b"stale model"),
            ]:
                with self.subTest(name=name, key=key), self.assertRaises(ValueError):
                    self.unpack(city, {**files, key: data})
            del files[part + ".br"]
            with self.assertRaises(ValueError):
                self.unpack(city, files)

    def test_azure_requests_never_use_the_other_service(self):
        with tempfile.TemporaryDirectory() as directory:
            for name, other in (CITIES, CITIES[::-1], ("world-xmu-malaysia", "world-suzhou"),
                            ("world-xmu-xiangan", "world-xmu-malaysia")):
                pkg = Path(directory) / f"{name}-{REVISION}.tar.gz"
                data = archive(fixture(City(name)))
                pkg.write_bytes(data)
                pkg.with_name(pkg.name + ".sha256").write_text(f"{digest(data)}  {pkg.name}\n")
                with self.assertRaises(ValueError):
                    Delivery(pkg, REVISION, "none", SIMING, other)
                tx = Delivery(pkg, REVISION, "none", SIMING, name)
                batch, _ = tx.batch(0, 1)
                activate = tx.activate()
                for payload in (tx.status(), batch, activate):
                    self.assertIn("base=/srv/world/releases/" + name + "\n", payload)
                    self.assertIn("current=/srv/world/services/" + name + "\n", payload)
                    self.assertNotIn("/srv/world/services/" + other, payload)
                    self.assertIn("CPUQuota=10%", payload)
                    subprocess.run(["/bin/bash", "-n"], input=payload, text=True, check=True)
                self.assertNotIn("receive-city.py", batch)
                self.assertIn(f'"$work/receive-city.py" "$work/release.tar.gz" {tx.sha} {REVISION} none {name}\n',
                              activate)
                self.assertIn("RECEIPT_OK " + tx.sha, activate)


if __name__ == "__main__":
    unittest.main()
