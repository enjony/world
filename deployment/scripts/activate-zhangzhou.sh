#!/bin/bash
# The receiver supplies a locked fd. For an installed rollback, pass only the
# desired commit and the commit currently linked under /srv/world/services.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 022
reject() { echo "Site activation failed. $*" >&2; exit 1; }
[[ $EUID == 0 && ( $# == 2 || $# == 3 ) ]] || reject "Pass the desired revision, expected live revision and optional lock fd as root."
revision=$1
expected=$2
[[ $revision =~ ^[0-9a-f]{40}$ && $revision != "$expected" ]] || reject "Require a different, full commit ID."
[[ $expected == none || $expected =~ ^[0-9a-f]{40}$ ]] || reject "Invalid expected commit."

root=/srv/world
etc=/etc
lock=/run/lock/world-xmu-deploy
# The receiver chooses the installed script name from an explicit allowlist.
# Never infer the target from an uploaded service file or the caller's environment.
case "${0##*/}" in
  activate-zhangzhou.sh) name=world-xmu-zhangzhou; port=3024; atlas=campus; hook_file=reload-zhangzhou.sh ;;
  activate-world-suzhou.sh) name=world-suzhou; port=3032; atlas=map; hook_file=reload-city.sh ;;
  activate-world-changsha.sh) name=world-changsha; port=3030; atlas=map; hook_file=reload-city.sh ;;
  activate-world-xmu-xiangan.sh) name=world-xmu-xiangan; port=3023; atlas=campus; hook_file=reload-city.sh ;;
  activate-world-xmu-malaysia.sh) name=world-xmu-malaysia; port=3026; atlas=sky-view; hook_file=reload-city.sh ;;
  *) reject "Unknown activation target." ;;
esac
host=$name.leikunx.com
current=$root/services/$name
releases=$root/releases/$name
target=$releases/$revision
controls=$releases/.deploy/$revision
unit=$etc/systemd/system/$name.service
site=$etc/nginx/sites-available/$host
enabled=$etc/nginx/sites-enabled/$host
hook=$etc/letsencrypt/renewal-hooks/deploy/$name
cert=$etc/letsencrypt/live/$host/fullchain.pem

# Serialize the Nginx change with other World releases. The shell keeps the
# open file description, so the lock survives the Python verifier.
[[ ! -L $lock ]] || reject "Unexpected deployment lock link."
if (( $# == 3 )); then
  fd=$3
else
  exec 9>>"$lock"
  fd=9
fi
[[ $fd =~ ^[0-9]+$ ]] || reject "Invalid lock descriptor."
python3 -I -B - "$fd" "$lock" <<'PY'
import fcntl, os, stat, sys
fd = int(sys.argv[1])
meta = os.fstat(fd)
if not stat.S_ISREG(meta.st_mode) or not os.path.samestat(meta, os.lstat(sys.argv[2])):
    sys.exit("Unexpected deployment lock")
fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
PY

for dir in "$target" "$controls" "$root/services"; do
  [[ -d $dir && $(realpath "$dir") == "$dir" ]] || reject "Unexpected directory $dir"
done
[[ -L $enabled && $(realpath "$enabled") == "$site" ]] || reject "Expected the enabled $name site link."
for file in "$site" "$controls/SHA256SUMS" "$controls/archive.sha256" "$controls/$host" \
            "$controls/$name.service" "$controls/$hook_file" "$target/version.json"; do
  [[ -f $file && -s $file && ! -L $file ]] || reject "Invalid release file $file"
done
[[ $(<"$controls/archive.sha256") =~ ^[0-9a-f]{64}$ ]] || reject "Invalid archive receipt."
grep -Fq "server_name $host;" "$site"
systemctl is-active --quiet nginx
openssl x509 -in "$cert" -noout -checkend 3600
openssl x509 -in "$cert" -noout -checkhost "$host" | grep -F 'does match certificate'

if [[ $expected == none ]]; then
  # Only replace the prepared HTTP challenge site. A missing link on an
  # established service must never be mistaken for a first installation.
  for file in "$current" "$unit" "$hook" "$etc/systemd/system/multi-user.target.wants/$name.service"; do
    [[ ! -e $file && ! -L $file ]] || reject "Already installed at $file"
  done
  grep -Fq 'location ^~ /.well-known/acme-challenge/' "$site"
  grep -Fq 'location / { return 404; }' "$site"
  state=$(systemctl show --property=LoadState --value "$name.service" || true)
  [[ $state == not-found ]] || reject "Service already present or unit state unavailable."
  listeners=$(ss -H -ltn "sport = :$port")
  [[ -z $listeners ]] || reject "Port $port already in use."
else
  [[ -L $current && $(readlink "$current") == "$releases/$expected" ]] || reject "Unexpected active revision."
  [[ -d $releases/$expected && ! -L $releases/$expected ]] || reject "Missing expected release."
  [[ -f $unit && ! -L $unit && -f $hook && ! -L $hook ]] || reject "Unexpected systemd unit or certificate hook."
  # An explicit rollback is still possible if the outgoing API has failed.
  if (( $# == 3 )); then systemctl is-active --quiet "$name"; fi
fi

work=$(mktemp -d "$root/services/.activate-$name-XXXXXXXX")
changed=0
prepared=0
routed=0
point_to() {
  ln -sfn "$1" "$work/link" && mv -Tf "$work/link" "$current"
}

fetch() {
  local status
  status=$(curl -q --noproxy '*' --resolve "$host:443:127.0.0.1" --resolve "$host:80:127.0.0.1" \
    -sS --connect-timeout 2 --max-time 4 --max-filesize 1048576 -H 'Accept-Encoding: identity' \
    -o "$2" -w '%{http_code}%{redirect_url}' "$1") || return 1
  [[ $status == "${3:-200}" ]] || { echo "Unexpected response $status from $1" >&2; return 1; }
}

check_api() {
  fetch "$1/api/health" "$work/health" || return 1
  fetch "$1/api/version" "$work/version" || return 1
  python3 -I -B - "$work" "$releases/$2/version.json" "$2" "$name" <<'PY'
import json, sys
from pathlib import Path
work = Path(sys.argv[1])
release = json.loads(Path(sys.argv[2]).read_bytes())
service = sys.argv[4]
identity = {
    "world-xmu-zhangzhou": {"campus": 377509},
    "world-xmu-malaysia": {"campus": 377510},
    "world-xmu-xiangan": {"campus": 377508},
    "world-suzhou": {"city": "苏州"},
    "world-changsha": {"city": "长沙"},
}
if json.loads((work / "health").read_bytes()) != {"service": service, "status": "ok", **identity[service]}:
    sys.exit("Wrong service or unhealthy API")
expected = {k: release[k] for k in ("version", "commitId", "githubLink", "buildTime")}
expected["service"] = service
if expected["commitId"] != sys.argv[3] or json.loads((work / "version").read_bytes()) != expected:
    sys.exit("Unexpected site API version")
PY
}

check_backend() {
  check_api http://127.0.0.1:$port "$1" && fetch http://127.0.0.1:$port/ "$work/root" 404
}

check_site() {
  if [[ $1 == none ]]; then
    fetch "http://$host/" "$work/gate" 404
    return
  fi
  local home=$releases/$1/dist/client/index.html query='check=release&v=1'
  check_api "https://$host" "$1" || return 1
  fetch "https://$host/" "$work/home" && cmp "$work/home" "$home" || return 1
  if [[ $name == world-xmu-malaysia ]]; then
    local view page legacy
    for view in sky-view 'sky-view?mode=whitebox' 'sky-view?mode=sandbox'; do
      page=whitebox
      if [[ $view == *sandbox ]]; then page=sandbox; fi
      fetch "https://$host/$view" "$work/sky" && cmp "$work/sky" "$releases/$1/dist/client/$page.html" || return 1
    done
    for legacy in campus campus.html sky-view/; do
      fetch "https://$host/$legacy?$query" "$work/redirect" "308https://$host/sky-view?$query" || return 1
    done
    fetch "http://$host/sky-view?$query" "$work/redirect" "308https://$host/sky-view?$query" || return 1
    fetch "https://$host/index.html?$query" "$work/redirect" "308https://$host/?$query" || return 1
    return 0
  fi
  fetch "https://$host/$atlas" "$work/atlas" && cmp "$work/atlas" "$home" || return 1
  if [[ $name == world-xmu-xiangan ]]; then
    local view
    local views=('campus?mode=sandbox' sky-view 'sky-view?mode=sandbox')
    if grep -Fq 'location = /sky_view ' "$releases/.deploy/$1/$host"; then
      views+=(sky_view 'sky_view?mode=sandsandbox' 'sky-view?mode=whitebox')
    fi
    for view in "${views[@]}"; do
      fetch "https://$host/$view" "$work/sky" && cmp "$work/sky" "$home" || return 1
    done
  elif [[ $atlas == map ]]; then
    local view
    for view in sky-view 'sky-view?mode=sandbox' 'sky-view?mode=whitebox'; do
      fetch "https://$host/$view" "$work/sky" && cmp "$work/sky" "$releases/$1/dist/client/white.html" || return 1
    done
    fetch "https://$host/white.html" "$work/white" && cmp "$work/white" "$releases/$1/dist/client/white.html" || return 1
  # Earlier Zhangzhou releases still need to pass these checks on rollback.
  elif [[ $name == world-xmu-zhangzhou ]] && grep -Fq 'href="/sky-view?' "$home"; then
    local route
    for route in /sky-view '/sky-view?mode=whitebox' '/sky-view?mode=sandbox'; do
      fetch "https://$host$route" "$work/sky" && cmp "$work/sky" "$home" || return 1
    done
    fetch "http://$host/sky-view?mode=sandbox" "$work/redirect" "308https://$host/sky-view?mode=sandbox" || return 1
  fi
  fetch "http://$host/$atlas?$query" "$work/redirect" "308https://$host/$atlas?$query" || return 1
  fetch "https://$host/index.html?$query" "$work/redirect" "308https://$host/?$query" || return 1
  fetch "https://$host/$atlas.html?$query" "$work/redirect" "308https://$host/$atlas?$query"
}

# Wait for startup and for old Nginx workers to drain. Repeat the full site
# check on fresh connections, even when the outgoing worker returned 200.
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
    if [[ $expected == none ]]; then
      if (( prepared )); then
        systemctl stop "$name" || failed=1
        systemctl disable "$name" || failed=1
      fi
      rm -f -- "$current" "$unit" "$hook" || failed=1
      systemctl daemon-reload || failed=1
    else
      cp -p "$work/unit.before" "$unit" || failed=1
      cp -p "$work/hook.before" "$hook" || failed=1
      if [[ $(readlink "$current") != "$releases/$expected" ]]; then
        point_to "$releases/$expected" || failed=1
        systemctl daemon-reload || failed=1
        systemctl restart "$name" || failed=1
      fi
      wait_for check_backend "$expected" || failed=1
    fi
    if (( routed )); then nginx -t && systemctl reload nginx || failed=1; fi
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
if [[ $expected != none ]]; then
  cp -p "$unit" "$work/unit.before"
  cp -p "$hook" "$work/hook.before"
fi

changed=1
install -m 0644 "$controls/$name.service" "$unit"
install -m 0755 "$controls/$hook_file" "$hook"
point_to "$target"
systemctl daemon-reload
if [[ $expected == none ]]; then
  prepared=1
  systemctl enable "$name"
  systemctl is-enabled --quiet "$name"
fi
systemctl restart "$name"
wait_for check_backend "$revision"
install -m 0644 "$controls/$host" "$site"
nginx -t
routed=1
systemctl reload nginx
wait_for check_site "$revision"
changed=0
echo "RELEASE_OK $revision"
