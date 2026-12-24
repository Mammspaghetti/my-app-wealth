import { parseAmount } from "./amounts";
import type { Owner } from "./owners";
import { cellKey, type BudgetLine, type Extra, type Sheet } from "./store";

export type Kind = BudgetLine["kind"];

/**
 * Montant saisi pour une ligne constante, reporté de mois en mois : on remonte
 * jusqu'à la dernière saisie. `null` si rien n'a encore été saisi.
 */
export function carried(sheet: Sheet, line: BudgetLine, month: number) {
  for (let m = month; m >= sheet.firstMonth; m--) {
    const text = sheet.values[cellKey(m, line.id)] ?? "";
    if (text.trim() !== "" && parseAmount(text) !== null) return text;
  }
  return null;
}

/** La part qui revient à `owner` (tout, pour le foyer), en centimes. */
function portion(cents: number, share = 100, owner: Owner | null) {
  if (owner === null) return cents;
  const first = Math.round((cents * share) / 100);
  return owner === 0 ? first : cents - first;
}

/** Une dépense se retranche, qu'on l'ait saisie avec ou sans signe moins. */
function toCents(text: string, kind: Kind) {
  const cents = Math.round((parseAmount(text) ?? 0) * 100);
  return kind === "expense" ? Math.abs(cents) : cents;
}

/** Ce que la ligne pèse sur un mois : un montant annuel est divisé par 12. */
export function lineCents(
  sheet: Sheet,
  line: BudgetLine,
  month: number,
  owner: Owner | null,
) {
  const cents = toCents(carried(sheet, line, month) ?? "", line.kind);
  const monthly = line.yearly ? Math.round(cents / 12) : cents;
  return portion(monthly, line.share, owner);
}

export const extraCents = (extra: Extra, owner: Owner | null) =>
  portion(toCents(extra.amount, extra.kind), extra.share, owner);

/** Revenus, dépenses et reste d'un mois, ponctuels compris. */
export function balanceOf(sheet: Sheet, month: number, owner: Owner | null) {
  const sum = (kind: Kind) =>
    sheet.budget
      .filter((line) => line.kind === kind)
      .reduce((total, line) => total + lineCents(sheet, line, month, owner), 0) +
    sheet.extras
      .filter((extra) => extra.month === month && extra.kind === kind)
      .reduce((total, extra) => total + extraCents(extra, owner), 0);

  const income = sum("income");
  const expense = sum("expense");
  return { income, expense, rest: income - expense };
}

export function restVariation(
  sheet: Sheet,
  month: number,
  owner: Owner | null,
  back: number,
) {
  if (month - back < sheet.firstMonth) return null;
  const now = balanceOf(sheet, month, owner);
  const before = balanceOf(sheet, month - back, owner);
  // Un mois sans aucun montant n'est pas comparé.
  if ([now, before].some((b) => b.income === 0 && b.expense === 0)) return null;
  const cents = now.rest - before.rest;
  return {
    cents,
    ratio: before.rest === 0 ? null : cents / Math.abs(before.rest),
  };
}

/** Une personne voit-elle cette ligne ? */
export const concerns = (share = 100, owner: Owner | null) =>
  owner === null || (owner === 0 ? share > 0 : share < 100);
