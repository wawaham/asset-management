import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateHomeBudget, parseManwon, sortWeddingGuests, summarizeGuestGifts, summarizeGuestHeadcount, summarizeParentGuests, summarizeWeddingExpenses, summarizeWeddingGiftAllocations, weddingExpenses, weddingLedgerExpenses } from './planning-model.js';
import { previewPlanningImport } from './planning-import.js';

test('subtracts every expense group and reserve before adding the planned mortgage', () => {
  const budget = calculateHomeBudget(400_000_000, {
    excluded: '5000', reserve: '2000', loan: '30000', target: '60000',
    tax: '1100', broker: '210', legal: '80', bond: '30', registration: '20', purchaseExtra: '10',
    venue: '1000', honeymoon: '500', appliances: '600', furniture: '400',
  });
  assert.deepEqual(budget.groupTotals, [14_500_000, 15_000_000, 10_000_000]);
  assert.equal(budget.ownBudget, 290_500_000);
  assert.equal(budget.maxPrice, 590_500_000);
  assert.equal(budget.targetBalance, -9_500_000);
});

const payment = (id, amount, source = 'cash', reflectedMonth = '') =>
  ({ id, stage: 'deposit', amount, source, date: '2026-12-09', reflectedMonth });

test('already paid cash keeps the price ceiling unchanged before and after the snapshot reflects it', () => {
  const plan = { target: '95000', loan: '60000', reserve: '1000' };
  const before = calculateHomeBudget(370_000_000, plan, undefined, '2026-11');
  const pending = calculateHomeBudget(370_000_000, { ...plan, homePurchasePayments: [payment('a', 30_000_000)] }, undefined, '2026-11');
  const reflectedPlan = { ...plan, homePurchasePayments: [payment('a', 30_000_000, 'cash', '2026-12')] };
  const reflected = calculateHomeBudget(340_000_000, reflectedPlan, undefined, '2026-12');
  assert.equal(before.maxPrice, 960_000_000);
  assert.equal(before.targetBalance, 10_000_000);
  for (const result of [pending, reflected, calculateHomeBudget(340_000_000, reflectedPlan, undefined, '2027-01')]) {
    assert.equal(result.maxPrice, before.maxPrice);
    assert.equal(result.targetBalance, before.targetBalance);
    assert.equal(result.ownBudget, 330_000_000);
    assert.equal(result.remainingPrice, 920_000_000);
  }
  assert.equal(pending.payments.cashNotReflected, 30_000_000);
  assert.equal(reflected.payments.cashNotReflected, 0);
  assert.equal(calculateHomeBudget(370_000_000, reflectedPlan, undefined, '2026-11').payments.cashNotReflected, 30_000_000);
});

test('loan-funded payments count as paid once and only undrawn loans fund the remaining price', () => {
  const plan = { target: '20000', loan: '25000', reserve: '2000', homePurchasePayments: [
    payment('a', 10_000_000, 'cash', '2026-12'), payment('b', 130_000_000, 'loan'),
  ] };
  const budget = calculateHomeBudget(20_000_000, plan, undefined, '2026-12');
  assert.equal(budget.loanRemaining, 120_000_000);
  assert.equal(budget.payments.paidTotal, 140_000_000);
  assert.equal(budget.remainingPrice, 60_000_000);
  assert.equal(budget.targetBalance, 0);
  assert.equal(budget.maxPrice, 260_000_000);
});

test('paid-only money cannot make up a shortfall for non-purchase expenses', () => {
  const budget = calculateHomeBudget(10_000_000, { target: '95000', loan: '60000', tax: '1000', reserve: '500',
    homePurchasePayments: [payment('a', 100_000_000, 'cash', '2026-12')] }, undefined, '2026-12');
  assert.equal(budget.payments.paidTotal, 100_000_000);
  assert.equal(budget.outlayGap, 5_000_000);
  assert.equal(budget.maxPrice, 0);
});

test('importing local home payments does not overwrite existing shared payments', () => {
  const saved = payment('a', 500_000);
  const newPayment = payment('b', 50_000);
  const result = previewPlanningImport('home_budget', { homePurchasePayments: [saved] },
    { homePurchasePayments: [payment('a', 90_000), newPayment, newPayment] }, {});
  assert.deepEqual(result, { additions: 1, data: { homePurchasePayments: [saved, newPayment] } });
});

test('a planned mortgage does not cover non-purchase cash needs', () => {
  const budget = calculateHomeBudget(20_000_000, { reserve: '3000', loan: '30000', target: '15000' });
  assert.equal(budget.maxPrice, 0);
  assert.equal(budget.outlayGap, 10_000_000);
  assert.equal(budget.targetBalance, -10_000_000);
});

test('an overestimated mortgage cannot inflate cash left over on a cheaper home', () => {
  const budget = calculateHomeBudget(50_000_000, { loan: '40000', target: '20000', reserve: '1000' });
  assert.equal(budget.targetBalance, 40_000_000);
});

test('fractional ten-thousand won input is converted to whole won', () => {
  assert.equal(parseManwon('1.2345'), 12345);
  assert.equal(parseManwon(''), 0);
  assert.equal(parseManwon('-100'), 0);
  assert.equal(parseManwon('Infinity'), 0);
});

test('guest sorting handles Korean names, relations, blank relations and numeric amounts', () => {
  const guests = [
    { name: '홍길동', relation: '친구', expected: '5', received: '15' },
    { name: '박지수', relation: '', expected: '50', received: '' },
    { name: '김민수', relation: '가족', expected: '10', received: '5' },
    { name: '이수진', relation: '친구', expected: '10', received: '20' },
  ];
  const names = (order) => sortWeddingGuests(guests, order).map(({ name }) => name);
  assert.deepEqual(names('name'), ['김민수', '박지수', '이수진', '홍길동']);
  assert.deepEqual(names('relation'), ['김민수', '이수진', '홍길동', '박지수']);
  assert.deepEqual(names('expected'), ['박지수', '김민수', '이수진', '홍길동']);
  assert.deepEqual(names('received'), ['이수진', '홍길동', '김민수', '박지수']);
  assert.deepEqual(names('registered'), ['홍길동', '박지수', '김민수', '이수진']);
});

test('company gifts are counted separately without dropping company contributions', () => {
  const guests = [
    { relation: '직장', status: 'attending', expected: '20' },
    { companyPaid: true, status: 'attending', expected: '40', received: '50' },
    { companyPaid: true, received: '10' },
    { companyPaid: false, status: 'declined' },
  ];
  assert.deepEqual(summarizeGuestHeadcount(guests), { people: 2, companies: 2, attending: 1 });
  assert.deepEqual(summarizeGuestGifts(guests), { received: 600_000, expected: 200_000 });
});

test('parent counts add to headcount and only attending parents guests contribute estimated gifts', () => {
  const guests = [{ status: 'attending', received: '10' }, { companyPaid: true, received: '30' }];
  const first = { people: '45', attending: '30', averageGift: '10.5' };
  const second = { people: '20', attending: '8', averageGift: '12' };
  assert.deepEqual(summarizeParentGuests(first), { people: 45, attending: 30, averageGift: 105_000, expected: 3_150_000 });
  assert.deepEqual(summarizeGuestHeadcount(guests, first), { people: 46, companies: 1, attending: 31 });
  assert.deepEqual(summarizeGuestGifts(guests, { first, second }), { received: 400_000, expected: 4_110_000 });
  assert.equal(summarizeParentGuests({ ...first, attending: '' }).expected, 0);
});

test('only missing parent estimates are imported into a shared guest list', () => {
  const first = { people: '45', attending: '30', averageGift: '10' };
  const second = { people: '20', attending: '8', averageGift: '12' };
  const shared = { guests: [], parentGuestEstimates: { first } };
  const previous = { parentGuestEstimates: { first: { ...first, people: '65' }, second } };
  const result = previewPlanningImport('wedding_guests', shared, previous, {});
  assert.equal(result.additions, 1);
  assert.deepEqual(result.data, { guests: [], parentGuestEstimates: { first, second } });
});

test('legacy draft comparison detects company designation without marking older individual records changed', () => {
  const shared = { guests: [{ id: 'first' }, { id: 'second' }] };
  const draft = { guests: [{ id: 'first', companyPaid: true }, { id: 'second', companyPaid: false }] };
  const preview = previewPlanningImport('wedding_guests', shared, draft, {});
  assert.deepEqual([...preview.changedGuests.keys()], ['first']);
  assert.deepEqual(preview.data, shared);
});

test('gift totals use received amounts in place of estimates, including explicit zero', () => {
  const gifts = summarizeGuestGifts([
    { owner: '인웅', expected: '30', received: '20' },
    { owner: '운정', expected: '50', received: '' },
    { owner: '운정', expected: '10', received: '0' },
  ]);
  assert.deepEqual(gifts, { received: 200_000, expected: 500_000 });
});

test('the asset exclusion covers only received gifts, not estimates or additions', () => {
  const budget = calculateHomeBudget(10_000_000, { extraGifts: '20', giftsInAssets: '150' }, { received: 200_000, expected: 500_000 });
  assert.equal(budget.giftsInAssets, 200_000);
  assert.equal(budget.cash, 9_800_000);
  assert.equal(budget.maxPrice, 9_800_000);
});

test('the full wedding and honeymoon costs count even when gifts could cover them', () => {
  const plan = { venue: '2000', honeymoon: '500', reserve: '1000', loan: '30000', target: '60000' };
  const baseline = calculateHomeBudget(400_000_000, plan);
  const withGifts = calculateHomeBudget(400_000_000, { ...plan, extraGifts: '500', weddingGiftAllocations: { venue: 4_000_000 } },
    { received: 20_000_000, expected: 15_000_000 });
  assert.deepEqual(withGifts, baseline);
  assert.equal(withGifts.weddingOwnCost, 25_000_000);
  assert.equal(withGifts.ownBudget, 365_000_000);
  assert.equal(withGifts.maxPrice, 665_000_000);
  assert.equal(withGifts.targetBalance, 65_000_000);
});

test('gifts explicitly counted in the assets are excluded without lowering the wedding costs', () => {
  const budget = calculateHomeBudget(100_000_000, { venue: '2000', giftsInAssets: '300' }, { received: 5_000_000 });
  assert.equal(budget.giftsInAssets, 3_000_000);
  assert.equal(budget.cash, 97_000_000);
  assert.equal(budget.weddingOwnCost, 20_000_000);
  assert.equal(budget.ownBudget, 77_000_000);
});

test('wedding cash spending already reflected in assets does not lower the home purchase budget twice', () => {
  const plan = { venue: '2000', honeymoon: '500', loan: '30000', target: '60000' };
  const before = calculateHomeBudget(400_000_000, plan, undefined, '2026-11');
  const spentPlan = { ...plan, weddingCashSpentByMonth: { '2026-12': '30' } };
  const after = calculateHomeBudget(399_700_000, spentPlan, undefined, '2026-12');
  assert.equal(after.weddingOwnCost, 25_000_000);
  assert.equal(after.weddingRemaining, 24_700_000);
  assert.equal(after.ownBudget, before.ownBudget);
  assert.equal(after.maxPrice, before.maxPrice);
  assert.equal(after.targetBalance, before.targetBalance);
  assert.deepEqual(summarizeWeddingExpenses(spentPlan), summarizeWeddingExpenses(plan));
});

test('the adjustment applies only to its asset month and cannot make remaining wedding costs negative', () => {
  const plan = { venue: '2000', honeymoon: '500', weddingCashSpentByMonth: { '2026-11': '30', '2026-12': '2600' } };
  assert.equal(calculateHomeBudget(400_000_000, plan, undefined, '2026-11').weddingRemaining, 24_700_000);
  assert.equal(calculateHomeBudget(400_000_000, plan, undefined, '2027-01').weddingRemaining, 25_000_000);
  assert.equal(calculateHomeBudget(400_000_000, plan).weddingRemaining, 25_000_000);
  assert.equal(calculateHomeBudget(374_000_000, plan, undefined, '2026-12').maxPrice, 374_000_000);
});

test('imports missing wedding cash adjustment months without overwriting existing shared amounts', () => {
  const shared = { weddingCashSpentByMonth: { '2026-11': '30' } };
  const previous = { weddingCashSpentByMonth: { '2026-11': '35', '2026-12': '45' } };
  const result = previewPlanningImport('home_budget', shared, previous, {});
  assert.equal(result.additions, 1);
  assert.deepEqual(result.data, { weddingCashSpentByMonth: { '2026-11': '30', '2026-12': '45' } });
});

test('gifts with no wedding costs are fully reserved, not available for home expenses', () => {
  const budget = calculateHomeBudget(10_000_000, { tax: '2000', loan: '30000' }, { received: 30_000_000 });
  assert.equal(budget.ownBudget, 0);
  assert.equal(budget.outlayGap, 10_000_000);
  assert.equal(budget.maxPrice, 0);
});

test('each retirement fund and extra home funds increase own cash and target balance', () => {
  const plan = { tax: '1000', reserve: '2000', loan: '30000', target: '50000' };
  const original = calculateHomeBudget(200_000_000, plan);
  const funded = calculateHomeBudget(200_000_000, { ...plan, retirementInwoong: '3000', retirementWoonjung: '2000', extraHomeFunds: '500' });
  assert.equal(funded.addedHomeFunds, 55_000_000);
  assert.equal(funded.cash - original.cash, 55_000_000);
  assert.equal(funded.ownBudget - original.ownBudget, 55_000_000);
  assert.equal(funded.maxPrice - original.maxPrice, 55_000_000);
  assert.equal(funded.targetBalance - original.targetBalance, 55_000_000);
});

test('extra home funds remain available without counting gifts as home funds', () => {
  const budget = calculateHomeBudget(100_000_000, { venue: '1000', extraGifts: '3000', retirementInwoong: '1000', extraHomeFunds: '500' });
  assert.equal(budget.weddingOwnCost, 10_000_000);
  assert.equal(budget.ownBudget, 105_000_000);
});

test('wedding ledger compares split payments and refunds against the saved cash plan', () => {
  const plan = { venue: '100', studio: '0', broker: '15' };
  const withLedger = { ...plan, weddingLedgerBudget: { venue: 5_000_000 }, weddingExpenses: [
    { category: 'venue', amount: 300_000 },
    { category: 'venue', amount: 955_500 },
    { category: 'venue', amount: 100_000, kind: 'refund' },
    { category: 'weddingExtra', amount: 8_500 },
    { category: 'studio', amount: 36_000 },
  ] };
  const ledger = summarizeWeddingExpenses(withLedger);
  assert.equal(ledger.planned, 1_000_000);
  assert.equal(ledger.paid, 1_200_000);
  assert.equal(ledger.balance, -200_000);
  assert.equal(ledger.budgetCount, 2);
  const balances = Object.fromEntries(ledger.categories.map(({ id, balance }) => [id, balance]));
  assert.equal(balances.venue, -155_500);
  assert.equal(balances.studio, -36_000);
  assert.equal(balances.weddingExtra, null);
  assert.deepEqual(calculateHomeBudget(10_000_000, withLedger), calculateHomeBudget(10_000_000, plan));
});

test('ledger totals keep the original miscellaneous amount and group new spending by category', () => {
  const plan = { weddingExtra: '500', weddingGiftAllocations: {
    familyMeeting: 400_000, invitationMeetup: 600_000, invitations: 200_000,
  }, weddingExpenses: [
    { category: 'weddingExtra', amount: 240_000 },
    { category: 'familyMeeting', amount: 350_000 },
    { category: 'invitations', amount: 120_000 },
    { category: 'invitationMeetup', amount: 620_000 },
    { category: 'parents', amount: 105_000 },
    { category: 'parents', amount: 105_000, kind: 'refund' },
  ] };
  const ledger = summarizeWeddingExpenses(plan, { weddingExtra: '45' });
  assert.equal(ledger.planned, 1_650_000);
  assert.equal(ledger.paid, 1_330_000);
  assert.equal(ledger.balance, 320_000);
  const categories = Object.fromEntries(ledger.categories.map((item) => [item.id, item]));
  assert.equal(categories.weddingExtra.paid, 240_000);
  assert.equal(categories.invitationMeetup.balance, -20_000);
  assert.equal(categories.parents.paid, 0);
  assert.equal(categories.parents.hasRecords, true);
  assert.equal(calculateHomeBudget(10_000_000, plan).groupTotals[1], 5_000_000);
});

test('honeymoon is excluded from the ledger without removing the existing budget or records', () => {
  const expense = { id: 'flight', category: 'honeymoon', amount: 150_000 };
  const plan = { honeymoon: '50', weddingGiftAllocations: { honeymoon: 200_000 }, weddingExpenses: [expense] };
  const ledger = summarizeWeddingExpenses(plan);
  assert.equal(ledger.planned, 0);
  assert.equal(ledger.paid, 0);
  assert.equal(ledger.balance, null);
  assert.ok(ledger.categories.every(({ id }) => id !== 'honeymoon'));
  assert.deepEqual(weddingLedgerExpenses(plan), []);
  assert.deepEqual(weddingExpenses(plan), [expense]);
  assert.equal(calculateHomeBudget(10_000_000, plan).groupTotals[1], 500_000);
});

test('unconfigured wedding budget is distinct from a zero budget', () => {
  const ledger = summarizeWeddingExpenses({ venue: '120', studio: '80', weddingLedgerBudget: { venue: 300_000 }, weddingExpenses: [{ category: 'venue', amount: 800_000 }] }, {});
  assert.equal(ledger.paid, 800_000);
  assert.equal(ledger.balance, null);
  assert.equal(summarizeWeddingExpenses({ venue: '0' }).balance, 0);
});

test('allocated gifts draw down the gift pool while keeping the 25 million cash plan fixed', () => {
  const plan = { venue: '1500', studio: '800', weddingExtra: '200', honeymoon: '500', extraGifts: '100' };
  const allocations = { studio: 3_000_000 };
  const gifts = summarizeGuestGifts([{ received: '1000', expected: '500' }]);
  const summary = summarizeWeddingExpenses({ ...plan, weddingGiftAllocations: allocations });
  assert.equal(summary.cashPlan, 25_000_000);
  assert.equal(summary.planned, 28_000_000);
  const studio = summary.categories.find(({ id }) => id === 'studio');
  assert.deepEqual([studio.cash, studio.gift, studio.planned], [8_000_000, 3_000_000, 11_000_000]);
  assert.deepEqual(summarizeWeddingGiftAllocations(allocations, gifts), { pool: 10_000_000, allocated: 3_000_000, unallocated: 7_000_000, expectedUsed: 0 });
  assert.deepEqual(calculateHomeBudget(10_000_000, { ...plan, weddingGiftAllocations: allocations }), calculateHomeBudget(10_000_000, plan));
});

test('allocations using expected gifts track the forecast portion and any excess', () => {
  const gifts = { received: 100_000, expected: 250_000 };
  assert.deepEqual(summarizeWeddingGiftAllocations({ venue: 200_000, honeymoon: 900_000 }, gifts), {
    pool: 350_000, allocated: 200_000, unallocated: 150_000, expectedUsed: 100_000,
  });
  assert.equal(summarizeWeddingGiftAllocations({ venue: 400_000 }, gifts).unallocated, -50_000);
});

test('imports unique drafted expenses without replacing saved records or budget amounts', () => {
  const shared = { venue: '100', weddingExpenses: [{ id: 'deposit', amount: 13_600 }] };
  const balance = { id: 'balance', amount: 489_000 };
  const draft = { venue: '200', honeymoon: '50', weddingExpenses: [{ id: 'deposit', amount: 3 }, balance, balance, {}] };
  const preview = previewPlanningImport('home_budget', shared, draft, {});
  assert.equal(preview.additions, 2);
  assert.deepEqual(preview.data, { ...shared, honeymoon: '50', weddingExpenses: [...shared.weddingExpenses, balance] });
  assert.equal(previewPlanningImport('home_budget', preview.data, draft, {}).additions, 0);
});

test('imports ledger budget settings without overwriting existing settings', () => {
  const weddingLedgerBudget = { venue: 3_500_000, giftAllocation: 200_000 };
  const plan = { weddingLedgerBudget };
  assert.deepEqual(previewPlanningImport('home_budget', {}, plan, {}).data, plan);
  const preview = previewPlanningImport('home_budget', plan, { weddingLedgerBudget: { venue: 5 } }, {});
  assert.equal(preview.additions, 0);
  assert.deepEqual(preview.data, plan);
});
