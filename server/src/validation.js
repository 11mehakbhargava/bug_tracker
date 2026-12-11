export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
export const ROLES = ['reporter', 'admin'];

function validateTrimmedString(value, label, min, max) {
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
 * Parse the simulated X-User-Role header strictly ('reporter' or 'admin' only).
 */
export function parseRole(headerValue) {
  if (typeof headerValue !== 'string') return null;
  return ROLES.includes(headerValue) ? headerValue : null;
}

/**
 * Validate payload for reporting a new bug. Forces no client-supplied status.
 */
export function validateCreateBug(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      errors: { form: 'Request body must be a JSON object.' },
      message: 'Invalid request body.'
    };
  }

  const errors = {};
  const titleCheck = validateTrimmedString(payload.title, 'Title', 3, 120);
  if (!titleCheck.ok) errors.title = titleCheck.error;

  const descCheck = validateTrimmedString(payload.description, 'Description', 5, 1000);
  if (!descCheck.ok) errors.description = descCheck.error;

  const reporterCheck = validateTrimmedString(payload.reporterName, 'Reporter name', 2, 50);
  if (!reporterCheck.ok) errors.reporterName = reporterCheck.error;

  if (!SEVERITIES.includes(payload.severity)) {
    errors.severity = `Severity must be one of: ${SEVERITIES.join(', ')}.`;
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errors,
      message: Object.values(errors)[0]
    };
  }

  return {
    ok: true,
    data: {
      title: titleCheck.value,
      description: descCheck.value,
      severity: payload.severity,
      reporterName: reporterCheck.value
    }
  };
}

/**
 * Validate payload for admin updates to severity, status, or clearing a review note.
 */
export function validateUpdateBug(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      errors: { form: 'Request body must be a JSON object.' },
      message: 'Invalid request body.'
    };
  }

  const errors = {};
  const data = {};

  if (payload.severity !== undefined) {
    if (!SEVERITIES.includes(payload.severity)) {
      errors.severity = `Severity must be one of: ${SEVERITIES.join(', ')}.`;
    } else {
      data.severity = payload.severity;
    }
  }

  if (payload.status !== undefined) {
    if (!STATUSES.includes(payload.status)) {
      errors.status = `Status must be one of: ${STATUSES.join(', ')}.`;
    } else {
      data.status = payload.status;
    }
  }

  if (payload.clearReviewNote !== undefined) {
    if (typeof payload.clearReviewNote !== 'boolean') {
      errors.clearReviewNote = 'clearReviewNote must be a boolean.';
    } else if (payload.clearReviewNote) {
      data.clearReviewNote = true;
    }
  }

  if (payload.resolutionNote !== undefined) {
    const noteCheck = validateTrimmedString(payload.resolutionNote, 'Resolution note', 3, 500);
    if (!noteCheck.ok) {
      errors.resolutionNote = noteCheck.error;
    } else {
      data.resolutionNote = noteCheck.value;
    }

    if (payload.status === undefined) {
      data.status = 'Resolved';
    } else if (payload.status !== 'Resolved' && !errors.status) {
      errors.status = 'Status must be Resolved when providing a resolution note.';
    }
  }

  if (Object.keys(errors).length === 0 && Object.keys(data).length === 0) {
    errors.form = 'Provide at least one field to update (severity, status, resolutionNote, or clearReviewNote).';
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errors,
      message: Object.values(errors)[0]
    };
  }

  return { ok: true, data };
}

/**
 * Validate payload for submitting a reporter review request/note for admin.
 */
export function validateReviewNote(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      errors: { form: 'Request body must be a JSON object.' },
      message: 'Invalid request body.'
    };
  }

  const errors = {};
  const noteCheck = validateTrimmedString(payload.reviewNote, 'Review note', 3, 300);
  if (!noteCheck.ok) errors.reviewNote = noteCheck.error;

  const byCheck = validateTrimmedString(payload.reviewNoteBy, 'Requester name', 2, 50);
  if (!byCheck.ok) errors.reviewNoteBy = byCheck.error;

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errors,
      message: Object.values(errors)[0]
    };
  }

  return {
    ok: true,
    data: {
      reviewNote: noteCheck.value,
      reviewNoteBy: byCheck.value
    }
  };
}
