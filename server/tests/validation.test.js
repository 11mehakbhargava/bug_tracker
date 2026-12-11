import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SEVERITIES,
  STATUSES,
  ROLES,
  parseRole,
  validateCreateBug,
  validateUpdateBug,
  validateReviewNote
} from '../src/validation.js';

describe('validation and role policy', () => {
  it('exposes exact allowed severities, statuses, and roles', () => {
    assert.deepEqual(SEVERITIES, ['Low', 'Medium', 'High', 'Critical']);
    assert.deepEqual(STATUSES, ['Open', 'In Progress', 'Resolved', 'Closed']);
    assert.deepEqual(ROLES, ['reporter', 'admin']);
  });

  it('parses valid roles strictly and returns null for invalid/missing values', () => {
    assert.equal(parseRole('reporter'), 'reporter');
    assert.equal(parseRole('admin'), 'admin');
    assert.equal(parseRole(undefined), null);
    assert.equal(parseRole(''), null);
    assert.equal(parseRole('guest'), null);
    assert.equal(parseRole('ADMIN'), null);
  });

  it('validates and trims create-bug payload while ignoring client-supplied status', () => {
    const res = validateCreateBug({
      title: '  Login spinner never stops  ',
      description: '  Spinner keeps rotating after failed network request.  ',
      severity: 'High',
      reporterName: '  Kavya (QA)  ',
      status: 'Closed'
    });

    assert.equal(res.ok, true);
    assert.deepEqual(res.data, {
      title: 'Login spinner never stops',
      description: 'Spinner keeps rotating after failed network request.',
      severity: 'High',
      reporterName: 'Kavya (QA)'
    });
    assert.equal('status' in res.data, false);
  });

  it('rejects whitespace-only, out-of-range, and invalid severity in create-bug', () => {
    const blankRes = validateCreateBug({
      title: '   ',
      description: '    ',
      severity: 'Urgent',
      reporterName: ' '
    });
    assert.equal(blankRes.ok, false);
    assert.ok(blankRes.errors.title);
    assert.ok(blankRes.errors.description);
    assert.ok(blankRes.errors.severity);
    assert.ok(blankRes.errors.reporterName);

    const boundsRes = validateCreateBug({
      title: 'ab',
      description: 'abcd',
      severity: 'Low',
      reporterName: 'A'
    });
    assert.equal(boundsRes.ok, false);
    assert.ok(boundsRes.errors.title);
    assert.ok(boundsRes.errors.description);
    assert.ok(boundsRes.errors.reporterName);

    const tooLongRes = validateCreateBug({
      title: 'x'.repeat(121),
      description: 'y'.repeat(1001),
      severity: 'Medium',
      reporterName: 'z'.repeat(51)
    });
    assert.equal(tooLongRes.ok, false);
    assert.ok(tooLongRes.errors.title);
    assert.ok(tooLongRes.errors.description);
    assert.ok(tooLongRes.errors.reporterName);
  });

  it('validates update-bug payload and rejects empty, clearReviewNote:false, or invalid enums', () => {
    const okRes = validateUpdateBug({ severity: 'Critical', status: 'In Progress', clearReviewNote: true });
    assert.equal(okRes.ok, true);
    assert.deepEqual(okRes.data, {
      severity: 'Critical',
      status: 'In Progress',
      clearReviewNote: true
    });

    assert.equal(validateUpdateBug({}).ok, false);
    assert.equal(validateUpdateBug({ clearReviewNote: false }).ok, false);

    const badEnum = validateUpdateBug({ severity: 'Blocker', status: 'Done' });
    assert.equal(badEnum.ok, false);
    assert.ok(badEnum.errors.severity);
    assert.ok(badEnum.errors.status);
  });

  it('validates reporter review note input', () => {
    const okRes = validateReviewNote({
      reviewNote: '  Please recheck on Safari 18  ',
      reviewNoteBy: '  Aarav (QA)  '
    });
    assert.equal(okRes.ok, true);
    assert.deepEqual(okRes.data, {
      reviewNote: 'Please recheck on Safari 18',
      reviewNoteBy: 'Aarav (QA)'
    });

    const badRes = validateReviewNote({
      reviewNote: '  ',
      reviewNoteBy: 'X'
    });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.reviewNote);
    assert.ok(badRes.errors.reviewNoteBy);
  });

  it('validates resolutionNote in update-bug and forces/requires Resolved status', () => {
    const okResolve = validateUpdateBug({
      resolutionNote: '  Patched click handler in checkout button  ',
      clearReviewNote: true
    });
    assert.equal(okResolve.ok, true);
    assert.deepEqual(okResolve.data, {
      status: 'Resolved',
      resolutionNote: 'Patched click handler in checkout button',
      clearReviewNote: true
    });

    const blankResolve = validateUpdateBug({ status: 'Resolved', resolutionNote: '   ' });
    assert.equal(blankResolve.ok, false);
    assert.ok(blankResolve.errors.resolutionNote);

    const mismatchStatus = validateUpdateBug({
      status: 'Open',
      resolutionNote: 'Fixed something'
    });
    assert.equal(mismatchStatus.ok, false);
    assert.ok(mismatchStatus.errors.status);
  });
});
