// Links opened *from* a PWA (or other non-normal window) are handed to Firefox
// through the firefox-open: scheme (registered on the host by
// firefox-open.desktop). Tabs you open yourself in a normal browser window,
// and anything you navigate to from them, stay in Chromium.

const SCHEME = "firefox-open:";

// Tabs spawned by a PWA (or still being checked) whose first navigation
// hasn't reached an http(s) URL yet (e.g. window.open() followed by setting
// location). Maps tabId -> { shouldRedirect: Promise<boolean>, timer }.
const pending = new Map();

function dropPending(tabId) {
  const entry = pending.get(tabId);
  if (!entry) return;
  clearTimeout(entry.timer);
  pending.delete(tabId);
}

function trackPending(tabId, shouldRedirect) {
  dropPending(tabId);
  const timer = setTimeout(() => pending.delete(tabId), 10000);
  pending.set(tabId, { shouldRedirect, timer });
}

async function isEnabled() {
  const { enabled = true } = await chrome.storage.local.get("enabled");
  return enabled;
}

async function updateBadge() {
  const on = await isEnabled();
  await chrome.action.setBadgeText({ text: on ? "" : "OFF" });
  await chrome.action.setTitle({
    title: on ? "Open in Firefox: ON (click to pause)" : "Open in Firefox: PAUSED (click to resume)",
  });
}

chrome.action.onClicked.addListener(async () => {
  await chrome.storage.local.set({ enabled: !(await isEnabled()) });
  await updateBadge();
});
chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(updateBadge);

async function sendToFirefox(tabId, url) {
  dropPending(tabId);
  try {
    await chrome.tabs.update(tabId, { url: SCHEME + url });
  } catch {
    return;
  }
  // Give Chromium time to hand the URL to the portal before closing the tab
  // (closing the last tab also closes the window it was opened in).
  setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), 1500);
}

async function openedFromPwa(sourceTabId) {
  try {
    const source = await chrome.tabs.get(sourceTabId);
    const win = await chrome.windows.get(source.windowId);
    return win.type !== "normal";
  } catch {
    return false;
  }
}

chrome.webNavigation.onCreatedNavigationTarget.addListener(({ sourceTabId, tabId, url }) => {
  const shouldRedirect = (async () =>
    (await isEnabled()) && (await openedFromPwa(sourceTabId)))();

  if (/^https?:/i.test(url)) {
    shouldRedirect.then((ok) => {
      if (ok) sendToFirefox(tabId, url);
    });
  } else {
    // Register synchronously so a fast onBeforeNavigate isn't missed while
    // isEnabled()/openedFromPwa() are still resolving.
    trackPending(tabId, shouldRedirect);
    shouldRedirect.then((ok) => {
      if (!ok) dropPending(tabId);
    });
  }
});

chrome.webNavigation.onBeforeNavigate.addListener(async ({ tabId, frameId, url }) => {
  if (frameId !== 0 || !/^https?:/i.test(url)) return;
  const entry = pending.get(tabId);
  if (!entry) return;
  if (await entry.shouldRedirect) {
    if (pending.has(tabId)) await sendToFirefox(tabId, url);
  } else {
    dropPending(tabId);
  }
});
