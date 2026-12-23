"""Exercise the exact Azure payload and receivers offline for the independent services."""
import base64
import hashlib
import io
import json
import os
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

    def test_delta_restores_only_verified_assets_of_the_active_service(self):
        self.addCleanup(os.umask, os.umask(0o022))
        for name in (*CITIES, "world-xmu-malaysia", "world-xmu-xiangan"):
            with self.subTest(service=name), tempfile.TemporaryDirectory() as directory:
                city = City(name)
                files = fixture(city)
                if city.campus:
                    photo = b"verified texture"
                    key = base64.urlsafe_b64encode(hashlib.sha256(photo).digest()).decode()[:8]
                    files[CLIENT + f"assets/photo-{key}.webp"] = photo
                reuse = sorted(k for k in files if k.startswith(CLIENT + "assets/") and not k.endswith(".br"))
                delta = archive(files, reuse)
                old = Path(directory).resolve() / "previous"
                old.mkdir()
                package = old / "package.json"
                package.write_bytes(files["release/package.json"])
                for key in reuse:
                    target = old / key.removeprefix("release/")
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(files[key])

                def replay(blob=delta, previous=old):
                    with tempfile.TemporaryDirectory(dir=directory) as tmp:
                        stage = Path(tmp).resolve()
                        digests = city.unpack(io.BytesIO(blob), stage, REVISION, previous)
                        self.assertEqual(digests, {k: digest(v) for k, v in files.items()})
                        expected = "".join(f"{digest(files[k])}  {k}\n" for k in sorted(files))
                        self.assertEqual((stage / "SHA256SUMS").read_text(), expected)
                        for key in reuse:
                            self.assertEqual((stage / key).read_bytes(), files[key])
                            self.assertFalse((stage / key).samefile(old / key.removeprefix("release/")))

                replay()
                with self.assertRaisesRegex(ValueError, "needs the current release"):
                    replay(previous=None)
                with self.assertRaisesRegex(ValueError, "Invalid reused asset"):
                    replay(archive(files, ["release/package.json"]))
                other = "world-changsha" if name == "world-suzhou" else "world-suzhou"
                package.write_bytes(json.dumps({"name": other}).encode())
                with self.assertRaisesRegex(ValueError, "Wrong previous service"):
                    replay()
                package.write_bytes(files["release/package.json"])
                target = old / reuse[0].removeprefix("release/")
                target.write_bytes(b"changed")
                with self.assertRaisesRegex(ValueError, "Previous asset mismatch"):
                    replay()
                target.unlink()
                with self.assertRaises(FileNotFoundError):
                    replay()
                target.symlink_to(package)
                with self.assertRaisesRegex(ValueError, "Unsafe release path"):
                    replay()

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
