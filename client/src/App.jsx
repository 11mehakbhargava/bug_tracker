import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchBugs,
  createBugApi,
  updateBugApi,
  submitReviewNoteApi
} from './api.js';
import { HeaderBar } from './components/HeaderBar.jsx';
import { ReportBugForm } from './components/ReportBugForm.jsx';
import { BugFilters } from './components/BugFilters.jsx';
import { BugList } from './components/BugList.jsx';

const DEFAULT_FILTERS = { status: 'All', severity: 'All', q: '' };
const DEFAULT_STATS = { total: 0, open: 0, inProgress: 0, resolved: 0, closed: 0, critical: 0 };

export default function App() {
  const [role, setRole] = useState('reporter');
  const [bugs, setBugs] = useState([]);
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const latestRequestId = useRef(0);

  const loadBugs = useCallback(async (activeFilters, signal) => {
    const requestId = ++latestRequestId.current;
    setLoadError('');
    try {
      const data = await fetchBugs(activeFilters, { signal });
      if (requestId !== latestRequestId.current) return;
      setBugs(data.bugs);
      setStats(data.stats);
    } catch (err) {
      if (err?.name === 'AbortError' || requestId !== latestRequestId.current) return;
      setLoadError(err.message || 'Unable to load bugs from server.');
    } finally {
      if (requestId === latestRequestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadBugs(filters, controller.signal);
    return () => controller.abort();
  }, [filters, loadBugs]);

  async function handleReportBug(payload) {
    await createBugApi(payload, role);
    await loadBugs(filters);
  }

  async function handleUpdateBug(id, patch) {
    await updateBugApi(id, patch, role);
    await loadBugs(filters);
  }

  async function handleSubmitReviewNote(id, payload) {
    await submitReviewNoteApi(id, payload, role);
    await loadBugs(filters);
  }

  const hasActiveFilters =
    filters.status !== 'All' || filters.severity !== 'All' || filters.q.trim() !== '';

  return (
    <div className="app-shell">
      <HeaderBar role={role} onRoleChange={setRole} stats={stats} />

      <main className="main-grid">
        <ReportBugForm onSubmitBug={handleReportBug} />

        <section className="panel list-panel" aria-label="Reported bugs">
          <BugFilters
            filters={filters}
            onChange={setFilters}
            onClear={() => setFilters(DEFAULT_FILTERS)}
            totalShown={bugs.length}
          />

          {loadError && (
            <div className="alert-error" role="alert">
              {loadError}
            </div>
          )}

          <BugList
            bugs={bugs}
            loading={loading}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={() => setFilters(DEFAULT_FILTERS)}
            role={role}
            onUpdateBug={handleUpdateBug}
            onSubmitReviewNote={handleSubmitReviewNote}
          />
        </section>
      </main>
    </div>
  );
}
