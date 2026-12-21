#!/bin/bash
# Run on the workstation after package-release.ts. No production checkout is needed.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
revision=${1:?pass the reviewed full Git commit ID}
expected=${2:?pass the currently active full Git commit ID}
archive=${3:?pass the locally built archive}
[[ $# == 3 && $revision =~ ^[0-9a-f]{40}$ && $expected =~ ^[0-9a-f]{40}$ ]]
[[ $revision != "$expected" && $(git rev-parse HEAD) == "$revision" ]]
[[ $(hostname -s) != vm-world-leikunx && $PWD != /srv/world/* ]]
[[ -z $(git status --porcelain) ]]
[[ -f $archive && ! -L $archive && $(basename "$archive") == "world-xmu-$revision.tar.gz" ]]
digest=$(shasum -a 256 < "$archive" | cut -d' ' -f1)
[[ $(cat "$archive.sha256") == "$digest  world-xmu-$revision.tar.gz" ]]
published=$(git ls-remote https://github.com/leikunx/world.git refs/heads/main | cut -f1)
[[ $published == "$revision" ]] || { echo 'Publish the reviewed main commit first.' >&2; exit 1; }
python3 -I -B deployment/scripts/send-release.py "$archive" "$digest" "$revision" "$expected"
curl -qfsS --retry 3 --connect-timeout 15 --max-time 40 https://world-xmu.leikunx.com/api/version |
  python3 -c 'import json,sys; v=json.load(sys.stdin); sys.exit(0 if v.get("commitId")==sys.argv[1] else "Public version mismatch")' "$revision"
echo "Verified public API $revision"
