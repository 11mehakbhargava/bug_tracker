import { useState } from 'react';
import { SEVERITIES, STATUSES } from '../constants.js';
import { validateResolutionInput, validateReviewNoteInput } from '../validation.js';

function badgeSlug(value) {
  return value.toLowerCase().replace(/\s+/g, '-');
}

function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function BugCard({ bug, role, onUpdateBug, onSubmitReviewNote }) {
  const isAdmin = role === 'admin';
  const [busy, setBusy] = useState(false);
  const [cardError, setCardError] = useState('');

  // Reporter-to-Admin review request state
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteBy, setNoteBy] = useState(bug.reporterName || '');
  const [noteErrors, setNoteErrors] = useState({});

  // Admin resolve-bug state
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionText, setResolutionText] = useState(bug.resolutionNote || '');
  const [clearNoteOnResolve, setClearNoteOnResolve] = useState(true);
  const [resolveError, setResolveError] = useState('');

  async function handlePatch(patch) {
    setCardError('');
    setBusy(true);
    try {
      await onUpdateBug(bug.id, patch);
    } catch (err) {
      setCardError(err.message || 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendNote(event) {
    event.preventDefault();
    setCardError('');
    const check = validateReviewNoteInput({ reviewNote: noteText, reviewNoteBy: noteBy });
    if (!check.ok) {
      setNoteErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      await onSubmitReviewNote(bug.id, check.data);
      setNoteErrors({});
      setNoteText('');
      setNoteOpen(false);
    } catch (err) {
      if (err.errors) setNoteErrors(err.errors);
      setCardError(err.message || 'Failed to submit review note.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveSubmit(event) {
    event.preventDefault();
    setCardError('');
    const check = validateResolutionInput(resolutionText);
    if (!check.ok) {
      setResolveError(check.error);
      return;
    }

    const patch = {
      status: 'Resolved',
      resolutionNote: check.value
    };
    if (bug.reviewNote && clearNoteOnResolve) {
      patch.clearReviewNote = true;
    }

    setBusy(true);
    try {
      await onUpdateBug(bug.id, patch);
      setResolveError('');
      setResolveOpen(false);
    } catch (err) {
      if (err.errors?.resolutionNote) {
        setResolveError(err.errors.resolutionNote);
      } else {
        setCardError(err.message || 'Failed to resolve bug.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="bug-card" data-bug-id={bug.id}>
      <div className="bug-card-top">
        <div className="bug-meta">
          <span className="bug-id">#{bug.id}</span>
          <span className={`badge badge-sev-${badgeSlug(bug.severity)}`}>{bug.severity}</span>
          <span className={`badge badge-status-${badgeSlug(bug.status)}`}>{bug.status}</span>
        </div>
        <span className="bug-time">Updated {formatDate(bug.updatedAt)}</span>
      </div>

      <h3 className="bug-title">{bug.title}</h3>
      <p className="bug-description">{bug.description}</p>
      <p className="bug-reporter">Reported by <strong>{bug.reporterName}</strong></p>

      {bug.reviewNote && (
        <div className="review-note-box">
          <div className="review-note-header">
            <span className="review-note-badge">Reporter Request for Admin</span>
            <span className="review-note-meta">
              by {bug.reviewNoteBy} · {formatDate(bug.reviewNoteAt)}
            </span>
          </div>
          <p className="review-note-text">{bug.reviewNote}</p>
        </div>
      )}

      {bug.resolutionNote && (
        <div className="resolution-box">
          <div className="resolution-header">
            <span className="resolution-badge">Resolved by Admin</span>
            {bug.resolvedAt && (
              <span className="resolution-meta">{formatDate(bug.resolvedAt)}</span>
            )}
          </div>
          <p className="resolution-text">{bug.resolutionNote}</p>
        </div>
      )}

      <div className="bug-controls">
        <label className="control-group">
          <span>Severity</span>
          <select
            aria-label={`Severity for bug #${bug.id}`}
            value={bug.severity}
            disabled={!isAdmin || busy}
            onChange={(e) => handlePatch({ severity: e.target.value })}
          >
            {SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>{sev}</option>
            ))}
          </select>
        </label>

        <label className="control-group">
          <span>Status</span>
          <select
            aria-label={`Status for bug #${bug.id}`}
            value={bug.status}
            disabled={!isAdmin || busy}
            onChange={(e) => handlePatch({ status: e.target.value })}
          >
            {STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </label>

        {isAdmin ? (
          <div className="admin-actions">
            {bug.reviewNote && (
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={() => handlePatch({ clearReviewNote: true })}
              >
                Mark Note Addressed
              </button>
            )}
            <button
              type="button"
              className="btn-resolve"
              disabled={busy}
              onClick={() => {
                setResolveOpen((prev) => !prev);
                setResolutionText(bug.resolutionNote || '');
                setResolveError('');
                setCardError('');
              }}
            >
              {resolveOpen
                ? 'Cancel'
                : bug.status === 'Resolved'
                  ? 'Update Resolution'
                  : 'Resolve Bug'}
            </button>
          </div>
        ) : (
          <div className="reporter-actions">
            <span className="lock-hint">Admin only</span>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setNoteOpen((prev) => !prev);
                setNoteErrors({});
                setCardError('');
              }}
            >
              {noteOpen ? 'Cancel Request' : bug.reviewNote ? 'Update Admin Note' : 'Request Admin Review'}
            </button>
          </div>
        )}
      </div>

      {isAdmin && resolveOpen && (
        <form className="resolve-form" onSubmit={handleResolveSubmit} noValidate>
          <div className="field" style={{ width: '100%' }}>
            <label htmlFor={`resolve-note-${bug.id}`}>Resolution Note (What was fixed?) *</label>
            <textarea
              id={`resolve-note-${bug.id}`}
              rows={2}
              value={resolutionText}
              onChange={(e) => {
                setResolutionText(e.target.value);
                setResolveError('');
              }}
              placeholder="e.g. Fixed mobile button click handler and verified responsive state."
              aria-invalid={Boolean(resolveError)}
            />
            {resolveError && <p className="field-error" role="alert">{resolveError}</p>}
          </div>

          {bug.reviewNote && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={clearNoteOnResolve}
                onChange={(e) => setClearNoteOnResolve(e.target.checked)}
              />
              <span>Also mark Reporter review request as addressed</span>
            </label>
          )}

          <button type="submit" className="btn-resolve btn-sm" disabled={busy}>
            {busy ? 'Resolving...' : 'Confirm Resolve'}
          </button>
        </form>
      )}

      {!isAdmin && noteOpen && (
        <form className="note-form" onSubmit={handleSendNote} noValidate>
          <div className="note-form-row">
            <div className="field">
              <label htmlFor={`note-by-${bug.id}`}>Your Name *</label>
              <input
                id={`note-by-${bug.id}`}
                type="text"
                value={noteBy}
                onChange={(e) => {
                  setNoteBy(e.target.value);
                  setNoteErrors((prev) => ({ ...prev, reviewNoteBy: undefined }));
                }}
                placeholder="e.g. Aarav (QA)"
                aria-invalid={Boolean(noteErrors.reviewNoteBy)}
              />
              {noteErrors.reviewNoteBy && <p className="field-error" role="alert">{noteErrors.reviewNoteBy}</p>}
            </div>
            <div className="field note-input-wide">
              <label htmlFor={`note-text-${bug.id}`}>Note for Admin *</label>
              <input
                id={`note-text-${bug.id}`}
                type="text"
                value={noteText}
                onChange={(e) => {
                  setNoteText(e.target.value);
                  setNoteErrors((prev) => ({ ...prev, reviewNote: undefined }));
                }}
                placeholder="e.g. Please raise to Critical or reopen after retest"
                aria-invalid={Boolean(noteErrors.reviewNote)}
              />
              {noteErrors.reviewNote && <p className="field-error" role="alert">{noteErrors.reviewNote}</p>}
            </div>
          </div>
          <button type="submit" className="btn-primary btn-sm" disabled={busy}>
            {busy ? 'Sending...' : 'Send Note to Admin'}
          </button>
        </form>
      )}

      {cardError && <p className="field-error" role="alert">{cardError}</p>}
    </article>
  );
}
