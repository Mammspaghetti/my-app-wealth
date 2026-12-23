import { isFilled, totalOf } from "./totals";
import type { Column, Sheet } from "./store";

/** Les deux personnes entre qui l'argent se répartit. */
export const OWNERS = [0, 1] as const;
export type Owner = (typeof OWNERS)[number];

export const ownerName = (sheet: Sheet, owner: Owner) =>
  sheet.owners[owner]?.trim() || `Compte ${owner + 1}`;

/**
 * Part du premier, de 0 à 100. Sans réglage, le compte est à lui seul. Une ligne
 * de sous-groupe suit le réglage du sous-groupe.
 */
export const shareOf = (sheet: Sheet, column: Column) => {
  const sub = sheet.subgroups.find((s) => s.id === column.sub);
  return (sub ? sub.share : column.share) ?? 100;
};

/** Montant revenant à `owner`, en centimes. Les deux parts font le total exact. */
export const ownedBy = (
  sheet: Sheet,
  month: number,
  columns: Column[],
  owner: Owner,
) =>
  columns.reduce((sum, column) => {
    const cents = totalOf(sheet, month, [column]);
    const first = Math.round((cents * shareOf(sheet, column)) / 100);
    return sum + (owner === 0 ? first : cents - first);
  }, 0);

export function ownerVariation(
  sheet: Sheet,
  month: number,
  columns: Column[],
  owner: Owner,
  back = 1,
) {
  // Seuls ses comptes disent si un mois est saisi pour cette personne.
  const own = columns.filter((column) =>
    owner === 0 ? shareOf(sheet, column) > 0 : shareOf(sheet, column) < 100,
  );
  if (month - back < sheet.firstMonth) return null;
  if (![month - back, month].every((m) => isFilled(sheet, m, own))) return null;
  const before = ownedBy(sheet, month - back, own, owner);
  const cents = ownedBy(sheet, month, own, owner) - before;
  return { cents, ratio: before === 0 ? null : cents / Math.abs(before) };
}
