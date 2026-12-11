import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBugForm,
  validateReviewNoteInput,
  validateResolutionInput
} from '../src/validation.js';

describe('client form validation', () => {
  it('accepts valid bug report fields and trims whitespace', () => {
    const res = validateBugForm({
      title: '  Broken pagination on reports page  ',
      description: '  Next page button keeps loading page 1 repeatedly.  ',
      severity: 'High',
      reporterName: '  Sanya (QA)  '
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.data, {
      title: 'Broken pagination on reports page',
      description: 'Next page button keeps loading page 1 repeatedly.',
      severity: 'High',
      reporterName: 'Sanya (QA)'
    });
  });

  it('rejects whitespace-only and out-of-bounds bug form inputs', () => {
    const blank = validateBugForm({
      title: '   ',
      description: '   ',
      severity: 'Invalid',
      reporterName: '  '
    });
    assert.equal(blank.ok, false);
    assert.ok(blank.errors.title);
    assert.ok(blank.errors.description);
    assert.ok(blank.errors.severity);
    assert.ok(blank.errors.reporterName);

    const bounds = validateBugForm({
      title: 'ab',
      description: '1234',
      severity: 'Low',
      reporterName: 'A'
    });
    assert.equal(bounds.ok, false);
    assert.ok(bounds.errors.title);
    assert.ok(bounds.errors.description);
    assert.ok(bounds.errors.reporterName);

    const tooLong = validateBugForm({
      title: 'a'.repeat(121),
      description: 'b'.repeat(1001),
      severity: 'Low',
      reporterName: 'c'.repeat(51)
    });
    assert.equal(tooLong.ok, false);
    assert.ok(tooLong.errors.title);
    assert.ok(tooLong.errors.description);
    assert.ok(tooLong.errors.reporterName);
  });

  it('validates review note input for length and whitespace', () => {
    const okRes = validateReviewNoteInput({
      reviewNote: '  Needs urgent triage for demo  ',
      reviewNoteBy: '  Rohan (QA)  '
    });
    assert.equal(okRes.ok, true);
    assert.deepEqual(okRes.data, {
      reviewNote: 'Needs urgent triage for demo',
      reviewNoteBy: 'Rohan (QA)'
    });

    const badRes = validateReviewNoteInput({
      reviewNote: '  ',
      reviewNoteBy: 'X'
    });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.reviewNote);
    assert.ok(badRes.errors.reviewNoteBy);
  });

  it('validates admin resolution note input for length and whitespace', () => {
    const okRes = validateResolutionInput('  Fixed click handler on mobile Safari  ');
    assert.equal(okRes.ok, true);
    assert.equal(okRes.value, 'Fixed click handler on mobile Safari');

    const blankRes = validateResolutionInput('   ');
    assert.equal(blankRes.ok, false);
    assert.ok(blankRes.error);

    const shortRes = validateResolutionInput('ok');
    assert.equal(shortRes.ok, false);
    assert.ok(shortRes.error);
  });
});
