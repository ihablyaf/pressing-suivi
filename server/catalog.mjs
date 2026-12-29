export const catalog = [
  { id: 'chemise', label: 'Chemise', group: 'Quotidien', cents: 450, icon: 'tshirt-crew-outline' },
  { id: 'pantalon', label: 'Pantalon', group: 'Quotidien', cents: 700, icon: 'hanger' },
  { id: 'pull', label: 'Pull', group: 'Quotidien', cents: 950, icon: 'tshirt-crew-outline' },
  { id: 'robe', label: 'Robe', group: 'Tenues habillées', cents: 1400, icon: 'hanger' },
  { id: 'costume', label: 'Costume deux pièces', group: 'Tenues habillées', cents: 1950, icon: 'hanger' },
  { id: 'manteau', label: 'Manteau', group: 'Vestes et manteaux', cents: 1500, icon: 'hanger' },
  { id: 'doudoune', label: 'Doudoune', group: 'Vestes et manteaux', cents: 2400, icon: 'hanger' },
];

export function priceLines(selection, available = catalog) {
  if (!Array.isArray(selection) || selection.length < 1 || selection.length > available.length) return null;
  const ids = new Set();
  const lines = [];
  for (const entry of selection) {
    const item = available.find(row => row.id === entry?.id);
    if (!item || ids.has(item.id) || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 20) return null;
    ids.add(item.id);
    lines.push({ id: item.id, label: item.label, unitCents: item.cents, quantity: entry.quantity });
  }
  return {
    lines,
    cents: lines.reduce((sum, row) => sum + row.unitCents * row.quantity, 0),
    items: lines.map(row => row.quantity + ' × ' + row.label).join(' · '),
  };
}

export function sameSelection(selection, lines) {
  return Array.isArray(selection) && selection.length === lines.length &&
    lines.every(line => selection.some(entry => entry?.id === line.id && entry.quantity === line.quantity));
}
