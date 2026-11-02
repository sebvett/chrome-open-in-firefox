#!/bin/sh
# Registers the firefox-open: URL scheme for the current user, so that
# firefox-open:https://example.com opens https://example.com in Firefox.
#
#   ./install.sh             install (uses Flatpak Firefox if present, else `firefox`)
#   ./install.sh --uninstall remove it again
set -eu

apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
desktop="$apps/firefox-open.desktop"

if [ "${1:-}" = "--uninstall" ]; then
  rm -f "$desktop"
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

mkdir -p "$apps"
cat > "$desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Open in Firefox (URL handler)
NoDisplay=true
Exec=sh -c "exec $firefox --new-tab \\\\"\\\\\${1#firefox-open:}\\\\"" sh %u
MimeType=x-scheme-handler/firefox-open;
EOF

update-desktop-database "$apps" 2>/dev/null || true
xdg-mime default firefox-open.desktop x-scheme-handler/firefox-open

echo "Installed $desktop (launches: $firefox)"
