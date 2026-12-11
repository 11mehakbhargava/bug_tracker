import { ROLE_OPTIONS } from '../constants.js';

export function HeaderBar({ role, onRoleChange, stats }) {
  const activeRoleInfo = ROLE_OPTIONS.find((item) => item.value === role);

  return (
    <header className="topbar">
      <div className="topbar-row">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">NT</div>
          <div>
            <div className="brand-title-row">
              <h1>NovaTrack Bug Tracker</h1>
              <span className="env-pill">Simulated QA · No Real PII</span>
            </div>
            <p className="brand-subtitle">
              Report issues, request triage reviews, and persist severity &amp; status updates in SQLite.
            </p>
          </div>
        </div>

        <div className="role-switcher-box" role="group" aria-label="Simulated role switcher">
          <span className="role-label">Active Role:</span>
          <div className="role-buttons">
            {ROLE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`role-btn ${role === option.value ? 'active' : ''}`}
                onClick={() => onRoleChange(option.value)}
                aria-pressed={role === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeRoleInfo && (
        <div className={`role-banner ${role}`}>
          <strong>{activeRoleInfo.label}:</strong> {activeRoleInfo.hint}
        </div>
      )}

      <section className="stats-grid" aria-label="Bug summary counts">
        <div className="stat-card">
          <span className="stat-label">Total Bugs</span>
          <strong className="stat-value">{stats.total}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Open</span>
          <strong className="stat-value text-blue">{stats.open}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">In Progress</span>
          <strong className="stat-value text-indigo">{stats.inProgress}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Resolved</span>
          <strong className="stat-value text-green">{stats.resolved}</strong>
        </div>
        <div className="stat-card stat-critical">
          <span className="stat-label">Critical</span>
          <strong className="stat-value text-red">{stats.critical}</strong>
        </div>
      </section>
    </header>
  );
}
