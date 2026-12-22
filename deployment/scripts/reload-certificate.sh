#!/bin/sh
set -eu
case "${RENEWED_LINEAGE:-}" in
  /etc/letsencrypt/live/world-xmu.leikunx.com|/etc/letsencrypt/live/world-issues.leikunx.com)
    nginx -t
    systemctl reload nginx
    ;;
esac
