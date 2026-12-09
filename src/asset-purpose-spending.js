import { parseManwon, summarizeHomePurchasePayments } from './planning-model.js';

function recordedWeddingCost(byMonth, month) {
  const value = byMonth[month];
  return /^(?:\d+\.?\d*|\.\d+)$/.test(String(value ?? '').trim()) ? parseManwon(value) : null;
}

export function assetPurposeSpending(plan, month, previousMonth, assetChange) {
  const weddingByMonth = plan.weddingCashSpentByMonth ?? {};
  const reflected = {
    wedding: recordedWeddingCost(weddingByMonth, month),
    home: summarizeHomePurchasePayments(plan, month).cashReflected,
  };
  if (!previousMonth) return { reflected, comparison: null };

  const previousWedding = recordedWeddingCost(weddingByMonth, previousMonth);
  const wedding = reflected.wedding === null || previousWedding === null ? null : reflected.wedding - previousWedding;
  const weddingIncomplete = wedding === null && Object.keys(weddingByMonth).some((key) =>
    key <= month && recordedWeddingCost(weddingByMonth, key) !== null);
  const home = reflected.home - summarizeHomePurchasePayments(plan, previousMonth).cashReflected;
  return {
    reflected,
    comparison: { wedding, home, other: assetChange + (wedding ?? 0) + home, weddingIncomplete },
  };
}
