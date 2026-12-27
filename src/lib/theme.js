/*
 * Light / dark theme.
 *
 * The theme is the `data-bs-theme` attribute on <html> ("light" or "dark"). Bootstrap reads
 * that attribute for its own components, and src/assets/css/theme.css uses it for the
 * template's colour variables. public/theme-init.js sets it before first paint; this module
 * keeps it in sync afterwards.
 *
 * Until the visitor picks a theme with the toggle, the site follows the operating system.
 * After that their choice is remembered in localStorage (it is not sensitive, and it is not
 * sent anywhere).
 */

const KEY = 'resume-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
// Used for <meta name="theme-color"> (the browser toolbar colour on phones).
const BROWSER_COLOR = { light: '#ffffff', dark: '#0e1319' };
const SWITCH_CLASS = 'theme-switching';
const SWITCH_MS = 700;

const listeners = new Set();
let switchTimer = 0;
let started = false;

function readStored() {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function apply(theme) {
  const root = document.documentElement;
  root.setAttribute('data-bs-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_COLOR[theme]);
}

function notify() {
  listeners.forEach((listener) => listener());
}

/** The theme that is on screen right now. */
export function getTheme() {
  return document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light';
}

/** For React's useSyncExternalStore. */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Colours fade for a moment while the theme changes (see theme.css). The class is only
 * present during that moment, so normal hover effects are not slowed down the rest of the time.
 */
function fadeColours() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add(SWITCH_CLASS);
  window.clearTimeout(switchTimer);
  switchTimer = window.setTimeout(() => root.classList.remove(SWITCH_CLASS), SWITCH_MS);
}

/** Switch theme because the visitor asked for it, and remember the choice. */
export function setTheme(theme) {
  if (theme !== 'dark' && theme !== 'light') return;
  if (theme === getTheme()) return;
  fadeColours();
  apply(theme);
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // Storage blocked: the choice still applies until the page is reloaded.
  }
  notify();
}

/** Call once at start-up (src/main.jsx). */
export function initTheme() {
  if (started) return;
  started = true;
  apply(readStored() ?? systemTheme());

  // Following the operating system, as long as the visitor has not chosen a theme themselves.
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', () => {
    if (readStored()) return;
    fadeColours();
    apply(systemTheme());
    notify();
  });

  // The visitor changed the theme in another tab.
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY && event.key !== null) return;
    fadeColours();
    apply(readStored() ?? systemTheme());
    notify();
  });
}
