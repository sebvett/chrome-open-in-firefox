// Runs in the page's own JS world inside installed PWA windows. Apps like
// WhatsApp and Telegram handle link clicks themselves and call window.open(),
// which would make Chromium open a browser window; send those URLs to Firefox
// instead (matching content.js and background.js). content.js mirrors the
// on/off toggle onto <html>.

(() => {
  if (!matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)").matches) return;

  // window.open() can also navigate the app itself or one of its iframes; those
  // aren't new tabs.
  function opensInPlace(name) {
    if (/^_(self|parent|top)$/i.test(name)) return true;
    return !!name && [...document.querySelectorAll("iframe, frame")].some((f) => f.name === name);
  }

  const open = window.open;
  window.open = function (url, ...rest) {
    let target;
    try {
      target = url ? new URL(url, location.href) : null;
    } catch {}
    if (
      target &&
      /^https?:$/.test(target.protocol) &&
      !(target.origin === location.origin && opensInPlace(String(rest[0] ?? ""))) &&
      document.documentElement?.dataset?.openInFirefox !== "off"
    ) {
      const a = document.createElement("a");
      a.href = "firefox-open:" + target.href;
      a.click();
      return null;
    }
    return open.call(this, url, ...rest);
  };

  // form.submit() fires no submit event; tell content.js about it.
  const submit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (this instanceof HTMLFormElement) {
      this.dispatchEvent(new CustomEvent("open-in-firefox-submit", { bubbles: true, composed: true }));
    }
    return submit.call(this);
  };
})();
