#!/bin/bash
# Called by the receiver, or directly as root to roll back to an installed release.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 022
[[ $EUID == 0 && ( $# == 2 || $# == 3 ) ]]
revision=$1
expected=$2
[[ $revision =~ ^[0-9a-f]{40}$ && $expected =~ ^[0-9a-f]{40}$ && $revision != "$expected" ]]

root=/srv/world
etc=/etc
lock=/run/lock/world-xmu-deploy
name=world-xmu
host=world-xmu.leikunx.com
board=world-issues.leikunx.com
verification=a535fc15ff8fc233661c047ea66cac62.txt
proof=/var/www/world-xmu/$verification
current=$root/services/$name
prior=$root/services/$name-previous
releases=$root/releases/$name
target=$releases/$revision
previous=$releases/$expected
controls=$releases/.deploy/$revision
unit=$etc/systemd/system/$name.service
site=$etc/nginx/sites-available/$host
hook=$etc/letsencrypt/renewal-hooks/deploy/$name
cert=$etc/letsencrypt/live/$host/fullchain.pem

# The receiver passes an already locked descriptor. An explicit rollback
# acquires the same lock and must name the version it expects to replace.
[[ ! -L $lock ]]
if (( $# == 3 )); then
  fd=$3
else
  exec 9>>"$lock"
  fd=9
fi
[[ $fd =~ ^[0-9]+$ ]]
python3 -I -B - "$fd" "$lock" <<'PY'
import fcntl, os, sys
fd = int(sys.argv[1])
if not os.path.samestat(os.fstat(fd), os.stat(sys.argv[2])):
    sys.exit("Unexpected deployment lock")
fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
PY
[[ -L $current && $(readlink "$current") == "$previous" ]]
saved_prior=
if [[ -L $prior ]]; then
  saved_prior=$(readlink "$prior")
  [[ ${saved_prior%/*} == "$releases" && ${saved_prior##*/} =~ ^[0-9a-f]{40}$ ]]
else
  [[ ! -e $prior ]]
fi
[[ -d $previous && ! -L $previous && -d $target && ! -L $target ]]
[[ -d $controls && ! -L $controls && -f $controls/SHA256SUMS ]]
[[ $(realpath "$etc/nginx/sites-enabled/$host") == "$site" ]]
for file in "$site" "$unit" "$hook" "$proof"; do
  [[ -s $file && ! -L $file ]]
done
[[ $(wc -c < "$proof") -eq 40 ]]
openssl x509 -in "$cert" -noout -checkend 3600
openssl x509 -in "$cert" -noout -checkhost "$host" | grep -F 'does match certificate'
if [[ -f "$target/dist/client/issues.html" ]]; then
  boardcert=$etc/letsencrypt/live/$board/fullchain.pem
  openssl x509 -in "$boardcert" -noout -checkend 3600
  openssl x509 -in "$boardcert" -noout -checkhost "$board" | grep -F 'does match certificate'
fi
# Allow a manual rollback when the new API is down.
if (( $# == 3 )); then systemctl is-active --quiet "$name"; fi
systemctl is-active --quiet nginx

work=$(mktemp -d "$root/services/.activate-XXXXXXXX")
changed=0
point_to() {
  ln -sfn "$1" "$work/link" && mv -Tf "$work/link" "${2:-$current}"
}

fetch() {
  local status
  status=$(curl -q --noproxy '*' --resolve "$host:443:127.0.0.1" --resolve "$host:80:127.0.0.1" \
    --resolve "$board:443:127.0.0.1" --resolve "$board:80:127.0.0.1" \
    -sS --connect-timeout 2 --max-time 4 --max-filesize 1048576 -H 'Accept-Encoding: identity' \
    -o "$2" -w '%{http_code}%{redirect_url}' "$1") || return 1
  [[ $status == "${3:-200}" ]] || { echo "Unexpected response $status from $1" >&2; return 1; }
}

check_api() {
  fetch "$1/api/health" "$work/health" || return 1
  fetch "$1/api/version" "$work/version" || return 1
  python3 -I -B - "$work" "$releases/$2/version.json" "$2" <<'PY'
import json, sys
from pathlib import Path
work = Path(sys.argv[1])
health = json.loads((work / "health").read_bytes())
live = json.loads((work / "version").read_bytes())
expected = json.loads(Path(sys.argv[2]).read_bytes())
if health != {"service":"world-xmu", "status":"ok"} or live != expected or live["commitId"] != sys.argv[3]:
    sys.exit("Wrong health response or running API version")
PY
}

check_backend() {
  check_api "http://127.0.0.1:3022" "$1" || return 1
  if [[ -f $releases/.deploy/$1/archive.sha256 ]]; then
    # The last release before the migration also served pages from Bun.
    fetch "http://127.0.0.1:3022/" "$work/root" 404 || return 1
  fi
}

check_site() {
  local web=$releases/$1/dist/client campus=campus.html protocol query='check=release&v=1'
  if [[ -f $releases/.deploy/$1/archive.sha256 ]]; then
    campus=campus
    fetch "https://$host/campus.html?$query" "$work/redirect" "308https://$host/campus?$query" || return 1
    fetch "https://$host/index.html?$query" "$work/redirect" "308https://$host/?$query" || return 1
  fi
  check_api "https://$host" "$1" || return 1
  fetch "https://$host/" "$work/home" && cmp "$work/home" "$web/index.html" || return 1
  fetch "https://$host/$campus" "$work/campus" && cmp "$work/campus" "$web/campus.html" || return 1
  # Older releases have no sky-view entry and must still pass rollback checks.
  if grep -Fq 'id="skyTools"' "$web/campus.html"; then
    local path
    for path in sky-view 'sky-view?mode=whitebox' 'sky-view?mode=sandbox'; do
      fetch "https://$host/$path" "$work/sky" && cmp "$work/sky" "$web/campus.html" || return 1
    done
  fi
  # Pre-board releases remain valid rollback destinations.
  if [[ -f "$web/issues.html" ]]; then
    fetch "https://$board/" "$work/board" && cmp "$work/board" "$web/issues.html" || return 1
    fetch "https://$board/api/issues?limit=1" "$work/issues" || return 1
    fetch "https://$host/api/issues?limit=1" "$work/reports" || return 1
    python3 -I -B - "$work/issues" "$work/reports" <<'PY' || return 1
import json, sys
from pathlib import Path
for path in sys.argv[1:]:
    data = json.loads(Path(path).read_bytes())
    if set(data["counts"]) != {"open", "progress", "resolved"} or not isinstance(data["items"], list):
        sys.exit("Unexpected feedback response")
PY
  fi
  for protocol in http https; do
    fetch "$protocol://$host/$verification" "$work/proof" && cmp "$work/proof" "$proof" || return 1
  done
}

# Old workers can still reply 200 with stale content during a reload. Check
# the complete responses on fresh connections on both promotion and rollback.
wait_for() {
  local attempt matched=0
  for ((attempt=1; attempt<=12; attempt++)); do
    if "$@" >"$work/check.log" 2>&1; then
      if [[ $1 == check_backend || $matched == 1 ]]; then return 0; fi
      matched=1
    else
      matched=0
    fi
    sleep 1
  done
  cat "$work/check.log" >&2
  echo "$1 did not converge for $2" >&2
  return 1
}

cleanup() {
  local code=$? failed=0
  trap - EXIT
  trap '' HUP INT TERM
  set +e
  if (( changed )); then
    echo "Activation failed, restoring $expected" >&2
    cp -p "$work/site.before" "$site" || failed=1
    cp -p "$work/unit.before" "$unit" || failed=1
    cp -p "$work/hook.before" "$hook" || failed=1
    if [[ -n $saved_prior ]]; then
      point_to "$saved_prior" "$prior" || failed=1
    else
      rm -f -- "$prior" || failed=1
    fi
    if [[ $(readlink "$current") != "$previous" ]]; then
      point_to "$previous" || failed=1
      systemctl daemon-reload || failed=1
      systemctl restart "$name" || failed=1
    fi
    wait_for check_backend "$expected" || failed=1
    nginx -t && systemctl reload nginx || failed=1
    wait_for check_site "$expected" || failed=1
    if (( failed )); then
      echo "ROLLBACK_FAILED backups retained in $work" >&2
      exit 1
    fi
    echo "ROLLBACK_OK $expected" >&2
    code=1
  fi
  rm -rf -- "$work"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

ln -s "$target" "$work/release"
ln -s "$controls" "$work/deploy"
(cd "$work" && sha256sum --check --strict --quiet "$controls/SHA256SUMS")
cp -p "$site" "$work/site.before"
cp -p "$unit" "$work/unit.before"
cp -p "$hook" "$work/hook.before"

changed=1
install -m 0644 "$controls/$host" "$site"
install -m 0644 "$controls/$name.service" "$unit"
install -m 0755 "$controls/reload-certificate.sh" "$hook"
nginx -t
# An open game can request its first feedback bundle after promotion.
# Never keep serving a deliberately rolled-back version.
if (( $# == 3 )); then
  point_to "$previous" "$prior"
else
  rm -f -- "$prior"
fi
point_to "$target"
systemctl daemon-reload
systemctl restart "$name"
systemctl reload nginx
wait_for check_backend "$revision"
wait_for check_site "$revision"
changed=0
echo "RELEASE_OK $revision"
