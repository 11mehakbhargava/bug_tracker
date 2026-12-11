const API_BASE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  'http://localhost:3001'
).replace(/\/+$/, '');

async function requestJson(url, options = {}) {
  const res = await fetch(`${API_BASE_URL}${url}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.errors = data.errors || null;
    throw err;
  }
  return data;
}

export function fetchBugs(filters = {}, options = {}) {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters.severity && filters.severity !== 'All') params.set('severity', filters.severity);
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());
  const qs = params.toString();
  const fetchOptions = options.signal ? { signal: options.signal } : {};
  return requestJson(`/api/bugs${qs ? `?${qs}` : ''}`, fetchOptions);
}

export function createBugApi(payload, role) {
  return requestJson('/api/bugs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Role': role
    },
    body: JSON.stringify(payload)
  });
}

export function updateBugApi(id, patch, role) {
  return requestJson(`/api/bugs/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Role': role
    },
    body: JSON.stringify(patch)
  });
}

export function submitReviewNoteApi(id, payload, role) {
  return requestJson(`/api/bugs/${id}/review-note`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Role': role
    },
    body: JSON.stringify(payload)
  });
}
