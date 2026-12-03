import { isCompanyGift, weddingExpenses } from './planning-model.js';

export function previewPlanningImport(kind, shared, previous, budgetChoices) {
  if (kind === 'wedding_guests') {
    const guests = Array.isArray(shared.guests) ? shared.guests : [];
    const previousGuests = Array.isArray(previous.guests) ? previous.guests : [];
    const known = new Map(guests.map((guest) => [guest.id, guest]));
    const changedGuests = new Map();
    const additions = previousGuests.filter(({ id }) => {
      if (!id || known.has(id)) return false;
      known.set(id, null);
      return true;
    });
    for (const guest of previousGuests) {
      const saved = known.get(guest.id);
      if (saved && (isCompanyGift(guest) !== isCompanyGift(saved) ||
        ['name', 'relation', 'status', 'expected', 'received', 'memo', 'owner'].some((key) => (guest[key] ?? '') !== (saved[key] ?? '')))) {
        changedGuests.set(guest.id, guest);
      }
    }
    const sharedParents = shared.parentGuestEstimates ?? {};
    const newParents = Object.entries(previous.parentGuestEstimates ?? {}).filter(([owner]) => !Object.hasOwn(sharedParents, owner));
    const data = { ...shared, guests: [...guests, ...additions] };
    if (newParents.length) data.parentGuestEstimates = { ...sharedParents, ...Object.fromEntries(newParents) };
    return { additions: additions.length + newParents.length, changedGuests, data };
  }

  const additions = Object.entries(previous).filter(([key, value]) => key !== 'weddingExpenses' && key !== 'weddingCashSpentByMonth' && value != null && value !== '' &&
    !Object.hasOwn(budgetChoices, key) && (shared[key] == null || shared[key] === ''));
  const expenses = weddingExpenses(shared);
  const seen = new Set(expenses.map(({ id }) => id));
  const newExpenses = weddingExpenses(previous).filter(({ id }) => {
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const data = { ...shared, ...Object.fromEntries(additions) };
  if (newExpenses.length) data.weddingExpenses = [...expenses, ...newExpenses];
  const savedMonths = shared.weddingCashSpentByMonth ?? {};
  const newMonths = Object.entries(previous.weddingCashSpentByMonth ?? {}).filter(([month]) => !Object.hasOwn(savedMonths, month));
  if (newMonths.length) data.weddingCashSpentByMonth = { ...savedMonths, ...Object.fromEntries(newMonths) };
  return { additions: additions.length + newExpenses.length + newMonths.length, data };
}
