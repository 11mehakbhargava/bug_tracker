import { BugCard } from './BugCard.jsx';

export function BugList({
  bugs,
  loading,
  hasActiveFilters,
  onClearFilters,
  role,
  onUpdateBug,
  onSubmitReviewNote
}) {
  if (loading) {
    return (
      <div className="empty-state">
        <p>Loading bug records from SQLite...</p>
      </div>
    );
  }

  if (bugs.length === 0) {
    return (
      <div className="empty-state" role="status">
        <h3>{hasActiveFilters ? 'No bugs match your current filters' : 'No bugs reported yet'}</h3>
        <p>
          {hasActiveFilters
            ? 'Try clearing or adjusting your search query, status, or severity filter.'
            : 'Use the Report a Bug form to create the first issue record.'}
        </p>
        {hasActiveFilters && (
          <button type="button" className="btn-primary btn-sm" onClick={onClearFilters}>
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bug-list">
      {bugs.map((bug) => (
        <BugCard
          key={bug.id}
          bug={bug}
          role={role}
          onUpdateBug={onUpdateBug}
          onSubmitReviewNote={onSubmitReviewNote}
        />
      ))}
    </div>
  );
}
