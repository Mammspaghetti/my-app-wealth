const monthFormat = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Le mois du calendrier, à n'appeler que dans le navigateur. */
export function currentMonth() {
  const today = new Date();
  return today.getFullYear() * 12 + today.getMonth();
}

/** Libellé d'un mois encodé en `année * 12 + mois`, ex. « Janvier 2027 ». */
export function monthLabel(month: number) {
  const date = new Date(Date.UTC(Math.floor(month / 12), month % 12, 1));
  const label = monthFormat.format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}
