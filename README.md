# Open PWA links in Firefox

Use Chromium only for installed web apps (WhatsApp, Telegram, …) and have every
link you click in them open in Firefox instead of a Chromium tab.

**No native messaging host, no background helper.** Just a Chromium extension
and a one-line URL-scheme registration.

## How it works

1. The extension rewrites the link to `firefox-open:https://…`.
2. Chromium doesn't know that scheme, so it hands it to the desktop: via
   `xdg-open`, or via the XDG desktop portal when Chromium runs as a Flatpak.
3. `install.sh` registered a `.desktop` file for `x-scheme-handler/firefox-open`,
   which strips the prefix and runs `firefox --new-tab <url>`.

Only links opened *from PWA windows* are redirected. Tabs you open yourself in
a normal Chromium window keep working as usual.

Inside PWA windows, link clicks and `window.open()` calls are intercepted in the
page itself, so no Chromium window flashes up. Anything that still ends up in a
new browser tab is redirected and the tab closed.

## Install

```sh
./install.sh
```

Then, in Chromium: `chrome://extensions` → enable Developer mode → **Load
unpacked** → select this folder. Reload your open PWA windows (Ctrl+R).

The first time each PWA opens a link, Chromium asks "Open xdg-open?". Tick
**Always allow**.

The extension ID is pinned via the manifest `key`
(`deghhbchifbhlpjgkigijafibhlehiak`), so those approvals survive reinstalls.

Click the toolbar icon to pause or resume redirection.

## Uninstall

```sh
./install.sh --uninstall
```

Then remove the extension in `chrome://extensions`.

## Notes

- Tested on Fedora (KDE Plasma, Wayland) with Flatpak Chromium 156 and Flatpak
  Firefox 159. `install.sh` uses Flatpak Firefox if installed, otherwise
  `firefox` on `PATH`.
- Linux only. The same idea works on Windows (registry protocol handler) or
  macOS (app bundle), but isn't implemented here.
- On KDE Wayland, focus-stealing prevention may keep Firefox in the background.
  To fix that, add a window rule for `org.mozilla.firefox`: Focus stealing
  prevention → Force → None.
- After updating the extension, reload the PWA windows. Content scripts are
  only injected on page load.

## License

MIT
