import { useState } from 'react';
import { SEVERITIES } from '../constants.js';
import { validateBugForm } from '../validation.js';

const INITIAL_FORM = {
  title: '',
  description: '',
  severity: 'Medium',
  reporterName: ''
};

export function ReportBugForm({ onSubmitBug }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setServerError('');
    setSuccessMsg('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');
    setSuccessMsg('');

    const check = validateBugForm(form);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitBug(check.data);
      setForm(INITIAL_FORM);
      setErrors({});
      setSuccessMsg('Bug reported and saved to SQLite.');
    } catch (err) {
      if (err.errors) {
        setErrors(err.errors);
      }
      setServerError(err.message || 'Could not submit bug.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside className="panel form-panel">
      <div className="panel-header">
        <h2>Report a Bug</h2>
        <span className="muted-tag">Initial status: Open</span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="bug-form">
        <div className="field">
          <label htmlFor="bug-title">Title *</label>
          <input
            id="bug-title"
            type="text"
            placeholder="e.g. Checkout button unresponsive on Safari"
            value={form.title}
            onChange={(e) => handleChange('title', e.target.value)}
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title && <p className="field-error" role="alert">{errors.title}</p>}
        </div>

        <div className="field">
          <label htmlFor="bug-severity">Severity *</label>
          <select
            id="bug-severity"
            value={form.severity}
            onChange={(e) => handleChange('severity', e.target.value)}
            aria-invalid={Boolean(errors.severity)}
          >
            {SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>{sev}</option>
            ))}
          </select>
          {errors.severity && <p className="field-error" role="alert">{errors.severity}</p>}
        </div>

        <div className="field">
          <label htmlFor="bug-reporter">Reporter Name (Fictional) *</label>
          <input
            id="bug-reporter"
            type="text"
            placeholder="e.g. Aarav (QA)"
            value={form.reporterName}
            onChange={(e) => handleChange('reporterName', e.target.value)}
            aria-invalid={Boolean(errors.reporterName)}
          />
          {errors.reporterName && <p className="field-error" role="alert">{errors.reporterName}</p>}
        </div>

        <div className="field">
          <label htmlFor="bug-description">Description *</label>
          <textarea
            id="bug-description"
            rows={4}
            placeholder="Steps to reproduce and expected vs actual behavior..."
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            aria-invalid={Boolean(errors.description)}
          />
          {errors.description && <p className="field-error" role="alert">{errors.description}</p>}
        </div>

        {serverError && <div className="alert-error" role="alert">{serverError}</div>}
        {successMsg && <div className="alert-success" role="status">{successMsg}</div>}

        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : 'Submit Bug Report'}
        </button>
      </form>
    </aside>
  );
}
