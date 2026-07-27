#!/usr/bin/env bash
# Installs the dependencies needed to develop and build docraft.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is required (>=18) but was not found in PATH." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "Error: npm is required but was not found in PATH." >&2
  exit 1
fi

echo "Installing dependencies with npm..."
npm install

echo "Done. Use scripts/run.sh to run docraft from source, or scripts/format.sh to format the code."
