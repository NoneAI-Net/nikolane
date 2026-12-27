#!/bin/bash
# Tests the whole installation in Docker: the app gets 60 invented days, is asked for them, and records another drive.
# Uses its own project "nikolane2-test" and removes it afterwards.
#   test/run.sh          run the tests
#   test/run.sh --keep   leave everything running, for a look at http://localhost:24080
set -euo pipefail
cd "$(dirname "$0")/.."
KEEP=; [ "${1:-}" != --keep ] || KEEP=1
ENV=$(mktemp); printf 'TIMEZONE=Europe/Paris\nAPP_PORT=24080\nPUBLIC_HOST=car.example.com\nPROXY=proxy\n' > "$ENV"
dc() { docker compose -p nikolane2-test --env-file "$ENV" -f docker-compose.yml -f test/compose.yml "$@"; }
stop() { code=$?; [ $code -eq 0 ] || dc logs --tail 40 || true; [ -n "$KEEP" ] && [ $code -eq 0 ] || dc --profile test down -v --remove-orphans >/dev/null 2>&1 || true; rm -f "$ENV"; exit $code; }
trap stop EXIT
export COMPOSE_PROGRESS=quiet
dc --profile test down -v --remove-orphans >/dev/null 2>&1 || true
chmod -R a+rX server web contract test
[ -n "${SKIP_BUILD:-}" ] || dc build -q webapp
dc run --rm -T filler
dc up -d --no-build --wait webapp
CODE=$(dc exec -T webapp node --disable-warning=ExperimentalWarning setup-code.js); export CODE
dc run --rm -T tester
# The same data once more, with the pages and the server in two containers.
split() { docker compose -p nikolane2-test --env-file "$ENV" -f docker-compose.yml -f docker-compose.split.yml -f test/compose.yml "$@"; }
[ -n "${SKIP_BUILD:-}" ] || split build -q webapp web
split up -d --no-build --wait webapp web
split run --rm -T --no-deps tester node --disable-warning=ExperimentalWarning --test --test-force-exit /app/server/test/split.mjs
[ -z "$KEEP" ] || { split rm -sf web >/dev/null; dc up -d --no-build --wait webapp; }
[ -z "$KEEP" ] || echo "http://localhost:24080  name: demo  password: demo-only   Remove it with: docker compose -p nikolane2-test down -v"
