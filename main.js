// Runs in the page's own JS world inside installed PWA windows. Apps like
// WhatsApp and Telegram handle link clicks themselves and call window.open(),
// which would make Chromium open a browser window; send those URLs to Firefox
// instead (matching content.js and background.js). content.js mirrors the
// on/off toggle onto <html>.

(() => {
  if (!matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)").matches) return;

  const open = window.open;
  window.open = function (url, ...rest) {
    let target;
    try {
      target = url ? new URL(url, location.href) : null;
    } catch {}
    if (
      target &&
      /^https?:$/.test(target.protocol) &&
      document.documentElement?.dataset?.openInFirefox !== "off"
    ) {
      const a = document.createElement("a");
      a.href = "firefox-open:" + target.href;
      a.click();
      return null;
    }
    return open.call(this, url, ...rest);
  };
})();
