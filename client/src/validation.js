import { SEVERITIES } from './constants.js';

function validateText(value, label, min, max) {
  if (typeof value !== 'string') {
    return { ok: false, error: `${label} is required.` };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: `${label} cannot be blank.` };
  }
  if (trimmed.length < min) {
    return { ok: false, error: `${label} must be at least ${min} characters.` };
  }
  if (trimmed.length > max) {
    return { ok: false, error: `${label} must be at most ${max} characters.` };
  }
  return { ok: true, value: trimmed };
}

/**
 * Validate Report Bug form values before calling the backend API.
 */
export function validateBugForm(values) {
  const errors = {};
  const titleCheck = validateText(values?.title, 'Title', 3, 120);
  if (!titleCheck.ok) errors.title = titleCheck.error;

  const descCheck = validateText(values?.description, 'Description', 5, 1000);
  if (!descCheck.ok) errors.description = descCheck.error;

  const reporterCheck = validateText(values?.reporterName, 'Reporter name', 2, 50);
  if (!reporterCheck.ok) errors.reporterName = reporterCheck.error;

  if (!SEVERITIES.includes(values?.severity)) {
    errors.severity = `Severity must be one of: ${SEVERITIES.join(', ')}.`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      title: titleCheck.value,
      description: descCheck.value,
      severity: values.severity,
      reporterName: reporterCheck.value
    }
  };
}

/**
 * Validate a Reporter-to-Admin review request note.
 */
export function validateReviewNoteInput(values) {
  const errors = {};
  const noteCheck = validateText(values?.reviewNote, 'Review note', 3, 300);
  if (!noteCheck.ok) errors.reviewNote = noteCheck.error;

  const byCheck = validateText(values?.reviewNoteBy, 'Your name', 2, 50);
  if (!byCheck.ok) errors.reviewNoteBy = byCheck.error;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      reviewNote: noteCheck.value,
      reviewNoteBy: byCheck.value
    }
  };
}

/**
 * Validate an Admin resolution note when resolving a bug.
 */
export function validateResolutionInput(value) {
  return validateText(value, 'Resolution note', 3, 500);
}
