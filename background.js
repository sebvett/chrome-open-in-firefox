// Links opened *from* a PWA (or other non-normal window) are handed to Firefox
// through the firefox-open: scheme (registered on the host by
// firefox-open.desktop). Tabs you open yourself in a normal browser window,
// and anything you navigate to from them, stay in Chromium.

const SCHEME = "firefox-open:";

// Tabs spawned by a PWA whose first navigation hasn't reached an http(s) URL
// yet (e.g. window.open() followed by setting location).
const pending = new Set();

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
  pending.delete(tabId);
  await chrome.tabs.update(tabId, { url: SCHEME + url });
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

chrome.webNavigation.onCreatedNavigationTarget.addListener(async ({ sourceTabId, tabId, url }) => {
  if (!(await isEnabled()) || !(await openedFromPwa(sourceTabId))) return;
  if (/^https?:/i.test(url)) {
    await sendToFirefox(tabId, url);
  } else {
    pending.add(tabId);
    setTimeout(() => pending.delete(tabId), 10000);
  }
});

chrome.webNavigation.onBeforeNavigate.addListener(async ({ tabId, frameId, url }) => {
  if (frameId === 0 && pending.has(tabId) && /^https?:/i.test(url)) {
    await sendToFirefox(tabId, url);
  }
});
