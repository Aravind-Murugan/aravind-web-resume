import site from '../content/site.json';
import resume from '../content/resume.json';
import skills from '../content/skills.json';
import services from '../content/services.json';
import posts from 'virtual:blog-posts';

export { site, resume, skills, services, posts };

const BASE = import.meta.env.BASE_URL || '/';

/** Path of a file in /public, taking the GitHub Pages base path into account. */
export function assetUrl(path) {
  const value = String(path || '');
  if (/^(https?:)?\/\//i.test(value) || value.startsWith('data:')) return value;
  return BASE + value.replace(/^\/+/, '');
}

/**
 * Only allow http(s) and mailto links that come from the content files, so a
 * `javascript:` URL typed into /admin can never end up in an href.
 */
export function safeUrl(url) {
  const value = String(url || '').trim();
  return /^(https?:\/\/|mailto:)/i.test(value) ? value : '#';
}

// `tel:` and `mailto:` link targets live in links.js (shared with the resume PDF builder).
export { telHref, mailHref } from './links.js';

/** Bootstrap Icons class names only (for example "bi-github"). */
export function safeIcon(name, fallback = 'bi-circle') {
  const value = String(name || '').trim();
  return /^bi-[a-z0-9-]+$/.test(value) ? value : fallback;
}

const COLORS = ['cyan', 'orange', 'teal', 'red', 'indigo', 'pink'];

export function safeColor(name, index = 0) {
  return COLORS.includes(name) ? name : COLORS[index % COLORS.length];
}

export function formatDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Sorted, unique tag list across all published posts. */
export function allTags(list = posts) {
  return [...new Set(list.flatMap((p) => p.tags))].sort((a, b) => a.localeCompare(b));
}
