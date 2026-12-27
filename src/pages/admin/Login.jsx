import { useId, useState } from 'react';
import { getRepo, validateTarget } from '../../lib/github.js';

const ENV = {
  owner: import.meta.env.VITE_GH_OWNER || '',
  repo: import.meta.env.VITE_GH_REPO || '',
  branch: import.meta.env.VITE_GH_BRANCH || '',
};
// In a deployed build the repository is fixed by the workflow; `npm run dev` leaves it editable.
const LOCKED = Boolean(ENV.owner && ENV.repo && ENV.branch) && !import.meta.env.DEV;

export default function Login({ onLogin, notice }) {
  const uid = useId();
  const [owner, setOwner] = useState(ENV.owner);
  const [repo, setRepo] = useState(ENV.repo);
  const [branch, setBranch] = useState(ENV.branch || 'main');
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const target = { owner: owner.trim(), repo: repo.trim(), branch: branch.trim() };
    const secret = token.trim();
    try {
      validateTarget(target);
      if (!secret) throw new Error('Paste your token first.');
      setBusy(true);
      const info = await getRepo({ ...target, token: secret });
      if (info?.permissions && info.permissions.push === false) {
        throw new Error('The token can see this repository but cannot write to it. It needs Contents: Read and write.');
      }
      setToken('');
      onLogin({ ...target, token: secret }, remember);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="row justify-content-center">
      <div className="col-lg-7 col-xl-6">
        <h1 className="h3 mb-2">Site admin</h1>
        <p className="mb-4">
          Edit the content of this site and publish it. Changes are committed to the repository, which rebuilds the site. Sign in
          with a GitHub token that is limited to this one repository.
        </p>

        {notice ? (
          <div className="alert alert-warning" role="alert">
            {notice}
          </div>
        ) : null}

        <form onSubmit={submit} className="admin-card" noValidate>
          <div className="row">
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor={`${uid}-owner`}>
                Repository owner
              </label>
              <input id={`${uid}-owner`} className="form-control" value={owner} readOnly={LOCKED} onChange={(e) => setOwner(e.target.value)} autoComplete="off" />
            </div>
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor={`${uid}-repo`}>
                Repository name
              </label>
              <input id={`${uid}-repo`} className="form-control" value={repo} readOnly={LOCKED} onChange={(e) => setRepo(e.target.value)} autoComplete="off" />
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor={`${uid}-branch`}>
              Branch
            </label>
            <input id={`${uid}-branch`} className="form-control" value={branch} readOnly={LOCKED} onChange={(e) => setBranch(e.target.value)} autoComplete="off" />
            {LOCKED ? <div className="form-text">Fixed when the site was built.</div> : null}
          </div>

          <div className="mb-3">
            <label className="form-label" htmlFor={`${uid}-token`}>
              Fine-grained personal access token
            </label>
            <input
              id={`${uid}-token`}
              className="form-control"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="github_pat_…"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck="false"
              aria-describedby={`${uid}-token-help`}
            />
            <div id={`${uid}-token-help`} className="form-text">
              Only for this repository, with <strong>Contents: Read and write</strong> (and optionally{' '}
              <strong>Actions: Read</strong> to show the deploy status).
            </div>
          </div>

          <div className="form-check mb-3">
            <input id={`${uid}-remember`} className="form-check-input" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <label className="form-check-label" htmlFor={`${uid}-remember`}>
              Remember me on this device
            </label>
            <div className="form-text">
              Off: the token is kept for this browser tab only and forgotten when you close it. On: it stays in this browser until you
              sign out. Do not tick this on a shared computer.
            </div>
          </div>

          {error ? (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          ) : null}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
        </form>

        <details className="admin-card mt-4">
          <summary>How to create the token</summary>
          <ol className="mt-3">
            <li>
              Open{' '}
              <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">
                GitHub &rarr; Settings &rarr; Developer settings &rarr; Fine-grained tokens
              </a>
              .
            </li>
            <li>Choose a short expiry (for example 30 days).</li>
            <li>
              Under <em>Repository access</em> pick <strong>Only select repositories</strong> and choose this site&rsquo;s repository.
            </li>
            <li>
              Under <em>Repository permissions</em> set <strong>Contents</strong> to <em>Read and write</em>. Optionally set{' '}
              <strong>Actions</strong> to <em>Read-only</em>.
            </li>
            <li>Generate the token, copy it and paste it above. GitHub shows it only once.</li>
          </ol>
        </details>

        <details className="admin-card mt-3">
          <summary>Security trade-offs of editing from the browser</summary>
          <ul className="mt-3 mb-0">
            <li>
              This page is static, so there is no server to hold a secret. The token lives in <strong>your browser</strong> and is
              sent only to <code>api.github.com</code>. The published site also carries a policy that stops the page from connecting
              anywhere else.
            </li>
            <li>
              A token in browser storage can be read by any script running on this site. The site loads no third-party scripts and
              renders Markdown without raw HTML, but a compromised dependency or browser extension could still reach it. The
              narrower the token, the smaller that risk: one repository, no other permissions, a short expiry.
            </li>
            <li>
              &ldquo;Remember me&rdquo; keeps the token on disk (<code>localStorage</code>). Without it the token is kept in{' '}
              <code>sessionStorage</code> and disappears when the tab closes. Use <strong>Sign out</strong> when you are done.
            </li>
            <li>
              Anyone can open this page, but without a valid token it can do nothing. The token never leaves your device except to
              GitHub, and it is never stored in the repository or in the built site.
            </li>
            <li>
              Revoke the token at GitHub if you lose a device or suspect it was exposed. Changes are ordinary Git commits, so every
              edit can be reviewed and reverted from the repository history.
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
}
