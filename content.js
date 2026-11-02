// Inside an installed PWA window, hand off clicks on external links to Firefox
// directly from the page, so Chromium never opens a browser tab/window for
// them. Links the app handles itself (it calls preventDefault, e.g. Telegram's
// t.me links) are left alone; anything it then opens via window.open is
// caught by main.js.

const SCHEME = "firefox-open:";

let enabled = true;
function setEnabled(value) {
  enabled = value ?? true;
  // Let main.js (page world, no chrome.* access) see the toggle.
  document.documentElement.dataset.openInFirefox = enabled ? "on" : "off";
}
chrome.storage.local.get("enabled", (items) => setEnabled(items.enabled));
chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled) setEnabled(changes.enabled.newValue);
});

function handle(event) {
  if (!enabled) return;
  if (!matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay)").matches) return;
  if (event.defaultPrevented) return;
  if (event.type === "auxclick" && event.button !== 1) return;

  const link = event.composedPath().find((el) => el instanceof HTMLAnchorElement && el.href);
  if (!link || !/^https?:/i.test(link.href)) return;
  if (new URL(link.href).origin === location.origin && link.target !== "_blank") return;

  const a = document.createElement("a");
  a.href = SCHEME + link.href;
  a.click();
  event.preventDefault();
  event.stopImmediatePropagation();
}

// Bubble phase on window: runs after the app's own handlers have had their say.
addEventListener("click", handle);
addEventListener("auxclick", handle);
