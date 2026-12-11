export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

export const ROLE_OPTIONS = [
  {
    value: 'reporter',
    label: 'Reporter (QA)',
    hint: 'Can report bugs, filter list, and send review notes to Admin. Severity & Status edits are locked.'
  },
  {
    value: 'admin',
    label: 'Developer / Admin',
    hint: 'Full triage access: can report bugs, update Severity & Status, and mark Reporter notes addressed.'
  }
];
