#!/bin/sh
# Registers the firefox-open: URL scheme for the current user, so that
# firefox-open:https://example.com opens https://example.com in Firefox.
#
#   ./install.sh             install (uses Flatpak Firefox if present, else `firefox`)
#   ./install.sh --uninstall remove it again
set -eu

data="${XDG_DATA_HOME:-$HOME/.local/share}"
apps="$data/applications"
handler_dir="$data/firefox-open"
handler="$handler_dir/open-url.sh"
desktop="$apps/firefox-open.desktop"

if [ "${1:-}" = "--uninstall" ]; then
  rm -f "$desktop" "$handler"
  rmdir "$handler_dir" 2>/dev/null || true
  update-desktop-database "$apps" 2>/dev/null || true
  echo "Removed $desktop"
  exit 0
fi

if flatpak info org.mozilla.firefox >/dev/null 2>&1; then
  firefox="flatpak run org.mozilla.firefox"
elif command -v firefox >/dev/null 2>&1; then
  firefox="firefox"
else
  echo "Firefox not found (neither Flatpak org.mozilla.firefox nor 'firefox' on PATH)" >&2
  exit 1
fi

# Launchers disagree on how to parse quotes in Exec=, so keep the logic in a
# script and Exec= trivial. A path that would need quoting gets it.
case "$handler" in
  *[\"\`\$\\%]*) echo "Unsupported character in $handler" >&2; exit 1 ;;
  *[!A-Za-z0-9/._-]*) exec_path="\"$handler\"" ;;
  *) exec_path="$handler" ;;
esac

mkdir -p "$apps" "$handler_dir"
cat > "$handler" <<EOF
#!/bin/sh
# Installed by chrome-open-in-firefox. Any web page can invoke firefox-open:, so
# accept only http(s) URLs. Never pass anything else on: Firefox would treat
# e.g. --remote-debugging-port=9222 as a command-line flag.
url="\${1#firefox-open:}"
case "\$url" in
  http://*|https://*) exec $firefox --new-tab "\$url" ;;
  *) echo "firefox-open: refusing non-http(s) URL" >&2; exit 1 ;;
esac
EOF
chmod 755 "$handler"

cat > "$desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Open in Firefox (URL handler)
NoDisplay=true
Exec=$exec_path %u
MimeType=x-scheme-handler/firefox-open;
EOF

update-desktop-database "$apps" 2>/dev/null || true
xdg-mime default firefox-open.desktop x-scheme-handler/firefox-open

echo "Installed $desktop (launches: $firefox)"
