#!/bin/sh
# Tell the app where its brain lives, the same one-line record the Corva Mac app's installer writes
# (~/Library/Application Support/Corva/brain.json), so Corva can start its brain by itself.
# Needs the repo's .venv (run scripts/install.sh once). Does nothing if there is none.
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PY="$ROOT/.venv/bin/python"
[ -x "$PY" ] || { echo "No .venv in $ROOT: Corva will look for its brain next to the app or run: scripts/install.sh"; exit 0; }
SUPPORT="$HOME/Library/Application Support/Corva"
mkdir -p "$SUPPORT"
"$PY" -c 'import json, sys; json.dump({"python": sys.argv[1], "root": sys.argv[2]}, open(sys.argv[3], "w"), indent=2)' "$PY" "$ROOT" "$SUPPORT/brain.json"
echo "Recorded the brain in $SUPPORT/brain.json"
