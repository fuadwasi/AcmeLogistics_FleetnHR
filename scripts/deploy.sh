#!/usr/bin/env bash
# Deploy or update Acme Logistics on a Linux host with Docker.
# Usage: ./scripts/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

compose_file="docker-compose.prod.yml"
env_file=".env"

if [ ! -f "$env_file" ]; then
    echo "error: $env_file is missing. Copy .env.production.example to .env and fill it in." >&2
    exit 1
fi

if grep -q "CHANGE_ME" "$env_file"; then
    echo "error: $env_file still contains CHANGE_ME placeholders." >&2
    exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
    echo "error: docker compose v2 is required." >&2
    exit 1
fi

http_port="$(grep -E '^HTTP_PORT=' "$env_file" | tail -n1 | cut -d= -f2)"
http_port="${http_port:-80}"

echo "building images"
docker compose -f "$compose_file" build

echo "starting services"
docker compose -f "$compose_file" up -d --remove-orphans

echo "waiting for the API to become ready on port ${http_port}"
for _ in $(seq 1 90); do
    if curl -fsS "http://localhost:${http_port}/health/ready" >/dev/null 2>&1; then
        echo "ready: http://localhost:${http_port}/health/ready"
        docker compose -f "$compose_file" ps
        exit 0
    fi
    sleep 2
done

echo "error: the API did not become ready in 180 seconds" >&2
docker compose -f "$compose_file" ps || true
docker compose -f "$compose_file" logs --tail=80 api || true
exit 1
