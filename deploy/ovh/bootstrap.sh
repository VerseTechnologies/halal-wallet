#!/usr/bin/env bash
# Runs ON the VPS, in /opt/halalwallet/.
# Builds + boots the docker compose stack.
# Expects deploy/ovh/docker-compose.prod.yml + a generated .env.prod.

set -euo pipefail
cd /opt/halalwallet

ENVFILE=deploy/ovh/.env.prod
if [ ! -f "$ENVFILE" ]; then
  echo ">> Generating $ENVFILE"
  PUB_IP=$(curl -s https://api.ipify.org)
  RAND() { openssl rand -hex 32; }
  cat > "$ENVFILE" <<EOF
# Halal Wallet — VPS production env
PUBLIC_IP=$PUB_IP
API_PORT=4000
WEB_PORT=3000

DATABASE_URL=postgresql://zubbi:$(RAND)@postgres:5432/zubbi?schema=public
POSTGRES_USER=zubbi
POSTGRES_PASSWORD=$(grep DATABASE_URL "$ENVFILE" 2>/dev/null | sed -E 's|.*://zubbi:([^@]+)@.*|\1|' || RAND)
POSTGRES_DB=zubbi

JWT_ACCESS_SECRET=$(RAND)
JWT_REFRESH_SECRET=$(RAND)
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d

OTP_PROVIDER=console

STORAGE_DRIVER=local
STORAGE_LOCAL_DIR=/data/storage
STORAGE_PUBLIC_URL=http://$PUB_IP:4000/files

# OVH AI — paste your key here before docker compose up.
OVH_AI_ENDPOINT_URL=https://oai.endpoints.kepler.ai.cloud.ovh.net
OVH_AI_API_KEY=PASTE_OVH_AI_KEY_HERE
OVH_AI_TEXT_MODEL=Mixtral-8x22B-Instruct-v0.1
OVH_AI_EMBEDDING_MODEL=bge-multilingual-gemma2
OVH_AI_VISION_MODEL=Qwen2.5-VL-72B-Instruct

NEXT_PUBLIC_API_BASE_URL=http://$PUB_IP:4000
WEB_BASE_URL=http://$PUB_IP:3000
EOF
  echo "   wrote $ENVFILE — fill OVH_AI_API_KEY before continuing"
fi

# Pull base images + build + up
docker compose --env-file deploy/ovh/.env.prod -f deploy/ovh/docker-compose.prod.yml pull
docker compose --env-file deploy/ovh/.env.prod -f deploy/ovh/docker-compose.prod.yml build
docker compose --env-file deploy/ovh/.env.prod -f deploy/ovh/docker-compose.prod.yml up -d

echo ">> Waiting for API …"
for i in $(seq 1 60); do
  if curl -sf -m 2 http://localhost:4000/healthz >/dev/null; then
    echo "   API up"
    break
  fi
  sleep 5
done

echo ">> Migrating + seeding …"
docker compose --env-file deploy/ovh/.env.prod -f deploy/ovh/docker-compose.prod.yml exec -T api pnpm prisma migrate deploy
docker compose --env-file deploy/ovh/.env.prod -f deploy/ovh/docker-compose.prod.yml exec -T api pnpm db:seed || true

echo ""
echo "Done. Visit:"
echo "  Web: http://$(curl -s https://api.ipify.org):3000"
echo "  API: http://$(curl -s https://api.ipify.org):4000/healthz"
