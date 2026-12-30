#!/usr/bin/env bash
# Builds the site and runs all checks on it. CI runs this script in the Playwright container image,
# and then publishes the same build. To run it locally in the same image, use test-container.sh.
# Do not run it outside a container: it installs packages for the whole system.
set -euo pipefail

cd "$(dirname "$0")/.."

# Firefox does not start when a different user owns the home folder, as in GitHub Actions.
export HOME=/root

# Node 25 and later do not include corepack. Install the pnpm version of package.json.
npm install --global --no-fund --no-audit "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
pnpm install --frozen-lockfile ${PNPM_STORE_DIR:+--store-dir "$PNPM_STORE_DIR"}

# sclang compiles the SynthDefs. Firefox needs a sound server, or its audio clock stands still.
apt-get update
apt-get install -y --no-install-recommends supercollider-language pulseaudio
pulseaudio --start --exit-idle-time=-1 --load="module-null-sink" 2> /dev/null

pnpm lint
pnpm test
pnpm check
# sclang contains a browser, which stops as root when it has its sandbox.
BASE_PATH=/bongo QTWEBENGINE_DISABLE_SANDBOX=1 pnpm build
pnpm test:browser
