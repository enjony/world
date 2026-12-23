#!/bin/sh
# Run from the service, optionally followed by one or more landmark IDs.
set -eu
cd "$(dirname "$0")/../.."
if [ -z "${BLENDER:-}" ]; then
    for b in "$HOME/Applications/Blender-4.5.18.app/Contents/MacOS/Blender" "/Applications/Blender.app/Contents/MacOS/Blender" "$(command -v blender || true)"; do
        if [ -x "$b" ]; then BLENDER="$b"; break; fi
    done
fi
: "${BLENDER:?Set BLENDER to your Blender 4.5 LTS executable}"
# Match a new Sculta import to the existing fine model's studio.
if [ "${1:-}" = "--white-studio" ]; then
    shift
    exec "$BLENDER" --factory-startup -b -t 1 --python-exit-code 1 --python source-code/blender/sculta_cycles.py -- "$@"
fi
bun run models:white
exec "$BLENDER" --factory-startup -b -t 2 --python-exit-code 1 --python source-code/blender/driver.py -- "$@"
