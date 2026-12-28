import { useCallback, useEffect, useMemo, useState } from 'react';
import { site } from '../../lib/content.js';
import { parsePost, serializePost } from '../../lib/frontmatter.js';
import {
  GitHubError,
  clearSession,
  deleteFile,
  getFile,
  getFileSha,
  listDir,
  loadSession,
  putBinaryFile,
  putFile,
  saveSession,
} from '../../lib/github.js';
import { BLOG_DIR, FILES } from './schemas.js';
import { blogPath, isChanged, validateEntries } from './blogModel.js';
import { UploadContext } from './uploads.js';
import FormEditor from './FormEditor.jsx';
import BlogEditor from './BlogEditor.jsx';
import Login from './Login.jsx';
import SaveDialog from './SaveDialog.jsx';
import DeployStatus from './DeployStatus.jsx';
import './admin.css';

const toJson = (data) => `${JSON.stringify(data, null, 2)}\n`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (value) => JSON.parse(JSON.stringify(value));
const DEFAULT_MESSAGE = 'Update site content from the admin page';

/* ---------- loading ---------- */

async function loadEverything(session) {
  const [jsonResults, dir] = await Promise.all([
    Promise.all(FILES.map(async (f) => ({ f, file: await getFile(session, f.path) }))),
    listDir(session, BLOG_DIR),
  ]);

  const files = {};
  for (const { f, file } of jsonResults) {
    if (!file) {
      throw new Error(
        `${f.path} was not found on branch "${session.branch}" of ${session.owner}/${session.repo}. Is this the right repository and branch?`,
      );
    }
    let data;
    try {
      data = JSON.parse(file.text);
    } catch (err) {
      throw new Error(`${f.path} on GitHub is not valid JSON (${err.message}). Fix it in the repository first.`, { cause: err });
    }
    files[f.key] = { sha: file.sha, data, original: clone(data) };
  }

  const warnings = [];
  const mdFiles = dir.filter((e) => e.name.toLowerCase().endsWith('.md'));
  const loaded = await Promise.all(mdFiles.map(async (e) => ({ e, file: await getFile(session, e.path) })));
  const entries = [];
  for (const { e, file } of loaded) {
    if (!file) continue;
    const slug = e.name.replace(/\.md$/i, '');
    try {
      const post = parsePost(file.text, slug);
      entries.push({ id: slug, post, original: { ...post, tags: [...post.tags] }, sha: file.sha, deleted: false });
    } catch (err) {
      warnings.push(`${e.path} could not be read (${err.message}). It is left as it is.`);
    }
  }
  entries.sort((a, b) => b.post.date.localeCompare(a.post.date) || a.id.localeCompare(b.id));
  return { files, entries, warnings };
}

/* ---------- checks before saving ---------- */

function jsonProblems(key, data) {
  const out = [];
  const walk = (value, trail) => {
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${trail} #${i + 1}`));
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) {
        if (k === 'icon' && v && !/^bi-[a-z0-9-]+$/.test(v)) out.push(`${trail} → icon "${v}" must look like bi-github.`);
        if (k === 'url' && v && !/^(https?:\/\/|mailto:)/i.test(v)) out.push(`${trail} → url "${v}" must start with https://, http:// or mailto:.`);
        if (k === 'website' && v && !/^https?:\/\//i.test(v)) out.push(`${trail} → website "${v}" must start with https:// or http://.`);
        walk(v, `${trail} → ${k}`);
      }
    }
  };
  walk(data, FILES.find((f) => f.key === key).tab);
  return out;
}

// The picked images that the edited content files still point at and that are not on GitHub yet.
function imagesToUpload(doc, uploads) {
  const wanted = new Set();
  const walk = (value) => {
    if (typeof value === 'string') {
      if (uploads[value] && !uploads[value].saved) wanted.add(value);
    } else if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  };
  FILES.forEach((f) => walk(doc.files[f.key].data));
  return [...wanted].map((value) => uploads[value]);
}

function buildPlan(doc, uploads) {
  const plan = [];
  // Images go first, so the site never points at a picture that is not there yet.
  for (const image of imagesToUpload(doc, uploads)) {
    plan.push({ kind: 'upload', type: 'image', value: image.value, path: image.path, bytes: image.bytes, blobSha: image.blobSha, state: 'pending' });
  }
  for (const f of FILES) {
    const s = doc.files[f.key];
    if (!same(s.data, s.original)) {
      plan.push({ kind: 'update', type: 'json', key: f.key, path: f.path, text: toJson(s.data), sha: s.sha, data: s.data, state: 'pending' });
    }
  }
  for (const e of doc.entries) {
    if (!isChanged(e)) continue;
    if (e.deleted) {
      plan.push({ kind: 'delete', type: 'post', id: e.id, path: blogPath(e.post.slug), sha: e.sha, state: 'pending' });
    } else {
      plan.push({
        kind: e.original ? 'update' : 'create',
        type: 'post',
        id: e.id,
        path: blogPath(e.post.slug),
        text: serializePost(e.post),
        sha: e.sha,
        post: e.post,
        state: 'pending',
      });
    }
  }
  return plan;
}

function applyStep(doc, step, result) {
  if (step.type === 'json') {
    return { ...doc, files: { ...doc.files, [step.key]: { sha: result.sha, data: step.data, original: clone(step.data) } } };
  }
  if (step.kind === 'delete') {
    return { ...doc, entries: doc.entries.filter((e) => e.id !== step.id) };
  }
  return {
    ...doc,
    entries: doc.entries.map((e) =>
      e.id === step.id ? { ...e, sha: result.sha, original: { ...step.post, tags: [...step.post.tags] } } : e,
    ),
  };
}

/* ---------- the editor (shown when signed in) ---------- */

function Editor({ session, remembered, onSignOut }) {
  const [phase, setPhase] = useState('loading'); // loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [doc, setDoc] = useState(null);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState(FILES[0].key);
  // Images picked in the form, kept in memory until they are committed (see uploads.js).
  const [uploads, setUploads] = useState({});
  const uploadContext = useMemo(
    () => ({ uploads, addUpload: (upload) => setUploads((prev) => ({ ...prev, [upload.value]: upload })) }),
    [uploads],
  );

  const [dialog, setDialog] = useState(null); // null | { stage, steps, error, conflict }
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [lastCommit, setLastCommit] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadEverything(session)
      .then((loaded) => {
        if (cancelled) return;
        setDoc({ ...loaded, version });
        setPhase('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof GitHubError && err.kind === 'auth') {
          onSignOut(err.message);
          return;
        }
        setLoadError(err.message);
        setPhase('error');
      });
    return () => {
      cancelled = true;
    };
  }, [session, version, onSignOut]);

  const reload = useCallback(() => {
    setPhase('loading');
    setDialog(null);
    setUploads({});
    setVersion((v) => v + 1);
  }, []);

  const dirty = useMemo(() => {
    if (!doc) return { count: 0, tabs: {} };
    const tabs = {};
    let count = 0;
    for (const f of FILES) {
      const s = doc.files[f.key];
      tabs[f.key] = !same(s.data, s.original);
      if (tabs[f.key]) count += 1;
    }
    const blogCount = doc.entries.filter(isChanged).length;
    tabs.blog = blogCount > 0;
    return { count: count + blogCount, tabs };
  }, [doc]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (dirty.count === 0) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty.count]);

  const problems = useMemo(() => {
    if (!doc) return [];
    return [...FILES.flatMap((f) => (dirty.tabs[f.key] ? jsonProblems(f.key, doc.files[f.key].data) : [])), ...validateEntries(doc.entries)];
  }, [doc, dirty]);

  const openReview = () => {
    const steps = buildPlan(doc, uploads).map(({ kind, path }) => ({ kind, path, state: 'pending' }));
    setDialog({ stage: 'confirm', steps, error: '', conflict: false });
  };

  const runSave = async () => {
    const plan = buildPlan(doc, uploads);
    const base = message.trim() || DEFAULT_MESSAGE;
    let steps = plan.map(({ kind, path }) => ({ kind, path, state: 'pending' }));
    setDialog({ stage: 'saving', steps, error: '', conflict: false });
    let commitSha = '';

    for (let i = 0; i < plan.length; i += 1) {
      const step = plan[i];
      steps = steps.map((s, n) => (n === i ? { ...s, state: 'saving' } : s));
      setDialog({ stage: 'saving', steps, error: '', conflict: false });
      const commitMessage = plan.length > 1 ? `${base} (${step.path})` : base;
      try {
        let result;
        if (step.kind === 'upload') {
          // Same name and same content already on GitHub (a picture saved before): nothing to commit.
          const existing = await getFileSha(session, step.path);
          result = existing === step.blobSha ? {} : await putBinaryFile(session, step.path, step.bytes, existing || undefined, commitMessage);
          setUploads((prev) => (prev[step.value] ? { ...prev, [step.value]: { ...prev[step.value], saved: true } } : prev));
        } else {
          result =
            step.kind === 'delete'
              ? await deleteFile(session, step.path, step.sha, commitMessage)
              : await putFile(session, step.path, step.text, step.sha || undefined, commitMessage);
          setDoc((prev) => applyStep(prev, step, result));
        }
        if (result.commitSha) commitSha = result.commitSha;
        steps = steps.map((s, n) => (n === i ? { ...s, state: 'done' } : s));
      } catch (err) {
        steps = steps.map((s, n) => (n === i ? { ...s, state: 'failed' } : s));
        if (err instanceof GitHubError && err.kind === 'auth') {
          onSignOut(err.message);
          return;
        }
        setDialog({
          stage: 'error',
          steps,
          error: `Could not save ${step.path}. ${err.message}${i > 0 ? ' Files before this one were already saved.' : ''}`,
          conflict: err instanceof GitHubError && err.kind === 'conflict',
        });
        if (commitSha) setLastCommit(commitSha);
        return;
      }
    }

    setLastCommit(commitSha);
    setDialog({ stage: 'done', steps, error: '', conflict: false });
  };

  const closeDialog = useCallback(() => setDialog(null), []);

  if (phase === 'loading') {
    return (
      <div className="text-center py-5" role="status">
        <span className="spinner-border" aria-hidden="true" />
        <p className="mt-3 mb-0">Loading the current files from GitHub…</p>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="row justify-content-center">
        <div className="col-lg-7">
          <div className="alert alert-danger" role="alert">
            {loadError}
          </div>
          <button type="button" className="btn btn-primary me-2" onClick={reload}>
            Try again
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={() => onSignOut('')}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const tabs = [...FILES.map((f) => ({ key: f.key, label: f.tab })), { key: 'blog', label: 'Blog' }];
  const locked = dialog?.stage === 'saving';
  const activeFile = FILES.find((f) => f.key === tab);

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 className="h4 mb-1">Site admin</h1>
          <div className="text-muted small">
            Editing{' '}
            <a href={`https://github.com/${session.owner}/${session.repo}/tree/${session.branch}`} target="_blank" rel="noopener noreferrer">
              {session.owner}/{session.repo}
            </a>{' '}
            on <code>{session.branch}</code>
            {remembered ? ' · token remembered on this device' : ' · token kept for this tab only'}
          </div>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => {
              if (dirty.count === 0 || window.confirm('Reloading discards your unsaved edits. Continue?')) reload();
            }}
          >
            <i className="bi bi-arrow-clockwise" /> Reload from GitHub
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => {
              if (dirty.count === 0 || window.confirm('You have unsaved edits. Sign out anyway?')) onSignOut('');
            }}
          >
            <i className="bi bi-box-arrow-right" /> Sign out
          </button>
        </div>
      </div>

      {doc.warnings.length > 0 ? (
        <div className="alert alert-warning" role="alert">
          {doc.warnings.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
      ) : null}

      {lastCommit && !dialog ? (
        <div className="mb-3">
          <DeployStatus key={lastCommit} token={session.token} owner={session.owner} repo={session.repo} branch={session.branch} commitSha={lastCommit} />
        </div>
      ) : null}

      <ul className="nav nav-tabs admin-tabs" role="tablist" aria-label="What to edit">
        {tabs.map((t) => (
          <li className="nav-item" role="presentation" key={t.key}>
            <button
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls="admin-panel"
              className={`nav-link${tab === t.key ? ' active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              {dirty.tabs[t.key] ? <span className="admin-dot" title="Unsaved changes" aria-label="unsaved changes" /> : null}
            </button>
          </li>
        ))}
      </ul>

      <fieldset disabled={locked} className="admin-panel" id="admin-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {activeFile ? (
          <UploadContext.Provider value={uploadContext}>
            <FormEditor
              key={`${activeFile.key}-${doc.version}`}
              schema={activeFile.schema}
              value={doc.files[activeFile.key].data}
              onChange={(next) => setDoc((d) => ({ ...d, files: { ...d.files, [activeFile.key]: { ...d.files[activeFile.key], data: next } } }))}
            />
          </UploadContext.Provider>
        ) : (
          <BlogEditor key={`blog-${doc.version}`} entries={doc.entries} onChange={(entries) => setDoc((d) => ({ ...d, entries }))} />
        )}
      </fieldset>

      <div className="admin-savebar">
        <span>
          {dirty.count === 0 ? 'No unsaved changes' : `${dirty.count} file${dirty.count === 1 ? '' : 's'} changed`}
        </span>
        <button type="button" className="btn btn-primary" onClick={openReview} disabled={dirty.count === 0 || locked}>
          <i className="bi bi-cloud-upload" /> Save &amp; deploy
        </button>
      </div>

      {dialog ? (
        <SaveDialog
          stage={dialog.stage}
          steps={dialog.steps}
          problems={problems}
          message={message}
          onMessage={setMessage}
          error={dialog.error}
          conflict={dialog.conflict}
          onConfirm={runSave}
          onClose={closeDialog}
          onReload={reload}
          session={session}
          lastCommit={lastCommit}
        />
      ) : null}
    </>
  );
}

/* ---------- the page ---------- */

export default function Admin() {
  const [auth, setAuth] = useState(() => loadSession());
  const [notice, setNotice] = useState('');

  const signIn = (session, remember) => {
    saveSession(session, remember);
    setNotice('');
    setAuth({ session, remembered: remember });
  };

  const signOut = useCallback((message = '') => {
    clearSession();
    setNotice(message);
    setAuth({ session: null, remembered: false });
  }, []);

  return (
    <>
      {/* This page is for the owner only: keep it out of search results. */}
      <meta name="robots" content="noindex, nofollow" />
      <title>{`Admin | ${site.name}`}</title>

      <section className="admin section">
        <div className="container">
          {auth.session ? (
            <Editor key={auth.session.token} session={auth.session} remembered={auth.remembered} onSignOut={signOut} />
          ) : (
            <Login onLogin={signIn} notice={notice} />
          )}
        </div>
      </section>
    </>
  );
}
