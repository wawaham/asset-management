import assert from 'node:assert/strict';
import test from 'node:test';
import { checklistGroups, checklistProgress } from './property-checklist.js';
import { previewPlanningImport } from './planning-import.js';

test('each pre-agreement checklist item has a unique stable key', () => {
  const ids = checklistGroups.flatMap(({ items }) => items.map(([id]) => id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('deposit') && ids.includes('owner') && ids.includes('leaks'));
  assert.equal(checklistProgress().total, ids.length);
});

test('progress counts verified and non-applicable items without counting follow-ups or notes as resolved', () => {
  const entries = { light: { status: 'done' }, leaks: { status: 'followup' }, water: { status: 'na' }, repairs: { note: 'Quotation pending' }, unknown: { status: 'done' } };
  assert.deepEqual(checklistProgress(entries, [checklistGroups[0]]), {
    total: 5, done: 1, na: 1, followup: 1, resolved: 2,
  });
});

test('the purchase checklist covers the separate proofs and contingencies from the apartment comparison', () => {
  const keys = new Set(checklistGroups.flatMap(({ items }) => items.map(([id]) => id)));
  for (const key of ['existing-deposit', 'purchase-ownership', 'mortgage-release', 'registered-households',
    'tax-certificates', 'broker-guarantee', 'loan-condition', 'permit-condition', 'changes-before-transfer', 'signed-copy']) {
    assert.ok(keys.has(key), key);
  }
});

test('checklist imports preserve existing records and add only previously unseen apartments', () => {
  const existing = { id: 'same', name: 'Existing', entries: { owner: { status: 'followup', note: 'Check authority' } } };
  const added = { id: 'other', name: 'Other', entries: {} };
  const shared = { venue: '100', propertyChecklists: [existing] };
  const previous = { propertyChecklists: [{ id: 'same', name: 'Draft' }, added, added] };
  assert.deepEqual(previewPlanningImport('home_budget', shared, previous, {}), {
    additions: 1, data: { ...shared, propertyChecklists: [existing, added] },
  });
});
