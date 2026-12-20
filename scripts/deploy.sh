#!/usr/bin/env bash
set -euo pipefail
: "${STORE_IMAGE:?Pass a locally loaded commit-tagged image}"
[[ "$STORE_IMAGE" =~ ^orbit-supply:[0-9a-f]{40}$ ]] || exit 2
docker compose config --quiet
docker image inspect "$STORE_IMAGE" >/dev/null
previous=$(docker compose ps -q store)
if [[ -n "$previous" ]]; then
  previous=$(docker inspect --format '{{.Config.Image}}' "$previous")
fi

if docker compose up -d --no-build --pull never --wait --wait-timeout 90 &&
   curl --fail --silent --show-error --max-time 10 "http://127.0.0.1:${STORE_PORT:-3000}/api/health" &&
   curl --fail --silent --show-error --max-time 10 "http://127.0.0.1:${STORE_PORT:-3000}/api/products" >/dev/null; then
  echo "Deployed $STORE_IMAGE"
else
  docker compose logs --tail 30 store
  if [[ -n "$previous" && "$previous" != "$STORE_IMAGE" ]]; then
    echo "Restoring $previous"
    STORE_IMAGE="$previous" docker compose up -d --no-build --pull never --wait --wait-timeout 90
  fi
  exit 1
fi
