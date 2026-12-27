#!/bin/bash
# Saves the app's data to backups/, without the connection to Tesla. Old backups are never deleted.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
mkdir -p backups
APP="backups/$(date +%Y%m%d-%H%M%S)-app.tar.gz"
trap 'rm -f "$APP.partial"' EXIT
# VACUUM INTO gives a consistent copy while the app is running.
docker compose exec -T webapp node --disable-warning=ExperimentalWarning -e '
const { DatabaseSync } = require("node:sqlite"), { existsSync, mkdirSync, rmSync } = require("node:fs");
rmSync("/data/backup", { recursive: true, force: true }); mkdirSync("/data/backup");
for (const n of ["auth", "history"]) if (existsSync(`/data/${n}.db`)) { const d = new DatabaseSync(`/data/${n}.db`); d.exec(`VACUUM INTO "/data/backup/${n}.db"`.replaceAll("\"", "\x27")); d.close(); }'
docker compose exec -T webapp tar -cz -C /data/backup . > "$APP.partial"
docker compose exec -T webapp rm -rf /data/backup
tar -tzf "$APP.partial" | grep auth.db >/dev/null || { echo "FAILED: the app data is incomplete"; exit 1; }
mv "$APP.partial" "$APP"; echo "OK  $APP"
echo "After restoring it on another computer, connect to Tesla again."
