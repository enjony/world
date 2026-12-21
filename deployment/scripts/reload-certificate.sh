#!/bin/sh
set -eu
if [ "${RENEWED_LINEAGE:-}" = /etc/letsencrypt/live/world-xmu.leikunx.com ]; then
  nginx -t
  systemctl reload nginx
fi
