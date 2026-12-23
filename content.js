// Inside an installed PWA window, hand off clicks on external links to Firefox
// directly from the page, so Chromium never opens a browser tab/window for
// them. Links the app handles itself (it calls preventDefault, e.g. Telegram's
// t.me links) are left alone; anything it then opens via window.open is
// caught by main.js.

const SCHEME = "firefox-open:";

function inAppWindow() {
  return matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)").matches;
}

let enabled = true;
function setEnabled(value) {
  enabled = value ?? true;
  // Let main.js (page world, no chrome.* access) see the toggle. Only in app
  // windows, so ordinary websites can't detect the extension.
  if (inAppWindow()) document.documentElement.dataset.openInFirefox = enabled ? "on" : "off";
}
chrome.storage.local.get("enabled", (items) => setEnabled(items.enabled));
chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled) setEnabled(changes.enabled.newValue);
});

function getLink(event) {
  for (const el of event.composedPath()) {
    if (el instanceof HTMLAnchorElement || el instanceof HTMLAreaElement) {
      if (el.href) return { href: el.href, target: el.target };
    } else if (el instanceof SVGAElement && el.href?.baseVal) {
      return { href: new URL(el.href.baseVal, location.href).href, target: el.target?.baseVal };
    }
  }
  return null;
}

function handle(event) {
  if (!enabled) return;
  if (!inAppWindow()) return;
  if (event.defaultPrevented) return;
  if (event.type === "auxclick" && event.button !== 1) return;

  const link = getLink(event);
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

// Remember POST forms submitted to a new tab, so background.js can leave that
// tab in Chromium. form.submit() fires no submit event; main.js signals it.
let lastFormPost = -Infinity;
function noteFormPost(event) {
  if (event.defaultPrevented) return;
  const form = event.composedPath()[0];
  if (!(form instanceof HTMLFormElement)) return;
  const button = event.submitter;
  const method = button?.getAttribute("formmethod") ?? form.getAttribute("method") ?? "";
  const target = button?.getAttribute("formtarget") ?? form.getAttribute("target") ?? "";
  if (/^post$/i.test(method) && target && !/^_(self|parent|top)$/i.test(target)) {
    lastFormPost = performance.now();
  }
}
addEventListener("submit", noteFormPost);
addEventListener("open-in-firefox-submit", noteFormPost);

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message === "recent-form-post") reply(performance.now() - lastFormPost < 2000);
});
