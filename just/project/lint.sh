#!/usr/bin/env bash
# Prettier, ESLint and svelte-check. With "correct", Prettier first writes its changes.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [ "${1:-check}" = correct ]; then
	pnpm format
fi
pnpm lint
pnpm check
