import { useEffect, useRef } from 'react';
import DeployStatus from './DeployStatus.jsx';

const KIND_LABEL = { create: 'new', update: 'edited', delete: 'delete', upload: 'image' };
const KIND_CLASS = { create: 'success', update: 'warning', delete: 'danger', upload: 'info' };

function StepIcon({ state }) {
  if (state === 'saving') return <span className="spinner-border spinner-border-sm" aria-label="saving" />;
  if (state === 'done') return <i className="bi bi-check-circle-fill text-success" aria-label="saved" />;
  if (state === 'failed') return <i className="bi bi-x-circle-fill text-danger" aria-label="failed" />;
  return <i className="bi bi-circle text-muted" aria-label="waiting" />;
}

/**
 * Review → save → deploy status, in one dialog.
 * stage: 'confirm' | 'saving' | 'done' | 'error'
 */
export default function SaveDialog({
  stage,
  steps,
  problems,
  message,
  onMessage,
  error,
  conflict,
  onConfirm,
  onClose,
  onReload,
  session,
  lastCommit,
}) {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && stage !== 'saving') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, onClose]);

  const titles = {
    confirm: 'Review and publish',
    saving: 'Saving…',
    done: 'Saved',
    error: 'Saving stopped',
  };

  return (
    <div className="admin-modal-backdrop">
      <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="save-dialog-title">
        <h2 id="save-dialog-title" className="h4" tabIndex={-1} ref={headingRef}>
          {titles[stage]}
        </h2>

        <ul className="admin-steps">
          {steps.map((step) => (
            <li key={`${step.kind}-${step.path}`}>
              {stage === 'confirm' ? (
                <span className={`badge text-bg-${KIND_CLASS[step.kind]}`}>{KIND_LABEL[step.kind]}</span>
              ) : (
                <StepIcon state={step.state} />
              )}
              <code>{step.path}</code>
            </li>
          ))}
        </ul>

        {stage === 'confirm' ? (
          <>
            {problems.length > 0 ? (
              <div className="alert alert-danger" role="alert">
                <strong>Fix these first:</strong>
                <ul className="mb-0">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="mb-3">
              <label className="form-label" htmlFor="commit-message">
                Commit message
              </label>
              <input id="commit-message" className="form-control" value={message} onChange={(e) => onMessage(e.target.value)} />
              <div className="form-text">
                Each file is committed to <code>{session.branch}</code>
                {steps.some((s) => s.kind === 'upload') ? ' (new images first, so the site never points at a missing picture)' : ''}. Pushing starts
                the deploy workflow.
              </div>
            </div>
            <div className="d-flex gap-2 justify-content-end">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={problems.length > 0 || !message.trim()}>
                <i className="bi bi-cloud-upload" /> Save &amp; deploy
              </button>
            </div>
          </>
        ) : null}

        {stage === 'saving' ? <p className="mb-0 text-muted">Committing to GitHub. Please keep this tab open.</p> : null}

        {stage === 'error' ? (
          <>
            <div className="alert alert-danger" role="alert">
              {error}
              {conflict ? (
                <div className="mt-2">
                  Someone (or you, from another place) changed this file on GitHub after it was loaded here. Reload to get the latest
                  version, then make your edit again. Reloading discards the edits that are not saved yet.
                </div>
              ) : null}
            </div>
            <div className="d-flex gap-2 justify-content-end">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                Close
              </button>
              {conflict ? (
                <button type="button" className="btn btn-primary" onClick={onReload}>
                  Reload from GitHub
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {stage === 'done' ? (
          <>
            {lastCommit ? (
              <DeployStatus
                key={lastCommit}
                token={session.token}
                owner={session.owner}
                repo={session.repo}
                branch={session.branch}
                commitSha={lastCommit}
              />
            ) : null}
            <div className="d-flex justify-content-end mt-3">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
