#!/usr/bin/env bash
# After provision.sh: rsync the repo to the VPS and start the docker compose stack.
# Reads instance.json for the IP + SSH key.

set -euo pipefail

MANIFEST="$(dirname "$0")/instance.json"
if [ ! -f "$MANIFEST" ]; then
  echo "ERROR: $MANIFEST missing. Run provision.sh first." >&2
  exit 1
fi

IP=$(jq -r '.publicIPv4' "$MANIFEST")
KEY=$(jq -r '.sshKeyPath' "$MANIFEST")
REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

echo ">> Waiting for SSH on $IP …"
for i in $(seq 1 30); do
  if ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 -i "$KEY" ubuntu@"$IP" 'echo up' >/dev/null 2>&1; then
    echo "   up"
    break
  fi
  sleep 5
done

echo ">> Rsyncing repo to /opt/halalwallet/ on $IP …"
rsync -azP --delete \
  --exclude node_modules --exclude .next --exclude android \
  --exclude ios --exclude '.expo' --exclude '*.log' \
  --exclude apps/mobile/dist-verify --exclude apps/mobile/dist \
  --exclude '/storage/' --exclude '/apps/api/storage/' --exclude '.git' \
  -e "ssh -i $KEY" \
  "$REPO_ROOT"/ ubuntu@"$IP":/opt/halalwallet/

echo ">> Bootstrap on the box …"
ssh -i "$KEY" ubuntu@"$IP" bash -lc 'cd /opt/halalwallet && bash deploy/ovh/bootstrap.sh'
