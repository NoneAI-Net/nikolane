#!/bin/bash
# The demo of Nikolane with an invented car.   ./demo.sh start | reset | stop
set -euo pipefail; umask 077; cd "$(dirname "$0")"
secret() { head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
[ -f .env ] || printf 'ADMIN_PASS=%s\nDEMO_PASS=demo\nDEMO_PORT=14090\nDEMO_TZ=Europe/Berlin\n# Public name, if a tunnel or proxy with HTTPS stands in front\nDEMO_HOST=\n' "$(secret | cut -c1-20)" > .env
dc() { docker compose -p "${DEMO_PROJECT:-nikolane-demo}" --env-file .env -f compose.yml "$@"; }
case "${1:-start}" in
  start) dc build -q webapp; dc up -d --wait; echo "http://127.0.0.1:$(sed -n 's/^DEMO_PORT=//p' .env)   name: demo   The passwords are in demo/.env (DEMO_PASS; ADMIN_PASS for the account admin)";;
  reset) dc restart webapp; dc up -d --wait;;
  stop) dc down;;
  *) sed -n 2p "$0"; exit 1;;
esac
