#!/bin/bash
# Run as the build user in an isolated checkout of the reviewed Git revision.
set -euo pipefail
umask 022
cd "$(dirname "$0")/../.."
revision=$(git rev-parse HEAD)
test "$revision" = "${1:?pass the reviewed full Git commit ID}"
test "$(id -u)" != 0
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain)"
sudo -n true
unset BUILD_OUTPUT_ROOT SERVICE_ROOT
(
  cd services/world-xmu
  bun install --frozen-lockfile --registry https://registry.npmjs.org
)
bun run test:deployment
bun run build --service world-xmu
(
  cd services/world-xmu
  bun source-code/development-automation/verify-build.ts
  grep -qF '<link rel="canonical" href="https://world-xmu.leikunx.com/"' dist/client/index.html
)
test -z "$(git status --porcelain)"
sudo -n bash deployment/scripts/activate-release.sh "$revision"
