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
      if (saved && ['name', 'relation', 'status', 'expected', 'received', 'memo', 'owner'].some((key) => (guest[key] ?? '') !== (saved[key] ?? ''))) {
        changedGuests.set(guest.id, guest);
      }
    }
    return { additions: additions.length, changedGuests, data: { ...shared, guests: [...guests, ...additions] } };
  }

  const additions = Object.entries(previous).filter(([key, value]) => value != null && value !== '' &&
    !Object.hasOwn(budgetChoices, key) && (shared[key] == null || shared[key] === ''));
  return { additions: additions.length, data: { ...shared, ...Object.fromEntries(additions) } };
}
