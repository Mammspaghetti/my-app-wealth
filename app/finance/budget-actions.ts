import type { Kind } from "./budget";
import { cellKey, updateSheet, type BudgetLine, type Extra, type Sheet } from "./store";

/** Ligne tout juste créée : son nom doit recevoir le curseur. */
export let lastBudgetId = "";

function newId() {
  lastBudgetId = crypto.randomUUID();
  return lastBudgetId;
}

export function addLine(kind: Kind) {
  const id = newId();
  updateSheet((sheet) => ({
    ...sheet,
    budget: [...sheet.budget, { id, kind, name: "" }],
  }));
}

export function updateLine(id: string, change: Partial<BudgetLine>) {
  updateSheet((sheet) => ({
    ...sheet,
    budget: sheet.budget.map((line) =>
      line.id === id ? { ...line, ...change } : line,
    ),
  }));
}

export function removeLine(sheet: Sheet, line: BudgetLine) {
  const belongs = (key: string) => key.endsWith(`:${line.id}`);
  const hasValues = Object.entries(sheet.values).some(
    ([key, value]) => belongs(key) && value !== "",
  );
  const name = line.name || "sans nom";
  if (hasValues && !confirm(`Supprimer « ${name} » sur tous les mois ?`)) return;

  updateSheet((current) => ({
    ...current,
    budget: current.budget.filter(({ id }) => id !== line.id),
    values: Object.fromEntries(
      Object.entries(current.values).filter(([key]) => !belongs(key)),
    ),
  }));
}

export function addExtra(month: number, kind: Kind) {
  const id = newId();
  updateSheet((sheet) => ({
    ...sheet,
    extras: [...sheet.extras, { id, month, kind, name: "", amount: "" }],
  }));
}

export function updateExtra(id: string, change: Partial<Extra>) {
  updateSheet((sheet) => ({
    ...sheet,
    extras: sheet.extras.map((extra) =>
      extra.id === id ? { ...extra, ...change } : extra,
    ),
  }));
}

export function removeExtra(id: string) {
  updateSheet((sheet) => ({
    ...sheet,
    extras: sheet.extras.filter((extra) => extra.id !== id),
  }));
}

/**
 * Avant de retirer le premier mois : un montant constant qui y avait été saisi
 * passe au mois suivant, sinon le salaire disparaîtrait de tous les mois.
 */
export function keepConstants(sheet: Sheet, month: number) {
  const values = { ...sheet.values };
  for (const { id } of sheet.budget) {
    const value = values[cellKey(month, id)];
    const next = cellKey(month + 1, id);
    if (value !== undefined && (values[next] ?? "") === "") values[next] = value;
  }
  return values;
}
