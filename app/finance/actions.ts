import { keepConstants } from "./budget-actions";
import { moveColumn, type GroupId } from "./groups";
import { monthLabel } from "./months";
import type { Owner } from "./owners";
import { updateSheet, type Column, type Sheet } from "./store";

/** Compte tout juste créé : son nom doit recevoir le curseur. */
export let lastAddedId = "";

export function addAccount(group: GroupId, sub?: string) {
  const id = crypto.randomUUID();
  lastAddedId = id;
  updateSheet((sheet) => ({
    ...sheet,
    columns: [...sheet.columns, { id, name: "", group, sub }],
    // Le nouveau compte doit être visible.
    groups: {
      ...sheet.groups,
      [group]: { ...sheet.groups[group], collapsed: false },
    },
    subgroups: sheet.subgroups.map((s) =>
      s.id === sub ? { ...s, collapsed: false } : s,
    ),
  }));
}

export function addSubGroup(group: GroupId) {
  const id = crypto.randomUUID();
  lastAddedId = id;
  updateSheet((sheet) => ({
    ...sheet,
    subgroups: [...sheet.subgroups, { id, group, name: "" }],
  }));
}

export function updateSubGroup(
  id: string,
  change: { name?: string; share?: number; collapsed?: boolean },
) {
  updateSheet((sheet) => ({
    ...sheet,
    subgroups: sheet.subgroups.map((sub) =>
      sub.id === id ? { ...sub, ...change } : sub,
    ),
  }));
}

/** Supprime le sous-groupe seulement : ses lignes et leurs montants restent. */
export function removeSubGroup(id: string) {
  updateSheet((sheet) => ({
    ...sheet,
    columns: sheet.columns.map((column) =>
      column.sub === id
        ? {
            ...column,
            sub: undefined,
            share: sheet.subgroups.find((sub) => sub.id === id)?.share,
          }
        : column,
    ),
    subgroups: sheet.subgroups.filter((sub) => sub.id !== id),
  }));
}

export function renameAccount(id: string, name: string) {
  updateSheet((sheet) => ({
    ...sheet,
    columns: sheet.columns.map((column) =>
      column.id === id ? { ...column, name } : column,
    ),
  }));
}

export function setShare(id: string, share: number) {
  updateSheet((sheet) => ({
    ...sheet,
    columns: sheet.columns.map((column) =>
      column.id === id ? { ...column, share } : column,
    ),
  }));
}

export function renameOwner(owner: Owner, name: string) {
  updateSheet((sheet) => ({
    ...sheet,
    owners: [0, 1].map((i) => (i === owner ? name : (sheet.owners[i] ?? ""))),
  }));
}

export function moveAccount(
  id: string,
  place: { group: GroupId; sub?: string },
  targetId?: string,
) {
  updateSheet((sheet) => ({
    ...sheet,
    columns: moveColumn(sheet, id, place, targetId),
  }));
}

export function updateGroup(
  id: GroupId,
  change: { name?: string; collapsed?: boolean },
) {
  updateSheet((sheet) => ({
    ...sheet,
    groups: { ...sheet.groups, [id]: { ...sheet.groups[id], ...change } },
  }));
}

export function setValue(key: string, value: string) {
  updateSheet((sheet) => ({
    ...sheet,
    values: { ...sheet.values, [key]: value },
  }));
}

export function removeAccount(sheet: Sheet, column: Column) {
  const belongs = (key: string) => key.endsWith(`:${column.id}`);
  const hasValues = Object.entries(sheet.values).some(
    ([key, value]) => belongs(key) && value !== "",
  );
  const name = column.name || "sans nom";
  if (hasValues && !confirm(`Supprimer le compte « ${name} » et ses valeurs ?`))
    return;

  updateSheet((current) => ({
    ...current,
    columns: current.columns.filter(({ id }) => id !== column.id),
    values: Object.fromEntries(
      Object.entries(current.values).filter(([key]) => !belongs(key)),
    ),
  }));
}

export function addMonthAbove() {
  updateSheet((sheet) => ({
    ...sheet,
    firstMonth: sheet.firstMonth - 1,
    monthCount: sheet.monthCount + 1,
  }));
}

export function addMonthBelow() {
  updateSheet((sheet) => ({ ...sheet, monthCount: sheet.monthCount + 1 }));
}

// Seuls le premier et le dernier mois sont supprimables, pour que la suite
// des mois reste sans trou.
export function removeMonth(sheet: Sheet, month: number) {
  const belongs = (key: string) => key.startsWith(`${month}:`);
  const hasValues = Object.entries(sheet.values).some(
    ([key, value]) => belongs(key) && value !== "",
  );
  const hasExtras = sheet.extras.some((extra) => extra.month === month);
  if (
    (hasValues || hasExtras) &&
    !confirm(`Supprimer ${monthLabel(month)} et ses valeurs ?`)
  )
    return;

  updateSheet((current) => ({
    ...current,
    firstMonth:
      month === current.firstMonth
        ? current.firstMonth + 1
        : current.firstMonth,
    monthCount: current.monthCount - 1,
    extras: current.extras.filter((extra) => extra.month !== month),
    values: Object.fromEntries(
      Object.entries(
        month === current.firstMonth
          ? keepConstants(current, month)
          : current.values,
      ).filter(([key]) => !belongs(key)),
    ),
  }));
}
