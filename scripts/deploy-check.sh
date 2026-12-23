#!/usr/bin/env bash
# Checks before a one-click deploy (used by scripts/deploy.cmd), then runs scripts/deploy.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=${DEPLOY_HOST:-ubuntu@3.7.232.71}
KEY=${DEPLOY_KEY:-$HOME/.ssh/playroom_lightsail}
stop() { echo; echo "NOT DEPLOYED: $1"; exit 1; }

[ "$(git branch --show-current)" = main ] || stop "switch to the main branch first."
[ -z "$(git status --porcelain)" ] || { git status --short; stop "commit the changes above first."; }
git fetch -q origin main || stop "could not reach GitHub to check for newer code."
git merge-base --is-ancestor origin/main HEAD || stop "GitHub has newer code. Run 'git pull' first."
LIVE=$(ssh -i "$KEY" -o BatchMode=yes -o ConnectTimeout=20 "$HOST" 'sudo -n cat /opt/playroom/DEPLOYED') ||
  stop "could not sign in to the server or read its version. The live site was not touched."

echo "Live now: $LIVE"
if [ "$LIVE" = "$(git rev-parse --short HEAD)" ]; then echo "Already up to date, nothing to deploy."; exit 0; fi
echo "Going live:"
git log --format='  %h %s' "$LIVE..HEAD" 2>/dev/null || echo "  $(git log -1 --format='%h %s')"
echo
[ "${1:-}" != --check ] || { echo "Check only, nothing deployed."; exit 0; }
scripts/deploy.sh || { echo; echo "DEPLOY FAILED: see the messages above."; exit 1; }
