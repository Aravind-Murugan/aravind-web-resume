// Minimal GitHub REST client for the /admin page.
//
// Safety properties worth knowing about:
//  * The host is fixed to https://api.github.com. The token is only ever sent from here,
//    and the production Content-Security-Policy (see vite.plugins.js) lets the page
//    connect to nowhere else.
//  * Requests carry no cookies and no referrer.
//  * owner / repo / branch are validated before they are put into a URL.

const API = 'https://api.github.com';
const STORAGE_KEY = 'resume-admin-session';

export const WORKFLOW_FILE = 'deploy.yml';

const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_PATTERN = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
const BRANCH_PATTERN = /^(?!\/)(?!.*\/\/)(?!.*\.\.)[A-Za-z0-9._/-]{1,100}(?<!\/)$/;

export class GitHubError extends Error {
  constructor(message, status, kind = 'error', options) {
    super(message, options);
    this.name = 'GitHubError';
    this.status = status;
    this.kind = kind; // 'auth' | 'forbidden' | 'notfound' | 'conflict' | 'network' | 'error'
  }
}

/** Throws a readable error if the repository coordinates cannot be used. */
export function validateTarget({ owner, repo, branch }) {
  if (!OWNER_PATTERN.test(owner || '')) throw new Error('The owner (user or organisation) is not valid.');
  if (!REPO_PATTERN.test(repo || '')) throw new Error('The repository name is not valid.');
  if (!BRANCH_PATTERN.test(branch || '')) throw new Error('The branch name is not valid.');
}

/** Base64 of raw bytes (used for images). */
export function encodeBytesBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** UTF-8 safe base64, because btoa/atob only handle Latin-1. */
export function encodeBase64(text) {
  return encodeBytesBase64(new TextEncoder().encode(text));
}

export function decodeBase64(base64) {
  const binary = atob(String(base64).replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function ghFetch(ctx, path, { method = 'GET', body } = {}) {
  validateTarget(ctx);
  if (!ctx.token) throw new GitHubError('No token.', 401, 'auth');

  let response;
  try {
    response = await fetch(`${API}${path}`, {
      method,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: `Bearer ${ctx.token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new GitHubError('Could not reach api.github.com. Check your connection and try again.', 0, 'network', {
      cause: err,
    });
  }

  if (response.status === 204) return null;

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (response.ok) return data;

  const detail = data?.message ? ` (${data.message})` : '';
  switch (response.status) {
    case 401:
      throw new GitHubError(`GitHub rejected the token${detail}. It may be wrong, expired or revoked.`, 401, 'auth');
    case 403:
      throw new GitHubError(
        `GitHub refused the request${detail}. The token may lack a permission, or the rate limit was reached.`,
        403,
        'forbidden',
      );
    case 404:
      throw new GitHubError(
        'Not found. Check the owner, repository and branch, and that the token has access to this repository.',
        404,
        'notfound',
      );
    case 409:
    case 422:
      throw new GitHubError(
        `GitHub could not apply the change${detail}. The file probably changed on GitHub since you loaded it.`,
        response.status,
        'conflict',
      );
    default:
      throw new GitHubError(`GitHub returned an error ${response.status}${detail}.`, response.status);
  }
}

const enc = (value) => encodeURIComponent(value);
const repoPath = (ctx) => `/repos/${enc(ctx.owner)}/${enc(ctx.repo)}`;
const contentsPath = (ctx, filePath) => `${repoPath(ctx)}/contents/${filePath.split('/').map(enc).join('/')}`;

export function getRepo(ctx) {
  return ghFetch(ctx, repoPath(ctx));
}

/** Returns { sha, text } or null when the file does not exist on that branch. */
export async function getFile(ctx, filePath) {
  try {
    const data = await ghFetch(ctx, `${contentsPath(ctx, filePath)}?ref=${enc(ctx.branch)}`);
    if (Array.isArray(data) || data?.type !== 'file') throw new GitHubError(`${filePath} is not a file.`, 0);
    if (data.encoding !== 'base64' || typeof data.content !== 'string') {
      throw new GitHubError(`${filePath} is too large to edit here (over 1 MB).`, 0);
    }
    return { sha: data.sha, text: decodeBase64(data.content) };
  } catch (err) {
    if (err instanceof GitHubError && err.kind === 'notfound' && err.status === 404) {
      // Distinguish "file missing" from "repo missing" by asking the repo itself.
      await getRepo(ctx);
      return null;
    }
    throw err;
  }
}

/** Lists the files in a folder; an empty array when the folder does not exist. */
export async function listDir(ctx, dirPath) {
  try {
    const data = await ghFetch(ctx, `${contentsPath(ctx, dirPath)}?ref=${enc(ctx.branch)}`);
    return Array.isArray(data) ? data.filter((e) => e.type === 'file').map((e) => ({ name: e.name, path: e.path, sha: e.sha })) : [];
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) {
      await getRepo(ctx);
      return [];
    }
    throw err;
  }
}

/**
 * The git sha of a file on the branch, or null when it does not exist. Unlike getFile this
 * does not need the content, so it also works for files over 1 MB (such as photos).
 */
export async function getFileSha(ctx, filePath) {
  try {
    const data = await ghFetch(ctx, `${contentsPath(ctx, filePath)}?ref=${enc(ctx.branch)}`);
    if (Array.isArray(data) || data?.type !== 'file') throw new GitHubError(`${filePath} is not a file.`, 0);
    return data.sha;
  } catch (err) {
    if (err instanceof GitHubError && err.kind === 'notfound' && err.status === 404) {
      await getRepo(ctx);
      return null;
    }
    throw err;
  }
}

async function putContent(ctx, filePath, base64, sha, message) {
  const data = await ghFetch(ctx, contentsPath(ctx, filePath), {
    method: 'PUT',
    body: { message, content: base64, branch: ctx.branch, ...(sha ? { sha } : {}) },
  });
  return { sha: data.content.sha, commitSha: data.commit.sha };
}

/**
 * Creates or updates a text file. Pass the sha you loaded; GitHub refuses the write if the file
 * has changed since then, which is how edits made elsewhere are never silently overwritten.
 * Returns { sha, commitSha } of the new file content and commit.
 */
export function putFile(ctx, filePath, text, sha, message) {
  return putContent(ctx, filePath, encodeBase64(text), sha, message);
}

/** Same as putFile, for binary content such as an image (a Uint8Array). */
export function putBinaryFile(ctx, filePath, bytes, sha, message) {
  return putContent(ctx, filePath, encodeBytesBase64(bytes), sha, message);
}

export async function deleteFile(ctx, filePath, sha, message) {
  const data = await ghFetch(ctx, contentsPath(ctx, filePath), {
    method: 'DELETE',
    body: { message, sha, branch: ctx.branch },
  });
  return { commitSha: data.commit.sha };
}

/** The deploy workflow run that was started by a given commit, or null if it has not appeared yet. */
export async function findDeployRun(ctx, commitSha) {
  const query = `branch=${enc(ctx.branch)}&head_sha=${enc(commitSha)}&per_page=5`;
  const data = await ghFetch(ctx, `${repoPath(ctx)}/actions/workflows/${WORKFLOW_FILE}/runs?${query}`);
  const run = (data?.workflow_runs || []).find((r) => r.head_sha === commitSha);
  return run
    ? { id: run.id, status: run.status, conclusion: run.conclusion, url: run.html_url }
    : null;
}

/* ---------- session storage for the token ---------- */

function readFrom(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || 'null');
    return parsed && typeof parsed.token === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

/** The saved session, if any, and whether it was stored for good ("remember me"). */
export function loadSession() {
  const fromSession = readFrom(window.sessionStorage);
  if (fromSession) return { session: fromSession, remembered: false };
  const fromLocal = readFrom(window.localStorage);
  return fromLocal ? { session: fromLocal, remembered: true } : { session: null, remembered: false };
}

export function saveSession(session, remember) {
  clearSession();
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode); the session then lasts until the tab state is lost.
  }
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
