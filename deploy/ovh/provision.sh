#!/usr/bin/env bash
# Provisions the Halal Wallet demo VPS on OVH.
#
# Usage:
#   1. Copy .env.example to ~/.zubbi-ovh.env and fill in the secrets.
#   2. `source ~/.zubbi-ovh.env`
#   3. `bash deploy/ovh/provision.sh`
#
# Side effects:
#   - Generates an ED25519 SSH keypair at ~/.ssh/halalwallet-deploy if missing.
#   - Uploads the public key to OVH under OVH_SSH_KEY_NAME (idempotent).
#   - POSTs to /cloud/project/<id>/instance to create the d2-2.
#   - Polls until ACTIVE and returns the IPv4.
#
# Costs: a d2-2 in GRA9 is ~€6/mo billed hourly. Don't forget to
# `cleanup.sh` when the demo is over.

set -euo pipefail

REQUIRED=(
  OVH_ENDPOINT OVH_APPLICATION_KEY OVH_APPLICATION_SECRET OVH_CONSUMER_KEY
  OVH_CLOUD_PROJECT_ID OVH_REGION OVH_FLAVOR OVH_IMAGE_NAME OVH_INSTANCE_NAME
)
for v in "${REQUIRED[@]}"; do
  if [ -z "${!v:-}" ]; then
    echo "ERROR: $v is not set. source ~/.zubbi-ovh.env first." >&2
    exit 1
  fi
done

case "$OVH_ENDPOINT" in
  ovh-eu) API_BASE="https://eu.api.ovh.com/1.0" ;;
  ovh-ca) API_BASE="https://ca.api.ovh.com/1.0" ;;
  ovh-us) API_BASE="https://api.us.ovhcloud.com/1.0" ;;
  *) echo "ERROR: unknown OVH_ENDPOINT $OVH_ENDPOINT" >&2; exit 1 ;;
esac

# --- Signed-request helper (OVH HMAC-SHA1 scheme) ---
ovh_request() {
  # $1 method (GET/POST/PUT/DELETE), $2 path, $3 body (or empty)
  local method="$1" path="$2" body="${3:-}"
  local url="${API_BASE}${path}"
  local ts
  ts=$(date +%s)
  local to_sign="${OVH_APPLICATION_SECRET}+${OVH_CONSUMER_KEY}+${method}+${url}+${body}+${ts}"
  local sig
  sig="\$1\$$(printf '%s' "$to_sign" | shasum -a 1 | awk '{print $1}')"
  if [ -n "$body" ]; then
    curl -sS -X "$method" "$url" \
      -H "X-Ovh-Application: $OVH_APPLICATION_KEY" \
      -H "X-Ovh-Consumer: $OVH_CONSUMER_KEY" \
      -H "X-Ovh-Timestamp: $ts" \
      -H "X-Ovh-Signature: $sig" \
      -H "Content-Type: application/json" \
      -d "$body"
  else
    curl -sS -X "$method" "$url" \
      -H "X-Ovh-Application: $OVH_APPLICATION_KEY" \
      -H "X-Ovh-Consumer: $OVH_CONSUMER_KEY" \
      -H "X-Ovh-Timestamp: $ts" \
      -H "X-Ovh-Signature: $sig"
  fi
}

# --- Step 1: SSH key (generate locally + upload to OVH if absent) ---
KEY_PATH="${HOME}/.ssh/halalwallet-deploy"
if [ ! -f "$KEY_PATH" ]; then
  echo ">> Generating SSH key at $KEY_PATH"
  ssh-keygen -t ed25519 -N "" -C "halalwallet-deploy" -f "$KEY_PATH"
fi
PUB_KEY=$(cat "${KEY_PATH}.pub")

echo ">> Uploading SSH key to OVH (idempotent)"
EXISTING_KEYS=$(ovh_request GET "/cloud/project/${OVH_CLOUD_PROJECT_ID}/sshkey")
EXISTING_ID=$(echo "$EXISTING_KEYS" | jq -r ".[] | select(.name==\"${OVH_SSH_KEY_NAME:-halalwallet-deploy}\") | .id" | head -1)
if [ -z "$EXISTING_ID" ] || [ "$EXISTING_ID" = "null" ]; then
  PAYLOAD=$(jq -nc --arg name "${OVH_SSH_KEY_NAME:-halalwallet-deploy}" --arg key "$PUB_KEY" --arg region "$OVH_REGION" \
    '{name:$name, publicKey:$key, region:$region}')
  KEY_RESP=$(ovh_request POST "/cloud/project/${OVH_CLOUD_PROJECT_ID}/sshkey" "$PAYLOAD")
  SSH_ID=$(echo "$KEY_RESP" | jq -r '.id')
  echo ">> Uploaded SSH key: $SSH_ID"
else
  SSH_ID="$EXISTING_ID"
  echo ">> Reusing existing SSH key: $SSH_ID"
fi

# --- Step 2: resolve image ID for the requested image name ---
echo ">> Resolving image ID for '${OVH_IMAGE_NAME}' in ${OVH_REGION}"
IMAGES=$(ovh_request GET "/cloud/project/${OVH_CLOUD_PROJECT_ID}/image?region=${OVH_REGION}&osType=linux")
IMAGE_ID=$(echo "$IMAGES" | jq -r ".[] | select(.name | startswith(\"${OVH_IMAGE_NAME}\")) | .id" | head -1)
if [ -z "$IMAGE_ID" ] || [ "$IMAGE_ID" = "null" ]; then
  echo "ERROR: no image matching '${OVH_IMAGE_NAME}' in ${OVH_REGION}" >&2
  exit 1
fi
echo "    image=$IMAGE_ID"

# --- Step 3: resolve flavor ID ---
echo ">> Resolving flavor ID for '${OVH_FLAVOR}' in ${OVH_REGION}"
FLAVORS=$(ovh_request GET "/cloud/project/${OVH_CLOUD_PROJECT_ID}/flavor?region=${OVH_REGION}")
FLAVOR_ID=$(echo "$FLAVORS" | jq -r ".[] | select(.name==\"${OVH_FLAVOR}\") | .id" | head -1)
if [ -z "$FLAVOR_ID" ] || [ "$FLAVOR_ID" = "null" ]; then
  echo "ERROR: no flavor '${OVH_FLAVOR}' in ${OVH_REGION}" >&2
  exit 1
fi
echo "    flavor=$FLAVOR_ID"

# --- Step 4: render cloud-init with our SSH pub key ---
CLOUD_INIT="$(sed "s|REPLACED_BY_PROVISION_SH|${PUB_KEY}|" "$(dirname "$0")/cloud-init.yaml")"
USER_DATA_B64=$(printf '%s' "$CLOUD_INIT" | base64)

# --- Step 5: create the instance ---
echo ">> Creating instance '${OVH_INSTANCE_NAME}' (${OVH_FLAVOR}, ${OVH_REGION})"
CREATE_PAYLOAD=$(jq -nc \
  --arg name "$OVH_INSTANCE_NAME" \
  --arg region "$OVH_REGION" \
  --arg flavor "$FLAVOR_ID" \
  --arg image "$IMAGE_ID" \
  --arg ssh "$SSH_ID" \
  --arg userdata "$USER_DATA_B64" \
  '{
    name: $name,
    region: $region,
    flavorId: $flavor,
    imageId: $image,
    sshKeyId: $ssh,
    monthlyBilling: false,
    userData: $userdata
  }')
CREATE_RESP=$(ovh_request POST "/cloud/project/${OVH_CLOUD_PROJECT_ID}/instance" "$CREATE_PAYLOAD")
INSTANCE_ID=$(echo "$CREATE_RESP" | jq -r '.id')
if [ -z "$INSTANCE_ID" ] || [ "$INSTANCE_ID" = "null" ]; then
  echo "ERROR: failed to create instance. Response:" >&2
  echo "$CREATE_RESP" >&2
  exit 1
fi
echo ">> Created instance $INSTANCE_ID, waiting for ACTIVE …"

# --- Step 6: poll until ACTIVE + has IPv4 ---
PUBLIC_IP=""
for i in $(seq 1 60); do
  STATUS_RESP=$(ovh_request GET "/cloud/project/${OVH_CLOUD_PROJECT_ID}/instance/${INSTANCE_ID}")
  STATUS=$(echo "$STATUS_RESP" | jq -r '.status')
  PUBLIC_IP=$(echo "$STATUS_RESP" | jq -r '.ipAddresses[]? | select(.type=="public" and .version==4) | .ip' | head -1)
  if [ "$STATUS" = "ACTIVE" ] && [ -n "$PUBLIC_IP" ] && [ "$PUBLIC_IP" != "null" ]; then
    echo ">> Instance ACTIVE — public IP: $PUBLIC_IP"
    break
  fi
  sleep 5
  echo "   … status=$STATUS ip=${PUBLIC_IP:-pending}"
done

if [ -z "$PUBLIC_IP" ] || [ "$PUBLIC_IP" = "null" ]; then
  echo "ERROR: timed out waiting for instance to become ACTIVE" >&2
  exit 1
fi

# --- Step 7: write deployment manifest ---
cat > "$(dirname "$0")/instance.json" <<EOF
{
  "instanceId": "$INSTANCE_ID",
  "projectId": "$OVH_CLOUD_PROJECT_ID",
  "region": "$OVH_REGION",
  "flavor": "$OVH_FLAVOR",
  "publicIPv4": "$PUBLIC_IP",
  "sshKeyPath": "$KEY_PATH",
  "ssh": "ssh -i $KEY_PATH ubuntu@$PUBLIC_IP",
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
EOF
echo "manifest -> $(dirname "$0")/instance.json"

echo ""
echo "Wait ~60s for cloud-init to finish, then:"
echo "  ssh -i $KEY_PATH ubuntu@$PUBLIC_IP"
echo "  (or run deploy/ovh/sync.sh next to push the code)"
