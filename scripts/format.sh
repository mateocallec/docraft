#!/usr/bin/env bash
# Formats the codebase using the project's .prettierrc configuration.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

npx prettier --write .
