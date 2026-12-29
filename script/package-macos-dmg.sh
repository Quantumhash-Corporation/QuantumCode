#!/usr/bin/env bash
# Packages ~/Applications/QuantumCode Desktop.app into a distributable macOS .dmg installer.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_SRC="${QUANTUMCODE_APP_PATH:-$HOME/Applications/QuantumCode Desktop.app}"
OUT_DIR="$ROOT/dist"
DMG_PATH="$OUT_DIR/QuantumCode-Desktop.dmg"

if [ ! -d "$APP_SRC" ]; then
  echo "App bundle not found at: $APP_SRC" >&2
  echo "Run first: cd packages/desktop && ./apps/desktop/scripts/dev.sh" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

cp -R "$APP_SRC" "$STAGE/QuantumCode Desktop.app"
ln -s /Applications "$STAGE/Applications"

rm -f "$DMG_PATH"
hdiutil create \
  -volname "QuantumCode Desktop" \
  -srcfolder "$STAGE" \
  -ov \
  -format UDZO \
  "$DMG_PATH"

echo "Created: $DMG_PATH"
ls -lh "$DMG_PATH"
