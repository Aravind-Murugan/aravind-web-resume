import { useId, useState } from 'react';
import Markdown from '../../components/Markdown.jsx';
import { blankPost, SLUG_PATTERN, toTagList } from '../../lib/frontmatter.js';
import { isChanged } from './blogModel.js';

let nextNewId = 1;

/** "My First Post!" -> "my-first-post" (lower-case words joined by single hyphens). */
function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
}

function TagsInput({ value, onChange, id }) {
  // Keep what is typed (including a trailing comma) separate from the parsed list.
  const [raw, setRaw] = useState(() => (value || []).join(', '));
  return (
    <input
      id={id}
      className="form-control"
      type="text"
      value={raw}
      placeholder="aws, docker"
      onChange={(e) => {
        setRaw(e.target.value);
        onChange(toTagList(e.target.value));
      }}
    />
  );
}

function PostForm({ entry, onChange }) {
  const uid = useId();
  const { post } = entry;
  const isNew = !entry.original;
  const set = (field) => (value) => onChange({ ...entry, post: { ...post, [field]: value } });
  const slugInvalid = isNew && post.slug !== '' && !SLUG_PATTERN.test(post.slug);

  // While a new post's slug still matches what the title would give, keep it following the title.
  // As soon as the slug is edited by hand it stays as typed.
  const onTitle = (title) => {
    const follows = isNew && post.slug === slugify(post.title);
    onChange({ ...entry, post: { ...post, title, ...(follows ? { slug: slugify(title) } : {}) } });
  };

  return (
    <div className="admin-post-form">
      <div className="row">
        <div className="col-md-8 mb-3">
          <label className="form-label" htmlFor={`${uid}-title`}>
            Title
          </label>
          <input id={`${uid}-title`} className="form-control" value={post.title} onChange={(e) => onTitle(e.target.value)} />
        </div>
        <div className="col-md-4 mb-3">
          <label className="form-label" htmlFor={`${uid}-date`}>
            Date
          </label>
          <input id={`${uid}-date`} className="form-control" type="date" value={post.date} onChange={(e) => set('date')(e.target.value)} />
        </div>
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor={`${uid}-slug`}>
          Slug (the file name and the address of the post)
        </label>
        <input
          id={`${uid}-slug`}
          className={`form-control${slugInvalid ? ' is-invalid' : ''}`}
          value={post.slug}
          readOnly={!isNew}
          aria-describedby={`${uid}-slug-help`}
          placeholder="my-first-post"
          onChange={(e) => set('slug')(e.target.value.toLowerCase())}
        />
        <div id={`${uid}-slug-help`} className={slugInvalid ? 'invalid-feedback d-block' : 'form-text'}>
          {slugInvalid
            ? 'Use lowercase letters, numbers and single hyphens.'
            : isNew
              ? `Will be saved as src/content/blog/${post.slug || '<slug>'}.md. It cannot be changed after the first save.`
              : 'The slug of a saved post is fixed. To rename it, create a new post and delete this one.'}
        </div>
      </div>

      <div className="row">
        <div className="col-md-6 mb-3">
          <label className="form-label" htmlFor={`${uid}-tags`}>
            Tags (comma separated)
          </label>
          <TagsInput key={entry.id} id={`${uid}-tags`} value={post.tags} onChange={set('tags')} />
        </div>
        <div className="col-md-6 mb-3">
          <label className="form-label" htmlFor={`${uid}-repo`}>
            Source repository URL (optional)
          </label>
          <input id={`${uid}-repo`} className="form-control" value={post.repo} placeholder="https://github.com/…" onChange={(e) => set('repo')(e.target.value)} />
        </div>
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor={`${uid}-summary`}>
          Summary (shown on the blog cards)
        </label>
        <textarea id={`${uid}-summary`} className="form-control" rows={2} value={post.summary} onChange={(e) => set('summary')(e.target.value)} />
      </div>

      <div className="form-check form-switch mb-3">
        <input
          id={`${uid}-draft`}
          className="form-check-input"
          type="checkbox"
          role="switch"
          checked={post.draft}
          onChange={(e) => set('draft')(e.target.checked)}
        />
        <label className="form-check-label" htmlFor={`${uid}-draft`}>
          Draft (not published on the site)
        </label>
        <div className="form-text">
          A draft is left out of the website, but its Markdown file is still stored in the repository, which may be public.
        </div>
      </div>

      <div className="row">
        <div className="col-xl-6 mb-3">
          <label className="form-label" htmlFor={`${uid}-body`}>
            Body (Markdown)
          </label>
          <textarea
            id={`${uid}-body`}
            className="form-control admin-body-input"
            rows={22}
            spellCheck="true"
            value={post.body}
            onChange={(e) => set('body')(e.target.value)}
          />
          <div className="form-text">Raw HTML is not rendered. Tables, task lists and fenced code blocks are supported.</div>
        </div>
        <div className="col-xl-6 mb-3">
          <div className="form-label">Preview</div>
          <div className="admin-preview">
            {post.body.trim() ? <Markdown>{post.body}</Markdown> : <p className="text-muted fst-italic">Nothing to preview yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BlogEditor({ entries, onChange }) {
  const [selectedId, setSelectedId] = useState(() => entries[0]?.id ?? null);
  const selected = entries.find((e) => e.id === selectedId) || null;

  const update = (next) => onChange(entries.map((e) => (e.id === next.id ? next : e)));

  const addPost = () => {
    const id = `new-${nextNewId++}`;
    onChange([{ id, post: blankPost(), original: null, sha: null, deleted: false }, ...entries]);
    setSelectedId(id);
  };

  const removeOrStage = (entry) => {
    if (!entry.original) {
      // Never saved, so there is nothing on GitHub to delete.
      const remaining = entries.filter((e) => e.id !== entry.id);
      onChange(remaining);
      setSelectedId(remaining[0]?.id ?? null);
    } else {
      update({ ...entry, deleted: !entry.deleted });
    }
  };

  const badge = (entry) => {
    if (entry.deleted) return <span className="badge text-bg-danger">will be deleted</span>;
    if (!entry.original) return <span className="badge text-bg-success">new</span>;
    if (isChanged(entry)) return <span className="badge text-bg-warning">edited</span>;
    return null;
  };

  return (
    <div className="row gy-4">
      <div className="col-lg-3">
        <button type="button" className="btn btn-primary w-100 mb-3" onClick={addPost}>
          <i className="bi bi-plus-lg" /> New post
        </button>
        {entries.length === 0 ? <p className="text-muted fst-italic">No posts yet.</p> : null}
        <ul className="admin-post-list" aria-label="Blog posts">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className={`admin-post-item${entry.id === selectedId ? ' active' : ''}`}
                aria-current={entry.id === selectedId ? 'true' : undefined}
                onClick={() => setSelectedId(entry.id)}
              >
                <span className="admin-post-title">{entry.post.title || entry.post.slug || 'Untitled post'}</span>
                <span className="admin-post-meta">
                  {entry.post.date}
                  {entry.post.draft ? <span className="badge text-bg-secondary ms-2">draft</span> : null}
                  {badge(entry) ? <span className="ms-2">{badge(entry)}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="col-lg-9">
        {selected ? (
          <>
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <h2 className="h5 m-0">{selected.deleted ? 'Staged for deletion' : 'Edit post'}</h2>
              <button type="button" className={`btn btn-sm ${selected.deleted ? 'btn-outline-secondary' : 'btn-outline-danger'}`} onClick={() => removeOrStage(selected)}>
                <i className={`bi ${selected.deleted ? 'bi-arrow-counterclockwise' : 'bi-trash'}`} />{' '}
                {selected.deleted ? 'Undo delete' : selected.original ? 'Delete post' : 'Discard post'}
              </button>
            </div>
            {selected.deleted ? (
              <p className="text-muted">
                This post will be deleted from the repository when you save. Choose &ldquo;Undo delete&rdquo; to keep it.
              </p>
            ) : (
              <PostForm key={selected.id} entry={selected} onChange={update} />
            )}
          </>
        ) : (
          <p className="text-muted">Select a post, or create a new one.</p>
        )}
      </div>
    </div>
  );
}
