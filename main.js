// Runs in the page's own JS world inside installed PWA windows. Apps like
// WhatsApp and Telegram handle link clicks themselves and call window.open(),
// which would make Chromium open a browser window; send those external URLs to
// Firefox instead. content.js mirrors the on/off toggle onto <html>.

(() => {
  if (!matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay)").matches) return;

  const open = window.open;
  window.open = function (url, ...rest) {
    let target;
    try {
      target = url ? new URL(url, location.href) : null;
    } catch {}
    if (
      target &&
      /^https?:$/.test(target.protocol) &&
      target.origin !== location.origin &&
      document.documentElement.dataset.openInFirefox !== "off"
    ) {
      const a = document.createElement("a");
      a.href = "firefox-open:" + target.href;
      a.click();
      return null;
    }
    return open.call(this, url, ...rest);
  };
})();
