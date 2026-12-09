import assert from 'node:assert/strict';
import test from 'node:test';
import { assetPurposeSpending } from './asset-purpose-spending.js';

const payment = (id, amount, reflectedMonth, source = 'cash') =>
  ({ id, stage: 'deposit', date: '2026-10-12', amount, source, reflectedMonth });

test('explains the saved asset drop without adding either purpose to current assets', () => {
  const plan = {
    weddingCashSpentByMonth: { '2026-11': '0', '2026-12': '1000' },
    homePurchasePayments: [
      payment('applied', 40_000_000, '2026-12'),
      payment('loan', 100_000_000, '2026-12', 'loan'),
      payment('not-yet-reflected', 500_000, ''),
      payment('future-snapshot', 50_000_000, '2027-01'),
    ],
  };
  assert.deepEqual(assetPurposeSpending(plan, '2026-12', '2026-11', -50_000_000), {
    reflected: { wedding: 10_000_000, home: 40_000_000 },
    comparison: { wedding: 10_000_000, home: 40_000_000, other: 0, weddingIncomplete: false },
  });
});

test('compares cumulative amounts across the actual saved months', () => {
  const plan = {
    weddingCashSpentByMonth: { '2026-10': '400', '2026-11': '550', '2026-12': '600' },
    homePurchasePayments: [payment('earlier', 10_000_000, '2026-10'), payment('since', 20_000_000, '2026-12')],
  };
  const { reflected, comparison } = assetPurposeSpending(plan, '2026-12', '2026-10', -20_000_000);
  assert.deepEqual(reflected, { wedding: 6_000_000, home: 30_000_000 });
  assert.deepEqual(comparison, { wedding: 2_000_000, home: 20_000_000, other: 2_000_000, weddingIncomplete: false });
});

test('does not infer that an unrecorded wedding month had zero spending', () => {
  const plan = {
    weddingCashSpentByMonth: { '2026-11': '', '2026-12': '1000' },
    homePurchasePayments: [payment('deposit', 40_000_000, '2026-12')],
  };
  const { comparison } = assetPurposeSpending(plan, '2026-12', '2026-11', -50_000_000);
  assert.deepEqual(comparison, { wedding: null, home: 40_000_000, other: -10_000_000, weddingIncomplete: true });
  assert.equal(assetPurposeSpending(plan, '2026-12', null, 0).comparison, null);
});
