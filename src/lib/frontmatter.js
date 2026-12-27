import { load, dump } from 'js-yaml';

// Shared by the Vite blog plugin (Node) and the /admin blog editor (browser).

const FRONT_MATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toDateString(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value ?? '').trim();
  return DATE_PATTERN.test(text) ? text : '';
}

export function toTagList(value) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(',');
  return list.map((t) => String(t).trim()).filter(Boolean);
}

/**
 * Parse a Markdown file with YAML front matter into a post object.
 * Throws if the front matter is not valid YAML or required fields are missing.
 */
export function parsePost(raw, slug) {
  const text = String(raw).replace(/^\uFEFF/, '');
  const match = text.match(FRONT_MATTER);
  const meta = match ? load(match[1]) || {} : {};
  if (typeof meta !== 'object' || Array.isArray(meta)) throw new Error('front matter must be a YAML mapping');
  const body = (match ? match[2] : text).replace(/^\s*\n/, '');

  const title = String(meta.title ?? '').trim();
  const date = toDateString(meta.date);
  if (!title) throw new Error('front matter is missing "title"');
  if (!date) throw new Error('front matter "date" must look like 2026-12-27');

  return {
    slug,
    title,
    date,
    tags: toTagList(meta.tags),
    summary: String(meta.summary ?? '').trim(),
    repo: String(meta.repo ?? '').trim(),
    draft: meta.draft === true,
    body,
  };
}

/** Turn a post object back into the Markdown file text (stable key order). */
export function serializePost(post) {
  const meta = {
    title: post.title,
    date: post.date,
    tags: toTagList(post.tags),
    summary: post.summary || '',
    repo: post.repo || '',
    draft: Boolean(post.draft),
  };
  const yaml = dump(meta, { lineWidth: -1, noRefs: true });
  return `---\n${yaml}---\n\n${String(post.body || '').trim()}\n`;
}

export function blankPost() {
  return {
    slug: '',
    title: '',
    date: new Date().toISOString().slice(0, 10),
    tags: [],
    summary: '',
    repo: '',
    draft: true,
    body: '',
  };
}
