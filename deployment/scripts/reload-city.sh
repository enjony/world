#!/bin/sh
# Certbot installs this hook under the service name for each city.
set -eu
case "${0##*/}" in
  world-suzhou|world-changsha|world-xmu-malaysia|world-xmu-xiangan) host="${0##*/}.leikunx.com" ;;
  *) exit 1 ;;
esac
if [ "${RENEWED_LINEAGE:-}" = "/etc/letsencrypt/live/$host" ]; then
  nginx -t
  systemctl reload nginx
fi
