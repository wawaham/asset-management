import assert from 'node:assert/strict';
import test from 'node:test';
import { checklistGroups, checklistProgress, savedLegacyChecklistItems } from './property-checklist.js';
import { previewPlanningImport } from './planning-import.js';

test('each pre-agreement checklist item has a unique stable key', () => {
  const ids = checklistGroups.flatMap(({ items }) => items.map(([id]) => id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('deposit') && ids.includes('owner') && ids.includes('leak-marks'));
  assert.equal(checklistProgress().total, ids.length);
});

test('progress counts verified and non-applicable items without counting follow-ups or notes as resolved', () => {
  const entries = { 'room-sunlight': { status: 'done' }, 'leak-marks': { status: 'followup' }, 'heating-system': { status: 'na' }, electrical: { note: 'Quotation pending' }, unknown: { status: 'done' } };
  assert.deepEqual(checklistProgress(entries, checklistGroups.filter(({ id }) => id === 'visit')), {
    total: 15, done: 1, na: 1, followup: 1, resolved: 2,
  });
});

test('the three on-site sections offer a separate check for each of the 35 requested items', () => {
  const expected = {
    complex: ['walk-to-station', 'commute-bus', 'traffic-noise', 'garage-access', 'parking-capacity', 'elevator',
      'recycling', 'stroller-access', 'neighborhood-services', 'common-repairs'],
    visit: ['room-sunlight', 'obstructed-view', 'window-noise', 'window-replacement', 'condensation', 'leak-marks',
      'tap-pressure', 'bath-drainage', 'hot-water-rust', 'heating-system', 'plumbing-odors', 'extension-work',
      'electrical', 'appliance-space', 'neighbor-noise'],
    broker: ['selling-reason', 'listing-history', 'comparables', 'competing-listings', 'seller-closing-date',
      'tenant', 'seasonal-fees', 'negotiation-range', 'renewal-status', 'renovation-history'],
  };
  for (const [id, keys] of Object.entries(expected)) {
    assert.deepEqual(checklistGroups.find((group) => group.id === id).items.map(([key]) => key), keys);
  }
});

test('old bundled checks and notes are displayed only when saved and never complete new checks by default', () => {
  const entries = {
    parking: { status: 'done', note: 'Entrance ramp' }, light: { note: 'Living room only' },
    maintenance: { status: 'na' }, asking: { status: 'followup' }, commute: { status: 'todo' },
    comparables: { status: 'done' }, tenant: { note: 'Owner lives there' },
  };
  assert.deepEqual(savedLegacyChecklistItems(entries).map(([key]) => key), ['light', 'parking', 'maintenance', 'asking']);
  assert.deepEqual(savedLegacyChecklistItems(), []);
  assert.equal(checklistProgress(entries).done, 1);
  assert.equal(checklistProgress(entries).followup, 0);
  assert.equal(checklistProgress(entries).na, 0);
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
