import { isCompanyGift } from './planning-model.js';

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

  const itemLists = ['weddingExpenses', 'propertyChecklists', 'homePurchasePayments'];
  const additions = Object.entries(previous).filter(([key, value]) => !itemLists.includes(key) && key !== 'weddingCashSpentByMonth' && value != null && value !== '' &&
    !Object.hasOwn(budgetChoices, key) && (shared[key] == null || shared[key] === ''));
  const data = { ...shared, ...Object.fromEntries(additions) };
  let newItemCount = 0;
  for (const key of itemLists) {
    const saved = Array.isArray(shared[key]) ? shared[key] : [];
    const previousItems = Array.isArray(previous[key]) ? previous[key] : [];
    const seen = new Set(saved.map(({ id }) => id));
    const newItems = previousItems.filter(({ id }) => {
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    if (newItems.length) data[key] = [...saved, ...newItems];
    newItemCount += newItems.length;
  }
  const savedMonths = shared.weddingCashSpentByMonth ?? {};
  const newMonths = Object.entries(previous.weddingCashSpentByMonth ?? {}).filter(([month]) => !Object.hasOwn(savedMonths, month));
  if (newMonths.length) data.weddingCashSpentByMonth = { ...savedMonths, ...Object.fromEntries(newMonths) };
  return { additions: additions.length + newItemCount + newMonths.length, data };
}
