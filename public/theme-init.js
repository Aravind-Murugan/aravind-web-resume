/*
 * Runs in <head>, before the page is painted, so a visitor who prefers the dark theme
 * never sees a white flash while the app loads. It is a separate file (not an inline
 * <script>) because the production Content-Security-Policy only allows scripts from
 * this site. Keep the storage key and colours in sync with src/lib/theme.js.
 */
(function () {
  function systemPrefersDark() {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  }

  function savedTheme() {
    try {
      var saved = window.localStorage.getItem('resume-theme');
      return saved === 'dark' || saved === 'light' ? saved : null;
    } catch {
      // Storage can be blocked (private mode, strict settings): fall back to the system setting.
      return null;
    }
  }

  var saved = savedTheme();
  var dark = saved ? saved === 'dark' : systemPrefersDark();

  document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0e1319' : '#ffffff');
})();
