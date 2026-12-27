#!/bin/sh
# Nikolane: helper for one sign-in to Tesla, for Linux with a desktop.
# After the sign-in Tesla opens an address that begins with tesla://, which no browser can show. For a few minutes this
# script takes such addresses and hands them to the page of your Nikolane. It sees no password and no token, installs
# nothing that stays, and removes everything it made when it ends.
main() {
  set -eu; umask 077
  tesla='@TESLA@'; nikolane='@NIKOLANE@'; name=nikolane-signin.desktop; scheme=x-scheme-handler/tesla
  command -v xdg-open >/dev/null && command -v xdg-mime >/dev/null || { echo 'xdg-utils?'; exit 1; }
  apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"; list="${XDG_CONFIG_HOME:-$HOME/.config}/mimeapps.list"
  before=$(xdg-mime query default $scheme 2>/dev/null || true); [ "$before" != $name ] || before=
  dir=$(mktemp -d "${TMPDIR:-/tmp}/nikolane-signin.XXXXXX")
  refresh() { update-desktop-database "$apps" >/dev/null 2>&1 || true; }
  clean() {
    trap - EXIT; rm -f "${apps:?}/${name:?}"
    if [ -n "$before" ]; then xdg-mime default "$before" $scheme || true
    elif [ -f "$list" ]; then { sed "/^x-scheme-handler\/tesla=$name;*\$/d" "$list" > "$dir/list" && cat "$dir/list" > "$list"; } || true; fi
    refresh; rm -rf "${dir:?}"
  }
  trap clean EXIT
  trap 'exit 1' HUP INT TERM
  cat > "$dir/return.sh" <<END
case "\$1" in 'tesla://auth/callback?'*) xdg-open "$nikolane/#tesla/\$1"; : > '$dir/done';; esac
END
  mkdir -p "$apps"
  cat > "$apps/$name" <<END
[Desktop Entry]
Type=Application
Name=Nikolane Sign-in
Exec=/bin/sh $dir/return.sh %u
MimeType=$scheme;
NoDisplay=true
END
  refresh; xdg-mime default $name $scheme
  echo '@OPEN@'
  xdg-open "$tesla" >/dev/null 2>&1 &
  echo '@WAIT@'
  left=@SECONDS@
  while [ ! -e "$dir/done" ] && [ "$left" -gt 0 ]; do sleep 1; left=$((left - 1)); done
  if [ -e "$dir/done" ]; then echo '@DONE@'; else echo '@LATE@'; exit 1; fi
}
main
