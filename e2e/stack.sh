#!/usr/bin/env bash
# Runs the backend with its own Authentik and test users for the e2e tests.
#
#   e2e/stack.sh up     start it, or update it after a change
#   e2e/stack.sh down   stop it and delete its data
#   e2e/stack.sh logs   (or any other docker compose command)
#
# BACKEND_DIR is the checkout of github.com/ihulsbus/cookbook, by default ../backend.
set -euo pipefail

E2E_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$(cd "${BACKEND_DIR:-$E2E_DIR/../../backend}" && pwd)"
STATE="$E2E_DIR/.stack"
E2E_CONFIG="$STATE/config"
export E2E_DIR E2E_CONFIG

# Random secrets, made once and only used on this machine. Playwright reads the users' password from here.
if [[ ! -f "$STATE/.env" ]]; then
  mkdir -p "$STATE"
  for name in AUTHENTIK_DB_PASSWORD AUTHENTIK_SECRET_KEY AUTHENTIK_ADMIN_PASSWORD AUTHENTIK_TOKEN USER_PASSWORD; do
    echo "E2E_$name=$(openssl rand -hex 24)"
  done > "$STATE/.env"
fi
set -a
source "$STATE/.env"
set +a

compose() {
  docker compose --project-directory "$BACKEND_DIR" -f "$BACKEND_DIR/docker-compose.yml" -f "$E2E_DIR/docker-compose.yml" "$@"
}

# The backend's example configuration, pointed at the local Authentik.
write_config() {
  local example service
  for example in "$BACKEND_DIR"/docker/config/*/config.yaml.example; do
    service="$(basename "$(dirname "$example")")"
    mkdir -p "$E2E_CONFIG/$service"
    sed -e 's|https://auth.gourmedy.com/|http://auth.localhost:9100/|' \
      -e "s|apiToken: \"\"|apiToken: \"$E2E_AUTHENTIK_TOKEN\"|" \
      "$example" > "$E2E_CONFIG/$service/config.yaml"
  done
}

# Without a token every service the app uses answers 401 once it runs. Until then Traefik answers 404 or 502.
wait_for_services() {
  local path status
  for path in recipe metadata/tag ingredient instruction/search images/search user/me/households notification bff/recipes; do
    for _ in {1..60}; do
      status="$(curl -s -o /dev/null -w '%{http_code}' "http://localhost/api/v2/$path" || true)"
      [[ "$status" == 401 ]] && continue 2
      sleep 1
    done
    echo "/api/v2/$path does not work: it answers $status. See: $0 logs" >&2
    return 1
  done
}

case "${1:-}" in
  up)
    write_config
    compose up --detach --wait --wait-timeout 420
    wait_for_services
    echo "The backend is ready on http://localhost"
    ;;
  down)
    compose down --volumes
    rm -rf "$STATE"
    ;;
  '')
    echo "usage: $0 up | down | <docker compose command>" >&2
    exit 2
    ;;
  *)
    compose "$@"
    ;;
esac
