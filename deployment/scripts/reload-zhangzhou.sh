#!/bin/sh
set -eu
if [ "${RENEWED_LINEAGE:-}" = /etc/letsencrypt/live/world-xmu-zhangzhou.leikunx.com ]; then
  nginx -t
  systemctl reload nginx
fi
