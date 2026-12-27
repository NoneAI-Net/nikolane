#!/bin/bash
# Sets up Nikolane: asks a few questions, writes .env and starts the containers. Safe to run again.
# Works with the old bash of macOS (3.2), Linux, and WSL on Windows.
set -euo pipefail
cd "$(dirname "$0")"

usage() { cat <<'U'
./install.sh [options]
  --yes              ask nothing and take the suggested answers
  --lang en|zh|de    language of the questions
Suggested answers can be set beforehand: TIMEZONE, APP_PORT, LAN_HOSTS, PUBLIC_HOST, PROXY
U
}
YES=; LANGUAGE=
while [ $# -gt 0 ]; do case "$1" in
  --yes) YES=1;;
  --lang) [ $# -gt 1 ] || { usage; exit 2; }; LANGUAGE=$2; shift;;
  -h|--help) usage; exit 0;; *) usage; exit 2;; esac; shift; done
[ -n "$LANGUAGE" ] || LANGUAGE=${LC_ALL:-${LC_MESSAGES:-${LANG:-en}}}
t() { case "$LANGUAGE" in zh*) printf '%s' "$2";; de*) printf '%s' "$3";; *) printf '%s' "$1";; esac; }
say() { t "$@"; echo; }
die() { { printf '\n'; t "$@"; echo; } >&2; exit 1; }

# ask VARIABLE SUGGESTION "en" "zh" "de"
ask() {
  local var=$1 def=$2 answer=; shift 2
  if [ -z "$YES" ]; then
    { t "$@"; [ -n "$def" ] && printf ' [%s]' "$def"; printf ': '; } >&2
    IFS= read -r answer || die "No input. Use --yes to take the suggested answers." "没有输入。用 --yes 可以直接采用建议值。" "Keine Eingabe. Mit --yes werden die Vorschläge übernommen."
  fi
  printf -v "$var" '%s' "${answer:-$def}"
}
yes_no() { local a; ask a "$1" "$2" "$3" "$4"; case "$a" in y*|Y*|j*|J*|是*) return 0;; *) return 1;; esac; }

command -v docker >/dev/null || die "Docker is missing. Install it first: https://docs.docker.com/get-docker/" "没有找到 Docker，请先安装：https://docs.docker.com/get-docker/" "Docker fehlt. Bitte zuerst installieren: https://docs.docker.com/get-docker/"
docker info >/dev/null 2>&1 || die "Docker is not running, or you may not use it. Start Docker and try again." "Docker 没有运行，或当前用户没有权限。请启动 Docker 后再试。" "Docker läuft nicht, oder dir fehlt die Berechtigung. Starte Docker und versuche es erneut."
docker compose version >/dev/null 2>&1 || die "Docker Compose (version 2) is missing: https://docs.docker.com/compose/install/" "没有找到 Docker Compose 第 2 版：https://docs.docker.com/compose/install/" "Docker Compose (Version 2) fehlt: https://docs.docker.com/compose/install/"

port_free() { ! (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
next_free() { local p=$1; while ! port_free "$p"; do p=$((p + 1)); done; printf '%s' "$p"; }
# ask_port VARIABLE SUGGESTION NAME
TAKEN=' '
ask_port() {
  local p def; def=$(next_free "$2")
  while :; do
    ask p "$def" "Port for $3" "$3 的端口" "Port für $3"
    if ! [[ "$p" =~ ^[1-9][0-9]{1,4}$ ]] || [ "$p" -gt 65535 ]; then say "Not a port: $p" "不是有效端口：$p" "Kein gültiger Port: $p"
    elif [[ "$TAKEN" == *" $p "* ]] || ! port_free "$p"; then say "Port $p is in use." "端口 $p 已被占用。" "Port $p ist belegt."
    else break; fi
    [ -z "$YES" ] || exit 1
  done
  TAKEN="$TAKEN$p "; printf -v "$1" '%s' "$p"
}
zone_here() {
  local z=; if [ -L /etc/localtime ]; then z=$(readlink /etc/localtime); z=${z#*zoneinfo/}; elif [ -r /etc/timezone ]; then z=$(cat /etc/timezone); fi
  [[ "$z" =~ ^[A-Za-z0-9_+-]+(/[A-Za-z0-9_+-]+)*$ ]] && printf '%s' "$z" || printf UTC
}
address_here() {
  local a=; if [ "$(uname)" = Darwin ]; then a=$(ipconfig getifaddr "$(route -n get default 2>/dev/null | awk '/interface:/ { print $2 }')" 2>/dev/null || true)
  else a=$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -n 1); fi
  printf '%s' "$a"
}
hosts_ok() { [[ "$1" =~ ^[A-Za-z0-9.,-]*$ ]]; }

if [ -f .env ]; then
  say "Using the settings in .env. (To start over, see the README.)" "使用 .env 里已有的设置。（重新开始的方法见 README。）" "Die Einstellungen in .env werden verwendet. (Neu anfangen: siehe README.)"
else
  say "Welcome to Nikolane. Press Enter to accept a suggestion in [ ]." "欢迎使用 Nikolane。直接按回车即采用 [ ] 里的建议值。" "Willkommen bei Nikolane. Mit Enter übernimmst du den Vorschlag in [ ]."
  ZONE=${TIMEZONE:-}
  while :; do
    ask ZONE "${ZONE:-$(zone_here)}" "Time zone" "时区" "Zeitzone"
    if [[ "$ZONE" =~ ^[A-Za-z0-9_+-]+(/[A-Za-z0-9_+-]+)*$ ]] && { [ ! -d /usr/share/zoneinfo ] || [ -f "/usr/share/zoneinfo/$ZONE" ]; }; then break; fi
    say "Unknown time zone: $ZONE (example: Europe/Paris)" "没有这个时区：$ZONE（例如 Europe/Paris）" "Unbekannte Zeitzone: $ZONE (Beispiel: Europe/Paris)"; ZONE=; [ -z "$YES" ] || exit 1
  done
  ask_port P_APP "${APP_PORT:-14080}" Nikolane

  LAN=${LAN_HOSTS:-}; BIND=127.0.0.1
  if [ -n "$LAN" ] || { [ -z "$YES" ] && yes_no n "Open Nikolane from other devices in your home network? The connection is not encrypted. (y/n)" "要让家里的其他设备打开 Nikolane 吗？连接不加密。(y/n)" "Nikolane von anderen Geräten im Heimnetz öffnen? Die Verbindung ist unverschlüsselt. (j/n)"; }; then
    while :; do
      ask LAN "${LAN:-$(address_here)}" "Address or name of this computer (several: separate with commas)" "这台电脑的地址或名称（多个用逗号分开）" "Adresse oder Name dieses Computers (mehrere mit Komma trennen)"
      [ -n "$LAN" ] && hosts_ok "$LAN" && break; say "Please enter it without http:// and port." "请不要包含 http:// 和端口。" "Bitte ohne http:// und Port eingeben."; LAN=; [ -z "$YES" ] || exit 1
    done
    BIND=0.0.0.0
  fi
  PUBLIC=${PUBLIC_HOST:-}; FRONT=${PROXY:-cloudflare}
  while :; do
    ask PUBLIC "$PUBLIC" "Public name if the app is opened from the internet, for example car.example.com (empty: no)" "如果要从外网打开，填写域名，例如 car.example.com（留空表示不用）" "Öffentlicher Name, falls die App aus dem Internet geöffnet wird, z. B. car.example.com (leer: nein)"
    hosts_ok "$PUBLIC" && break; say "Please enter it without https://." "请不要包含 https://。" "Bitte ohne https:// eingeben."; PUBLIC=; [ -z "$YES" ] || exit 1
  done
  if [ -n "$PUBLIC" ]; then
    while :; do
      ask FRONT "$FRONT" "What stands in front of it: cloudflare (Cloudflare Tunnel) or proxy (another reverse proxy)" "前面用的是 cloudflare（Cloudflare Tunnel）还是 proxy（其他反向代理）" "Was steht davor: cloudflare (Cloudflare Tunnel) oder proxy (anderer Reverse Proxy)"
      case "$FRONT" in cloudflare|proxy) break;; esac; FRONT=cloudflare; [ -z "$YES" ] || exit 1
    done
  fi

  {
    echo "# Written by install.sh. The meaning of each line stands in .env.example."
    echo "TIMEZONE=$ZONE"; echo "APP_PORT=$P_APP"; echo "APP_BIND=$BIND"; echo "LAN_HOSTS=$LAN"; echo "PUBLIC_HOST=$PUBLIC"; echo "PROXY=$FRONT"
  } > .env.new
  mv .env.new .env
  say "Settings written to .env" "设置已写入 .env" "Einstellungen in .env gespeichert"
fi

# Settings given for this run must not get in the way of those in .env.
unset TIMEZONE APP_PORT LAN_HOSTS PUBLIC_HOST PROXY APP_BIND
say "Starting. The first time takes a few minutes…" "正在启动，第一次需要几分钟……" "Wird gestartet. Beim ersten Mal dauert es einige Minuten …"
# The containers run as other users, who must be able to read these files even if they were unpacked for the owner only.
chmod -R a+rX server web contract
docker compose up -d --build --quiet-pull
port=$(sed -n 's/^APP_PORT=//p' .env); port=${port:-14080}
for _ in $(seq 60); do (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && docker compose exec -T webapp wget -qO /dev/null http://localhost:8080/ 2>/dev/null && ready=1 && break; sleep 2; done
[ -n "${ready:-}" ] || die "Nikolane does not answer yet. Look at: docker compose logs webapp" "Nikolane 还没有响应。请查看：docker compose logs webapp" "Nikolane antwortet noch nicht. Sieh nach mit: docker compose logs webapp"

echo
say "Nikolane is running:" "Nikolane 已运行：" "Nikolane läuft:"
echo "  http://localhost:$port"
IFS=, read -ra list <<< "$(sed -n 's/^LAN_HOSTS=//p' .env)"; for h in ${list[@]+"${list[@]}"}; do echo "  http://$h:$port"; done
IFS=, read -ra list <<< "$(sed -n 's/^PUBLIC_HOST=//p' .env)"; for h in ${list[@]+"${list[@]}"}; do echo "  https://$h"; done
if code=$(docker compose exec -T webapp node --disable-warning=ExperimentalWarning setup-code.js 2>/dev/null); then
  echo; say "Setup code: $code" "设置码：$code" "Einrichtungscode: $code"
  say "Open the page and enter this code to create your account." "打开页面，输入这个设置码来创建你的账号。" "Öffne die Seite und gib diesen Code ein, um dein Konto anzulegen."
fi
