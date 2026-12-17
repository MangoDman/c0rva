#!/bin/sh
# Sign the built Corva.app with a stable identity so macOS keeps its Screen Recording, Microphone and
# Accessibility choices across rebuilds. An ad-hoc signature changes every build, so macOS asks again each time.
#   scripts/sign.sh                       uses the only Apple Development identity on this Mac
#   CORVA_SIGN_ID="Developer ID Application: Name (TEAMID)" scripts/sign.sh
set -eu
APP="${1:-src-tauri/target/debug/bundle/macos/Corva.app}"
ID="${CORVA_SIGN_ID:-$(security find-identity -v -p codesigning | sed -n 's/.*"\(Apple Development:[^"]*\)".*/\1/p' | head -1)}"
[ -n "$ID" ] || { echo "No signing identity found. Set CORVA_SIGN_ID." >&2; exit 1; }
[ -d "$APP" ] || { echo "No app at $APP. Run: npx tauri build --debug --bundles app" >&2; exit 1; }
ENGINE="$APP/Contents/Resources/corva-client"
[ -f "$ENGINE" ] && codesign --force --sign "$ID" --identifier com.corva.desktop.engine "$ENGINE"
codesign --force --sign "$ID" --identifier com.corva.desktop "$APP"
codesign --verify --deep --strict "$APP" && echo "Signed $APP with: $ID"
