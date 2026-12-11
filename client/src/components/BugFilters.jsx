import { SEVERITIES, STATUSES } from '../constants.js';

export function BugFilters({ filters, onChange, onClear, totalShown }) {
  const hasFilters =
    filters.status !== 'All' || filters.severity !== 'All' || filters.q.trim() !== '';

  return (
    <div className="filters-bar">
      <div className="filter-search">
        <label htmlFor="filter-q" className="sr-only">Search bugs</label>
        <input
          id="filter-q"
          type="search"
          placeholder="Search title, description, or reporter..."
          value={filters.q}
          onChange={(e) => onChange({ ...filters, q: e.target.value })}
        />
      </div>

      <div className="filter-selects">
        <label className="inline-filter">
          <span>Status</span>
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
          >
            <option value="All">All</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </label>

        <label className="inline-filter">
          <span>Severity</span>
          <select
            aria-label="Filter by severity"
            value={filters.severity}
            onChange={(e) => onChange({ ...filters, severity: e.target.value })}
          >
            <option value="All">All</option>
            {SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>{sev}</option>
            ))}
          </select>
        </label>

        {hasFilters && (
          <button type="button" className="btn-secondary" onClick={onClear}>
            Clear filters
          </button>
        )}
      </div>

      <div className="filter-count">
        Showing <strong>{totalShown}</strong> {totalShown === 1 ? 'bug' : 'bugs'}
      </div>
    </div>
  );
}
