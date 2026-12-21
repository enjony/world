#!/bin/bash
# Install just the checked build and runtime, then atomically switch to this revision.
set -euo pipefail
umask 022
test "$(id -u)" = 0
revision=${1:?missing release ID}
[[ $revision =~ ^[0-9a-f]{40}$ ]]
cd "$(dirname "$0")/../.."
host=world-xmu.leikunx.com
root=/srv/world
name=world-xmu
src=services/$name
current=$root/services/$name
release=$root/releases/$name/$revision
unit=/etc/systemd/system/$name.service
site=/etc/nginx/sites-available/$host
cert=/etc/letsencrypt/live/$host/fullchain.pem
exec 9>/run/lock/world-xmu-deploy
flock -n 9
test -s "$cert" && openssl x509 -in "$cert" -noout -checkend 3600
openssl x509 -in "$cert" -noout -checkhost "$host" | grep -F 'does match certificate'
test -s "$src/dist/client/assets/campus-site.glb.br"
test -s "$src/dist/client/assets/watersports.glb.br"
test -s "$src/dist/client/campus.html"
test -s "$src/source-code/backend-service/index.ts"
test "$(realpath "/etc/nginx/sites-enabled/$host")" = "$site"

work=$(mktemp -d "$root/releases/$name/.stage-XXXXXXXX")
trap 'rm -rf "$work"' EXIT
if ! test -d "$release"; then
  stage=$work/release
  install -d -m 0755 "$stage/dist" "$stage/source-code/backend-service"
  cp -R "$src/dist/client" "$stage/dist/"
  install -m 0644 "$src"/source-code/backend-service/*.ts "$stage/source-code/backend-service/"
  install -m 0644 "$src/package.json" "$stage/"
  printf '{"version":"%s","commitId":"%s","githubLink":"https://github.com/leikunx/world/commit/%s","buildTime":"%s"}\n' \
    "${revision:0:12}" "$revision" "$revision" "$(date -u +%FT%TZ)" > "$stage/version.json"
  chmod -R u=rwX,go=rX "$stage"
  mv -T "$stage" "$release"
fi
previous=$(readlink "$current" || true)
if [[ -e $current && ! -L $current ]]; then echo "Unexpected release directory" >&2; exit 1; fi
cp "$site" "$work/site.before"
if test -f "$unit"; then cp "$unit" "$work/unit.before"; fi

rollback() {
  trap - ERR
  set +e
  echo "Activation failed. Restoring earlier routing and release." >&2
  cp "$work/site.before" "$site"
  if test -e "$work/unit.before"; then cp "$work/unit.before" "$unit"; fi
  if [[ -n "$previous" ]]; then
    ln -s "$previous" "$work/previous"
    mv -Tf "$work/previous" "$current"
    systemctl daemon-reload
    systemctl restart "$name"
  else
    systemctl disable --now "$name" || true
    if [[ $(readlink "$current") == "$release" ]]; then unlink "$current"; fi
    if ! test -f "$work/unit.before"; then rm -f "$unit"; fi
    systemctl daemon-reload
  fi
  nginx -t && systemctl reload nginx
  exit 1
}
install -D -m 0755 deployment/scripts/reload-certificate.sh /etc/letsencrypt/renewal-hooks/deploy/world-xmu
trap rollback ERR
install -m 0644 "nginx-routing/systemd/$name.service" "$unit"
install -m 0644 "nginx-routing/nginx/sites-available/$host" "$site"
nginx -t
ln -s "$release" "$work/current"
mv -Tf "$work/current" "$current"
systemctl daemon-reload
systemctl enable "$name"
systemctl restart "$name"
curl --retry 10 --retry-delay 1 --retry-connrefused -fsS http://127.0.0.1:3022/api/health | grep -F '"status":"ok"'
curl -fsS http://127.0.0.1:3022/api/version | grep -F "$revision"
systemctl reload nginx
curl --retry 6 --retry-delay 1 --retry-all-errors -fsS --resolve "$host:443:127.0.0.1" "https://$host/api/version" | grep -F "$revision"
trap - ERR
echo "Active $name $revision"
