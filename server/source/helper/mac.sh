#!/bin/sh
# Nikolane: helper for one sign-in to Tesla, for macOS.
# After the sign-in Tesla opens an address that begins with tesla://, which no browser can show. For a few minutes this
# script takes such addresses and hands them to the page of your Nikolane. It sees no password and no token, installs
# nothing that stays, and removes everything it made when it ends.
main() {
  set -eu; umask 077
  tesla='@TESLA@'; nikolane='@NIKOLANE@'; id=invalid.nikolane.signin
  services=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
  dir=$(mktemp -d "$HOME/Library/Application Support/nikolane-signin.XXXXXX") # macOS ignores apps in temporary folders
  app="$dir/Nikolane Sign-in.app"
  trap 'trap - EXIT; "$services" -u "$app" >/dev/null 2>&1 || true; rm -rf "${dir:?}"' EXIT
  trap 'exit 1' HUP INT TERM
  osacompile -o "$app" 2> "$dir/log" <<END || { cat "$dir/log"; exit 1; }
on open location address
  if address starts with "tesla://auth/callback?" then do shell script "/usr/bin/open " & quoted form of ("$nikolane/#tesla/" & address) & " && /usr/bin/touch " & quoted form of "$dir/done"
end open location
END
  plist="$app/Contents/Info.plist"
  plutil -replace CFBundleIdentifier -string "$id" "$plist"
  plutil -replace CFBundleName -string 'Nikolane Sign-in' "$plist"
  plutil -replace LSUIElement -bool YES "$plist"
  plutil -replace CFBundleURLTypes -json '[{"CFBundleURLName":"Tesla","CFBundleURLSchemes":["tesla"]}]' "$plist"
  codesign --force --sign - "$app" 2>/dev/null
  "$services" -f "$app"
  echo '@OPEN@'
  open "$tesla"
  echo '@WAIT@'
  left=@SECONDS@
  while [ ! -e "$dir/done" ] && [ "$left" -gt 0 ]; do sleep 1; left=$((left - 1)); done
  if [ -e "$dir/done" ]; then echo '@DONE@'; else echo '@LATE@'; exit 1; fi
}
main
