#!/usr/bin/env bash
# Tears the demo VPS down so it stops accruing charges.
# Reads instance.json for the instance ID + project ID.

set -euo pipefail
source ~/.zubbi-ovh.env

MANIFEST="$(dirname "$0")/instance.json"
INSTANCE_ID=$(jq -r '.instanceId' "$MANIFEST")
PROJECT_ID=$(jq -r '.projectId' "$MANIFEST")

if [ -z "$INSTANCE_ID" ] || [ "$INSTANCE_ID" = "null" ]; then
  echo "no instance to delete" >&2
  exit 1
fi

# OVH signed request helper (mirrors provision.sh)
case "$OVH_ENDPOINT" in
  ovh-eu) API_BASE="https://eu.api.ovh.com/1.0" ;;
  *) echo "unsupported endpoint $OVH_ENDPOINT" >&2; exit 1 ;;
esac
ts=$(date +%s)
URL="${API_BASE}/cloud/project/${PROJECT_ID}/instance/${INSTANCE_ID}"
TO_SIGN="${OVH_APPLICATION_SECRET}+${OVH_CONSUMER_KEY}+DELETE+${URL}++${ts}"
SIG="\$1\$$(printf '%s' "$TO_SIGN" | shasum -a 1 | awk '{print $1}')"

read -p "Delete instance $INSTANCE_ID? Type 'yes' to confirm: " CONFIRM
[ "$CONFIRM" = "yes" ] || { echo "aborted"; exit 1; }

curl -sS -X DELETE "$URL" \
  -H "X-Ovh-Application: $OVH_APPLICATION_KEY" \
  -H "X-Ovh-Consumer: $OVH_CONSUMER_KEY" \
  -H "X-Ovh-Timestamp: $ts" \
  -H "X-Ovh-Signature: $SIG"

echo "Deleted. Remove $MANIFEST when you're done."
