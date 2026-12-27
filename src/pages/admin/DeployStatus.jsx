import { useEffect, useState } from 'react';
import { findDeployRun } from '../../lib/github.js';

const POLL_MS = 5000;
const GIVE_UP_MS = 6 * 60 * 1000;

/**
 * Follows the "Deploy to GitHub Pages" run that the save started. Give it a `key` of the
 * commit sha so it starts fresh for every save.
 */
export default function DeployStatus({ token, owner, repo, branch, commitSha }) {
  const [run, setRun] = useState(null);
  const [problem, setProblem] = useState('');
  const [blind, setBlind] = useState(false); // the token cannot read workflow runs
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const startedAt = Date.now();
    const ctx = { token, owner, repo, branch };

    async function poll() {
      try {
        const found = await findDeployRun(ctx, commitSha);
        if (cancelled) return;
        setProblem('');
        if (found) {
          setRun(found);
          if (found.status === 'completed') return;
        }
      } catch (err) {
        if (cancelled) return;
        if (err.kind === 'forbidden' || err.kind === 'notfound' || err.kind === 'auth') {
          setBlind(true);
          return;
        }
        setProblem(err.message);
      }
      if (Date.now() - startedAt > GIVE_UP_MS) {
        setTimedOut(true);
        return;
      }
      timer = window.setTimeout(poll, POLL_MS);
    }

    poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [token, owner, repo, branch, commitSha]);

  const actionsUrl = `https://github.com/${owner}/${repo}/actions`;
  let tone = 'info';
  let body;

  if (blind) {
    tone = 'secondary';
    body = (
      <>
        Saved. The deploy status cannot be shown because the token has no <strong>Actions: Read</strong> permission (or the
        workflow file is missing). Check the{' '}
        <a href={actionsUrl} target="_blank" rel="noopener noreferrer">
          Actions tab
        </a>
        .
      </>
    );
  } else if (run?.status === 'completed' && run.conclusion === 'success') {
    tone = 'success';
    body = (
      <>
        <i className="bi bi-check-circle-fill" /> Deployed. The live site should show your changes within a minute (your browser may
        need a refresh).{' '}
        <a href={run.url} target="_blank" rel="noopener noreferrer">
          View run
        </a>
      </>
    );
  } else if (run?.status === 'completed') {
    tone = 'danger';
    body = (
      <>
        <i className="bi bi-x-circle-fill" /> The deploy run ended with &ldquo;{run.conclusion || 'unknown'}&rdquo;. Your edits are
        committed, but the live site has not changed.{' '}
        <a href={run.url} target="_blank" rel="noopener noreferrer">
          See the run log
        </a>
      </>
    );
  } else if (timedOut) {
    tone = 'warning';
    body = (
      <>
        Still no finished deploy after a few minutes. Check the{' '}
        <a href={actionsUrl} target="_blank" rel="noopener noreferrer">
          Actions tab
        </a>
        .
      </>
    );
  } else if (run) {
    body = (
      <>
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Deploy {run.status === 'in_progress' ? 'is running' : `is ${String(run.status).replace('_', ' ')}`}…{' '}
        <a href={run.url} target="_blank" rel="noopener noreferrer">
          Watch it
        </a>
      </>
    );
  } else {
    body = (
      <>
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Saved. Waiting for the deploy workflow to start…
      </>
    );
  }

  return (
    <div className={`alert alert-${tone} mb-0`} role="status" aria-live="polite">
      {body}
      {problem ? <div className="small mt-1">Last status check failed: {problem}</div> : null}
    </div>
  );
}
