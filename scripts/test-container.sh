#!/usr/bin/env bash
# Runs the CI job locally, in the same container image as CI. Needs podman, or docker without root.
# The packages go to named volumes, so node_modules of the checkout stays as it is.
set -euo pipefail

repo=$(cd "$(dirname "$0")/.." && pwd)
image=$("$repo/scripts/playwright-image.sh")
engine=${CONTAINER_ENGINE:-podman}

exec "$engine" run --rm --init \
	--volume "$repo:/work" --workdir /work \
	--volume bongo-node-modules:/work/node_modules \
	--volume bongo-pnpm-store:/pnpm-store --env PNPM_STORE_DIR=/pnpm-store \
	--env CI=1 "$image" scripts/ci.sh
