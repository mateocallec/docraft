#!/usr/bin/env bash
# Runs docraft directly from source (via tsx), without a build step.
# Usage: scripts/run.sh <file> [options]
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

npx tsx src/cli.ts "$@"
