#!/bin/bash
# Prepare a dedicated Ubuntu 24.04 x86-64 host. Pass the path to acme-bootstrap.conf.in.
set -euo pipefail
test "$(id -u)" = 0
test "$(uname -m)" = x86_64
site=world-xmu.leikunx.com
template=$(realpath "${1:?provide nginx-routing/acme-bootstrap.conf.in}")
test -r "$template"
export DEBIAN_FRONTEND=noninteractive
apt-get -o DPkg::Lock::Timeout=120 update -qq
apt-get -o DPkg::Lock::Timeout=120 install -y --no-install-recommends nginx certbot unzip ca-certificates curl
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
if grep -qw avx2 /proc/cpuinfo; then
  archive=bun-linux-x64
  checksum=36368faef7527875d5ffa52e53cd48021741f2a83eb6208a8dd64068d422a913
else
  archive=bun-linux-x64-baseline
  checksum=c678040f14fe0440eb839d37cbd0ce4c051a32da72806ac97de6a6aab6bf728f
fi
if ! test -x /usr/local/bin/bun; then
  curl -fsSL --retry 3 -o bun.zip "https://github.com/oven-sh/bun/releases/download/bun-v1.4.2/$archive.zip"
  echo "$checksum  bun.zip" | sha256sum --check -
  unzip -q bun.zip
  install -o root -g root -m 0755 "$archive/bun" /usr/local/bin/bun
fi
test "$(/usr/local/bin/bun --version)" = 1.4.2
install -d -m 0755 /srv/world/services /srv/world/releases/world-xmu /var/www/acme/.well-known/acme-challenge
if ! test -e "/etc/nginx/sites-available/$site"; then
  install -m 0644 "$template" "/etc/nginx/sites-available/$site"
  ln -s "../sites-available/$site" "/etc/nginx/sites-enabled/$site"
fi
if test "$(readlink /etc/nginx/sites-enabled/default || true)" = /etc/nginx/sites-available/default; then
  unlink /etc/nginx/sites-enabled/default
fi
nginx -t
systemctl enable --now nginx
systemctl reload nginx
echo "Ready for ACME on $site, Bun $(/usr/local/bin/bun --version)"
