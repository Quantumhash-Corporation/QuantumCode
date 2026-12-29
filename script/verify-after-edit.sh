#!/usr/bin/env bash
# Auto verify-after-edit script for QuantumCode.
# Detects changed packages from git diff and runs the appropriate typecheck / cargo check.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

CHANGED="$(git diff --name-only HEAD; git ls-files --others --exclude-standard)"
if [ -z "$CHANGED" ]; then
  echo "verify-after-edit: no changed files detected."
  exit 0
fi

CHECKED=0

# Check Rust desktop workspace when packages/desktop changed
if printf '%s\n' "$CHANGED" | grep -q '^packages/desktop/'; then
  echo "verify-after-edit: checking packages/desktop (cargo check -p opencode-desktop)..."
  (cd packages/desktop && cargo check -p opencode-desktop)
  CHECKED=1
fi

# Check each affected TypeScript workspace package
TS_PKGS="$(printf '%s\n' "$CHANGED" | grep '^packages/' | cut -d/ -f2 | grep -vE '^(desktop|cli-rs|ai-rs)$' | sort -u || true)"
for pkg in $TS_PKGS; do
  if [ -f "packages/$pkg/package.json" ] && grep -q '"typecheck"' "packages/$pkg/package.json"; then
    echo "verify-after-edit: typechecking packages/$pkg..."
    (cd "packages/$pkg" && bun run typecheck)
    CHECKED=1
  fi
done

if [ "$CHECKED" -eq 0 ]; then
  echo "verify-after-edit: docs/config-only changes, no build checks needed."
fi
echo "verify-after-edit: ALL CHECKS PASSED."
