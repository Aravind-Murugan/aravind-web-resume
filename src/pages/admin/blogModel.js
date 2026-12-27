import { SLUG_PATTERN, DATE_PATTERN, toTagList } from '../../lib/frontmatter.js';
import { BLOG_DIR } from './schemas.js';

// An "entry" is one blog post as the admin page tracks it:
//   { id, post, original, sha, deleted }
//   post      the version being edited
//   original  the version that was loaded from GitHub (null for a post that is new)
//   sha       the Git blob sha of the file when it was loaded (null for a new post)
//   deleted   true when an existing post is staged for deletion

export const blogPath = (slug) => `${BLOG_DIR}/${slug}.md`;

export function normalise(post) {
  return {
    title: String(post.title || '').trim(),
    date: String(post.date || '').trim(),
    tags: toTagList(post.tags),
    summary: String(post.summary || '').trim(),
    repo: String(post.repo || '').trim(),
    draft: Boolean(post.draft),
    body: String(post.body || '').trim(),
  };
}

export function isChanged(entry) {
  if (entry.deleted) return true;
  if (!entry.original) return true;
  return JSON.stringify(normalise(entry.post)) !== JSON.stringify(normalise(entry.original));
}

/** Problems that would stop the changed posts from being saved. */
export function validateEntries(entries) {
  const problems = [];
  const live = entries.filter((e) => !e.deleted);
  for (const entry of entries) {
    if (entry.deleted || !isChanged(entry)) continue;
    const { slug, title, date } = entry.post;
    const name = title?.trim() || slug || 'New post';
    if (!SLUG_PATTERN.test(slug || '')) {
      problems.push(`"${name}": the file name (slug) must use lowercase letters, numbers and single hyphens.`);
    } else if (live.filter((e) => e.post.slug === slug).length > 1) {
      problems.push(`"${name}": another post already uses the slug "${slug}".`);
    }
    if (!title?.trim()) problems.push(`"${name}": a title is required.`);
    if (!DATE_PATTERN.test(date || '')) problems.push(`"${name}": the date must look like 2026-12-27.`);
  }
  return problems;
}
