"""Run the actual activation logic against an isolated filesystem and fake host tools."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1]
FIRST, SECOND = "a" * 40, "b" * 40


# The command path contains only basic local file tools. All service, certificate
# and HTTP requests below operate on files in this test's temporary directory.
FAKES = r'''
sleep() { :; }
mv() {
  [[ $1 == -Tf && $2 == "$base"/* && $3 == "$base"/* ]]
  python3 -I -B -c 'import os,sys; os.replace(*sys.argv[1:])' "$2" "$3"
}
sha256sum() {
  python3 -I -B - "$4" <<'CHECK'
import hashlib, sys
from pathlib import Path
for line in Path(sys.argv[1]).read_text().splitlines():
    digest, name = line.split("  ")
    if hashlib.sha256(Path(name).read_bytes()).hexdigest() != digest:
        sys.exit("Checksum mismatch")
CHECK
}
openssl() { [[ $fault != cert ]] && echo 'does match certificate'; }
ss() { if [[ $fault == port ]]; then echo 'LISTEN'; fi; }
nginx() {
  echo "nginx $*" >> "$base/events"
  if [[ $fault == nginx ]]; then fault=; return 1; fi
}
systemctl() {
  echo "systemctl $*" >> "$base/events"
  if [[ $1 == "$fault" ]]; then fault=; return 1; fi
  case "$1" in
    show) echo not-found ;;
    daemon-reload) ;;
    is-active) [[ $3 == nginx || -f $base/running ]] ;;
    enable) ln -s "$unit" "$base/enabled" ;;
    is-enabled) [[ -L $base/enabled ]] ;;
    disable) rm -f "$base/enabled" ;;
    restart) readlink "$current" > "$base/running" ;;
    stop) rm -f "$base/running" ;;
    reload) [[ $2 == nginx ]] && cp "$site" "$base/served" ;;
    *) return 1 ;;
  esac
}
curl() {
  [[ $1 == -q && $2 == --noproxy && $3 == '*' ]] || return 1
  while [[ $1 != -o && $# -gt 1 ]]; do shift; done
  local out=$2 url=$5 status=200 web=https://$host query='check=release&v=1' running
  [[ $out == "$base"/* && $3 == -w && $4 == '%{http_code}%{redirect_url}' ]] || return 1
  local broken=
  if [[ $(readlink "$current" || true) == "$target" ]]; then broken=$fault; fi
  case "$url" in
    http://127.0.0.1:$expected_port/) status=404 ;;
    "http://$host/") grep -Fq 'location / { return 404; }' "$base/served" && status=404 ;;
    "http://$host/$expected_page?$query"|"$web/$expected_page.html?$query")
      status="308$web/$expected_page?$query"
      if [[ $broken == redirect ]]; then status="308$web/$expected_page"; fi ;;
    "$web/campus?$query"|"$web/campus.html?$query"|"$web/sky-view/?$query")
      [[ $expected_page == sky-view ]] || return 1
      status="308$web/sky-view?$query" ;;
    "$web/index.html?$query") status="308$web/?$query" ;;
    "$web/sky_view"|"$web/sky_view?mode=sandsandbox")
      [[ $name == world-xmu-xiangan ]] || return 1
      if [[ $broken == underscore && $url == *sandsandbox ]] ||
         ! grep -Fq 'location = /sky_view ' "$base/served"; then
        status=404
      else
        cp "$current/dist/client/index.html" "$out"
      fi ;;
    "$web/campus?mode=sandbox")
      [[ $name == world-xmu-xiangan ]] || return 1
      cp "$current/dist/client/index.html" "$out" ;;
    "$web/white.html"|"$web/sky-view"|"$web/sky-view?mode=sandbox"|"$web/sky-view?mode=whitebox")
      if [[ $broken == sky && $url == "$web/sky-view?mode=sandbox" ]]; then
        status=404
      elif [[ $expected_page == sky-view ]]; then
        local page=whitebox
        if [[ $url == *sandbox ]]; then page=sandbox; fi
        cp "$current/dist/client/$page.html" "$out"
      elif [[ $expected_page == map ]]; then
        cp "$current/dist/client/white.html" "$out"
      elif [[ $name == world-xmu-xiangan ]]; then
        cp "$current/dist/client/index.html" "$out"
      elif grep -Fq 'href="/sky-view?' "$current/dist/client/index.html"; then
        cp "$current/dist/client/index.html" "$out"
      else
        status=404
      fi ;;
    "$web/"|"$web/$expected_page")
      if [[ $broken == stale || -e $base/lag ]]; then
        echo stale > "$out"
        rm -f "$base/lag"
      else
        cp "$current/dist/client/index.html" "$out"
      fi ;;
    "http://$host/sky-view?mode=sandbox") status="308$web/sky-view?mode=sandbox" ;;
    "$web/api/health"|http://127.0.0.1:$expected_port/api/health)
      if [[ $broken == campus ]]; then
        echo '{"service":"world-xmu-zhangzhou","campus":377507,"status":"ok"}' > "$out"
      else
        cp "$base/health" "$out"
      fi ;;
    "$web/api/version"|http://127.0.0.1:$expected_port/api/version)
      running=$(<"$base/running") || return 1
      if [[ $broken == version && $url == "$web/"* ]]; then
        echo '{}' > "$out"
      else
        cp "$base/${running##*/}.api" "$out"
      fi ;;
    *) return 1 ;;
  esac
  printf '%s' "$status"
}
'''


class Activation(unittest.TestCase):
    name = "world-xmu-zhangzhou"
    port = 3024
    identity = {"campus": 377509}

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = base = Path(tmp.name).resolve()
        self.lock = base / "lock"
        malaysia = self.name == "world-xmu-malaysia"
        xiangan = self.name == "world-xmu-xiangan"
        city = "city" in self.identity or malaysia or xiangan
        self.host = self.name + ".leikunx.com"
        self.activate = "activate-" + (self.name if city else "zhangzhou") + ".sh"
        self.reload = "reload-city.sh" if city else "reload-zhangzhou.sh"
        self.page = "sky-view" if malaysia else "map" if "city" in self.identity else "campus"
        (base / "health").write_text(json.dumps(dict(self.identity, service=self.name, status="ok")))
        self.current = base / "root/services" / self.name
        self.releases = base / "root/releases" / self.name
        self.unit = base / "etc/systemd/system" / (self.name + ".service")
        self.site = base / "etc/nginx/sites-available" / self.host
        self.hook = base / "etc/letsencrypt/renewal-hooks/deploy" / self.name
        enabled = base / "etc/nginx/sites-enabled" / self.host
        for p in (self.current, self.unit, self.site, enabled, self.hook):
            p.parent.mkdir(parents=True, exist_ok=True)
        enabled.symlink_to(self.site)
        self.gate = (f"server_name {self.host};\n"
                     "location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }\n"
                     "location / { return 404; }\n")
        self.site.write_text(self.gate)
        (base / "served").write_text(self.gate)
        tools = base / "tools"
        tools.mkdir()
        for name in ("realpath", "readlink", "cmp", "cp", "ln", "mktemp", "grep", "rm", "install", "cat"):
            (tools / name).symlink_to(shutil.which(name))
        (tools / "python3").symlink_to(sys.executable)
        script = (SCRIPTS / "activate-zhangzhou.sh").read_text()
        for original, replacement in {
            "PATH=/usr/sbin:/usr/bin:/sbin:/bin": "PATH=" + shlex.quote(str(tools)),
            "$EUID == 0": "$EUID == " + str(os.geteuid()),
            "attempt<=12": "attempt<=3",
            "root=/srv/world": "root=" + shlex.quote(str(base / "root")),
            "etc=/etc": "etc=" + shlex.quote(str(base / "etc")),
            "lock=/run/lock/world-xmu-deploy": "lock=" + shlex.quote(str(self.lock)),
            "umask 022": "umask 022\nbase=" + shlex.quote(str(base)) + "\n" + FAKES,
        }.items():
            self.assertIn(original, script)
            script = script.replace(original, replacement)
        self.script = base / self.activate
        self.script.write_text(script)
        for rev in (FIRST, SECOND):
            controls = self.releases / ".deploy" / rev
            target = self.releases / rev
            controls.mkdir(parents=True)
            (target / "dist/client").mkdir(parents=True)
            version = {"commitId": rev, "version": rev[:12], "githubLink": "https://example/" + rev,
                       "buildTime": "2026-12-22T00:00:00Z"}
            (base / (rev + ".api")).write_text(json.dumps(dict(version, service=self.name)))
            (target / "version.json").write_text(json.dumps(dict(version, timestampSource="git-commit")))
            link = '<a href="/sky-view?mode=sandbox">Sky</a>' if not city and rev == SECOND else ""
            (target / "dist/client/index.html").write_text("home " + rev + link)
            if malaysia:
                for page in ("whitebox", "sandbox"):
                    (target / f"dist/client/{page}.html").write_text(page + rev)
            elif city and not xiangan:
                (target / "dist/client/white.html").write_text("white " + rev)
            extra = "location = /sky_view { try_files /index.html =404; }\n" if xiangan and rev == SECOND else ""
            (controls / self.host).write_text(f"server_name {self.host};\n{extra}# {rev}")
            (controls / self.unit.name).write_text("unit " + rev)
            (controls / self.reload).write_text("hook " + rev)
            (controls / self.activate).write_text(script)
            checks = []
            for folder, prefix in ((target, "release"), (controls, "deploy")):
                for item in folder.rglob("*"):
                    if item.is_file():
                        digest = hashlib.sha256(item.read_bytes()).hexdigest()
                        checks.append(f"{digest}  {prefix}/{item.relative_to(folder)}\n")
            (controls / "SHA256SUMS").write_text("".join(checks))
            (controls / "archive.sha256").write_text("f" * 64 + "\n")

    def run_script(self, rev, expected, fault="", fail=False, fd=None):
        args = ["/bin/bash", self.script, rev, expected]
        if fd is not None:
            args.append(str(fd))
        result = subprocess.run(args, cwd=self.base, env={"fault": fault, "expected_port": str(self.port),
                                              "expected_page": self.page}, capture_output=True,
                                text=True, pass_fds=() if fd is None else (fd,), timeout=30)
        log = result.stdout + result.stderr
        self.assertEqual(result.returncode == 0, not fail, log)
        if not fail:
            self.assertIn("RELEASE_OK " + rev, result.stdout)
        self.assertNotIn("ROLLBACK_FAILED", log)
        return log

    def assert_state(self, rev):
        self.assertEqual(self.site.read_bytes(), (self.base / "served").read_bytes())
        if rev == "none":
            self.assertEqual(self.site.read_text(), self.gate)
            for p in (self.current, self.unit, self.hook, self.base / "enabled", self.base / "running"):
                self.assertFalse(p.is_symlink() or p.exists(), p)
        else:
            self.assertEqual(self.current.readlink(), self.releases / rev)
            self.assertEqual((self.base / "running").read_text().strip(), str(self.releases / rev))
            self.assertEqual((self.base / "enabled").readlink(), self.unit)
            for p in (self.site, self.unit, self.hook):
                self.assertIn(rev, p.read_text())
            self.assertEqual(self.hook.stat().st_mode & 0o777, 0o755)

    def test_first_upgrade_with_inherited_lock_then_explicit_rollback(self):
        with self.lock.open("w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            self.run_script(FIRST, "none", fd=lock.fileno())
            self.assert_state(FIRST)
            self.run_script(SECOND, FIRST, fail=True)
            self.assert_state(FIRST)
            (self.base / "lag").touch()
            self.run_script(SECOND, FIRST, fd=lock.fileno())
            self.assertFalse((self.base / "lag").exists())
            self.assert_state(SECOND)
        self.run_script(FIRST, SECOND)
        self.assert_state(FIRST)
        self.assertTrue((self.releases / SECOND).is_dir())

    def test_first_failure_restores_gate_and_removes_only_new_controls(self):
        for fault in ("restart", "nginx", "reload", "campus", "stale"):
            with self.subTest(fault=fault):
                self.assertIn("ROLLBACK_OK none", self.run_script(FIRST, "none", fault, fail=True))
                self.assert_state("none")

    def test_upgrade_failure_restores_working_release(self):
        self.run_script(FIRST, "none")
        for fault in ("restart", "reload", "version", "redirect", "sky"):
            with self.subTest(fault=fault):
                self.assertIn("ROLLBACK_OK " + FIRST, self.run_script(SECOND, FIRST, fault, fail=True))
                self.assert_state(FIRST)

    def test_wrong_expected_port_certificate_descriptor_or_digest_never_switches(self):
        self.run_script(FIRST, SECOND, fail=True)
        self.run_script(FIRST, "none", "port", fail=True)
        self.run_script(FIRST, "none", "cert", fail=True)
        with (self.base / "different-lock").open("w") as wrong:
            self.run_script(FIRST, "none", fd=wrong.fileno(), fail=True)
        (self.releases / FIRST / "dist/client/index.html").write_text("changed")
        self.run_script(FIRST, "none", fail=True)
        self.assert_state("none")
        self.assertNotIn("enable ", (self.base / "events").read_text())

    def test_renew_only_this_certificate(self):
        tools = self.base / "tools"
        for cmd in ("systemctl", "nginx"):
            tool = tools / cmd
            tool.write_text('#!/bin/sh\necho "$0 $*" >> "$events"\n')
            tool.chmod(0o755)
        events = self.base / "events"
        hook = self.base / self.name
        shutil.copyfile(SCRIPTS / self.reload, hook)
        for name in ("", "world-xmu.leikunx.com", self.host):
            subprocess.run(["/bin/sh", hook], check=True, cwd=self.base,
                           env={"PATH": str(tools), "RENEWED_LINEAGE": "/etc/letsencrypt/live/" + name,
                                "events": str(events)})
            if name != self.host:
                self.assertFalse(events.exists())
        self.assertEqual([line.split("/")[-1] for line in events.read_text().splitlines()],
                         ["nginx -t", "systemctl reload nginx"])


class XianganActivation(Activation):
    name = "world-xmu-xiangan"
    port = 3023
    identity = {"campus": 377508}

    def test_missing_new_map_restores_previous_site_without_underscore_routes(self):
        self.run_script(FIRST, "none")
        result = self.run_script(SECOND, FIRST, "underscore", fail=True)
        self.assertIn("ROLLBACK_OK " + FIRST, result)
        self.assert_state(FIRST)


class MalaysiaActivation(Activation):
    name = "world-xmu-malaysia"
    port = 3026
    identity = {"campus": 377510}


class SuzhouActivation(Activation):
    name = "world-suzhou"
    port = 3032
    identity = {"city": "苏州"}


class ChangshaActivation(Activation):
    name = "world-changsha"
    port = 3030
    identity = {"city": "长沙"}


if __name__ == "__main__":
    unittest.main(verbosity=2)
