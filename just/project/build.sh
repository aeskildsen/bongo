#!/usr/bin/env bash
# The site in build/, at the same path as on GitHub Pages.
set -euo pipefail
cd "$(dirname "$0")/../.."
BASE_PATH=/bongo exec pnpm build
