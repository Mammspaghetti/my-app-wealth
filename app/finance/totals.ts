import { sumCents } from "./amounts";
import { currentMonth } from "./months";
import { cellKey, type Column, type Sheet } from "./store";

export const monthsOf = (sheet: Sheet) =>
  Array.from(
    { length: sheet.monthCount },
    (_, index) => sheet.firstMonth + index,
  );

export const textsOf = (sheet: Sheet, month: number, columns: Column[]) =>
  columns.map((column) => sheet.values[cellKey(month, column.id)] ?? "");

export const totalOf = (sheet: Sheet, month: number, columns: Column[]) =>
  sumCents(textsOf(sheet, month, columns));

export const isFilled = (sheet: Sheet, month: number, columns: Column[]) =>
  textsOf(sheet, month, columns).some((text) => text.trim() !== "");

/**
 * Le dernier mois saisi jusqu'au mois en cours ; à défaut le dernier saisi, puis
 * le premier du tableau.
 */
export function latestMonth(sheet: Sheet, columns: Column[]) {
  const filled = monthsOf(sheet).filter((m) => isFilled(sheet, m, columns));
  const now = currentMonth();
  const thisMonth = monthsOf(sheet).includes(now) ? now : sheet.firstMonth;
  return filled.findLast((month) => month <= now) ?? filled.at(-1) ?? thisMonth;
}

/** Écart avec `back` mois plus tôt, ou `null` si l'un des deux n'est pas saisi. */
export function variationOf(
  sheet: Sheet,
  month: number,
  columns: Column[],
  back = 1,
) {
  if (month - back < sheet.firstMonth) return null;
  if (![month - back, month].every((m) => isFilled(sheet, m, columns)))
    return null;
  const before = totalOf(sheet, month - back, columns);
  const cents = totalOf(sheet, month, columns) - before;
  return { cents, ratio: before === 0 ? null : cents / Math.abs(before) };
}
