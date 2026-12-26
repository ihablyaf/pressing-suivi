export const statuses = [
  { label: 'Déposée', icon: 'inbox', ink: '#495479', fill: '#EFF1F9' },
  { label: 'En traitement', icon: 'timelapse', ink: '#87510D', fill: '#FFF2DC' },
  { label: 'Prête', icon: 'check-circle-outline', ink: '#16694F', fill: '#DEF6E8' },
  { label: 'Retirée', icon: 'check-all', ink: '#525966', fill: '#EDF0F4' },
];

export const money = cents => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
export const shortDate = value => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(value.length === 10 ? value + 'T12:00:00' : value));
export const fullDate = value => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(value + 'T12:00:00'));
export const stamp = value => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const localDate = (date = new Date()) => [
  date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0'),
].join('-');

export function priceInCents(value) {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Math.round(Number(normalized) * 100);
}
