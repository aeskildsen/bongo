#!/usr/bin/env bash
# The CI job in the CI container image: lint, types, build and all tests. A pass here is green.
set -euo pipefail
cd "$(dirname "$0")/../.."
exec scripts/test-container.sh
