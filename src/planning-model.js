const weddingCoreItems = [['venue', '예식장 · 식대'], ['studio', '스드메 · 본식 촬영']];
const weddingBudgetItems = [
  ...weddingCoreItems,
  ['weddingExtra', '예물 · 혼주 · 기타 결혼비'], ['honeymoon', '신혼여행'],
];

export const weddingLedgerGroups = [
  { label: '예식 · 촬영', items: [
    ...weddingCoreItems,
    ['ceremony', '사회 · 축가 · 본식 진행'], ['favors', '답례품'],
  ] },
  { label: '준비 · 모임', items: [
    ['familyMeeting', '상견례'], ['invitations', '청첩장 제작 · 발송'], ['invitationMeetup', '청첩장 모임'],
  ] },
  { label: '예물 · 의상 · 기타', items: [
    ['rings', '예물 · 웨딩밴드'], ['attire', '신랑·신부 예복'], ['parents', '혼주 한복 · 미용'], ['weddingExtra', '기타 결혼비'],
  ] },
];

export const weddingLedgerItems = weddingLedgerGroups.flatMap(({ items }) => items);
const weddingLedgerCategories = new Set(weddingLedgerItems.map(([id]) => id));
const weddingCashCategories = new Set(weddingBudgetItems.filter(([id]) => id !== 'honeymoon').map(([id]) => id));

export const budgetGroups = [
  { id: 'purchase', label: '아파트 매수 부대비용', items: [
    ['tax', '취득세 · 부가세목', '감면이 적용된다면 적용 후 금액', 'https://etax.seoul.go.kr/jsp/CtView.jsp?ctPage=%2Finfo%2FTaxinLife01.html'],
    ['broker', '중개보수 (복비)', '협의한 금액과 부가세 포함 여부 확인', 'https://land.seoul.go.kr/land/broker/brokerageCommission.do'],
    ['legal', '법무사 보수', '채권·인지 등 다른 행에 적은 비용 제외'],
    ['bond', '국민주택채권', '즉시 매도 시 실제 부담금', 'https://nhuf.molit.go.kr/FP/FP07/FP0705/FP070509.jsp'],
    ['registration', '인지대 · 등기 · 대출 부대비용'],
    ['purchaseExtra', '기타 매수비'],
  ] },
  { id: 'wedding', label: '결혼 · 신혼여행', items: weddingBudgetItems },
  { id: 'move', label: '입주 · 신혼 살림', items: [
    ['appliances', '가전'], ['furniture', '가구 · 생활용품'],
    ['repair', '수리 · 인테리어'], ['moving', '이사 · 입주청소'],
  ] },
];

export function parseManwon(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(Math.min(number, 1e9) * 10000) : 0;
}

export function weddingExpenses(plan) {
  return Array.isArray(plan.weddingExpenses) ? plan.weddingExpenses : [];
}

export const homePurchaseStages = { agreement: '매매약정금', deposit: '계약금', interim: '중도금', closing: '잔금' };

export function homePurchasePayments(plan) {
  return (Array.isArray(plan.homePurchasePayments) ? plan.homePurchasePayments : [])
    .filter((payment) => payment && payment.id && /^\d{4}-\d{2}-\d{2}$/.test(payment.date) && Object.hasOwn(homePurchaseStages, payment.stage) &&
      ['cash', 'loan'].includes(payment.source) && Number.isSafeInteger(payment.amount) && payment.amount > 0);
}

export function summarizeHomePurchasePayments(plan, assetMonth) {
  let cashPaid = 0;
  let loanPaid = 0;
  let cashReflected = 0;
  for (const payment of homePurchasePayments(plan)) {
    if (payment.source === 'loan') loanPaid += payment.amount;
    else {
      cashPaid += payment.amount;
      if (assetMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(payment.reflectedMonth) &&
          payment.reflectedMonth >= payment.date?.slice(0, 7) && payment.reflectedMonth <= assetMonth) {
        cashReflected += payment.amount;
      }
    }
  }
  return { cashPaid, loanPaid, cashReflected, paidTotal: cashPaid + loanPaid, cashNotReflected: cashPaid - cashReflected };
}

export function weddingLedgerExpenses(plan) {
  return weddingExpenses(plan).filter(({ category }) => weddingLedgerCategories.has(category));
}

export function weddingExpenseAmount(entry) {
  return entry.kind === 'refund' ? -entry.amount : entry.amount;
}

function ledgerWon(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function summarizeWeddingGiftAllocations(allocations, { received, expected }) {
  const allocated = weddingLedgerItems.reduce((sum, [id]) => sum + (ledgerWon(allocations?.[id]) ?? 0), 0);
  const pool = received + expected;
  return { pool, allocated, unallocated: pool - allocated, expectedUsed: Math.min(expected, Math.max(0, allocated - received)) };
}

export function summarizeWeddingExpenses(plan, homePlan = plan) {
  const paidByCategory = new Map();
  for (const entry of weddingLedgerExpenses(plan)) {
    paidByCategory.set(entry.category, (paidByCategory.get(entry.category) ?? 0) + weddingExpenseAmount(entry));
  }
  const categories = weddingLedgerItems.map(([id, label]) => {
    const source = weddingCashCategories.has(id) ? homePlan[id] : null;
    const cash = /\d/.test(String(source ?? '')) ? parseManwon(source) : null;
    const gift = ledgerWon(plan.weddingGiftAllocations?.[id]);
    const planned = (cash ?? 0) + (gift ?? 0);
    const paid = paidByCategory.get(id) ?? 0;
    return { id, label, cash, gift, planned, paid, hasRecords: paidByCategory.has(id), balance: cash !== null || gift !== null ? planned - paid : null };
  });
  const cashPlan = categories.reduce((sum, item) => sum + (item.cash ?? 0), 0);
  const planned = categories.reduce((sum, item) => sum + item.planned, 0);
  const paid = categories.reduce((sum, item) => sum + item.paid, 0);
  const budgetCount = categories.filter(({ balance }) => balance !== null).length;
  return { categories, cashPlan, planned, paid, budgetCount, balance: budgetCount ? planned - paid : null };
}

const koreanOrder = new Intl.Collator('ko-KR', { numeric: true, sensitivity: 'base' });

export function sortWeddingGuests(guests, order) {
  if (order === 'registered') return guests;
  const compareNames = (a, b) => koreanOrder.compare(a.name, b.name);
  return [...guests].sort((a, b) => {
    if (order === 'relation') {
      const left = a.relation?.trim() || '';
      const right = b.relation?.trim() || '';
      return Number(!left) - Number(!right) || koreanOrder.compare(left, right) || compareNames(a, b);
    }
    if (order === 'expected' || order === 'received') {
      return parseManwon(b[order]) - parseManwon(a[order]) || compareNames(a, b);
    }
    return compareNames(a, b);
  });
}

export function summarizeParentGuests(estimate) {
  const count = (value) => {
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 && number <= 9999 ? number : 0;
  };
  const people = count(estimate?.people);
  const attending = count(estimate?.attending);
  const averageGift = parseManwon(estimate?.averageGift);
  const expected = attending * averageGift;
  return { people, attending, averageGift, expected: Number.isSafeInteger(expected) ? expected : 0 };
}

export function summarizeGuestGifts(guests, parentGuestEstimates = {}) {
  const expectedFromParents = Object.values(parentGuestEstimates ?? {}).reduce((sum, entry) => sum + summarizeParentGuests(entry).expected, 0);
  return (Array.isArray(guests) ? guests : []).reduce((totals, guest) => {
    const received = String(guest.received ?? '').trim();
    if (/\d/.test(received)) totals.received += parseManwon(received);
    else totals.expected += parseManwon(guest.expected);
    return totals;
  }, { received: 0, expected: expectedFromParents });
}

export function isCompanyGift(guest) {
  return guest.companyPaid === true;
}

export function summarizeGuestHeadcount(guests, parentEstimate) {
  const parent = summarizeParentGuests(parentEstimate);
  return guests.reduce((total, guest) => {
    if (isCompanyGift(guest)) total.companies += 1;
    else {
      total.people += 1;
      if (guest.status === 'attending') total.attending += 1;
    }
    return total;
  }, { people: parent.people, companies: 0, attending: parent.attending });
}

export function calculateHomeBudget(assetTotal, plan, guestGifts = { received: 0 }, assetMonth) {
  const excluded = parseManwon(plan.excluded);
  const reserve = parseManwon(plan.reserve);
  const loan = parseManwon(plan.loan);
  const target = parseManwon(plan.target);
  const retirementInwoong = parseManwon(plan.retirementInwoong);
  const retirementWoonjung = parseManwon(plan.retirementWoonjung);
  const extraHomeFunds = parseManwon(plan.extraHomeFunds);
  const addedHomeFunds = retirementInwoong + retirementWoonjung + extraHomeFunds;
  const groupTotals = budgetGroups.map(({ items }) => items.reduce((sum, [key]) => sum + parseManwon(plan[key]), 0));
  const [purchaseFees, weddingOwnCost, move] = groupTotals;
  const weddingCashSpent = assetMonth ? parseManwon(plan.weddingCashSpentByMonth?.[assetMonth]) : 0;
  const weddingRemaining = Math.max(0, weddingOwnCost - weddingCashSpent);
  const giftsInAssets = Math.min(guestGifts.received, parseManwon(plan.giftsInAssets));
  const payments = summarizeHomePurchasePayments(plan, assetMonth);
  // Exclude gifts already counted in assets without offsetting the planned wedding costs.
  const cash = Math.max(0, assetTotal - excluded - giftsInAssets) + addedHomeFunds - payments.cashNotReflected;
  const loanRemaining = Math.max(0, loan - payments.loanPaid);
  const remainingPrice = Math.max(0, target - payments.paidTotal);
  const outlays = purchaseFees + weddingRemaining + move + reserve;
  const ownBudget = Math.max(0, cash - outlays);
  const outlayGap = Math.max(0, outlays - cash);
  const maxPrice = outlayGap ? 0 : payments.paidTotal + ownBudget + loanRemaining;
  // Only undrawn purchase loans can cover the unpaid portion of the price.
  const targetBalance = cash + Math.min(loanRemaining, remainingPrice) - outlays - remainingPrice;
  return { groupTotals, outlays, cash, ownBudget, maxPrice, outlayGap, loan, loanRemaining, target, remainingPrice, targetBalance, payments, excluded, reserve, giftsInAssets, weddingOwnCost, weddingRemaining, retirementInwoong, retirementWoonjung, extraHomeFunds, addedHomeFunds };
}
