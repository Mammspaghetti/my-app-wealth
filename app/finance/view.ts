import { useSyncExternalStore } from "react";
import { parseAmount } from "./amounts";
import { shareOf, type Owner } from "./owners";
import { cellKey, type Sheet } from "./store";
import { monthsOf } from "./totals";

/** `null` : le foyer, tout le monde confondu. */
export type Viewer = Owner | null;

// Volontairement non enregistré : l'application s'ouvre toujours sur le foyer.
let viewer: Viewer = null;
const listeners = new Set<() => void>();

export function setViewer(next: Viewer) {
  viewer = next;
  listeners.forEach((listener) => listener());
}

export const useViewer = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => viewer,
    () => null,
  );

/** Part de `owner` sur 100. */
export const percentFor = (share: number, owner: Owner) =>
  owner === 0 ? share : 100 - share;

/**
 * Le tableau vu par une personne : ses comptes et les comptes partagés, chaque
 * montant réduit à sa part. Sert à l'affichage seulement, jamais enregistré.
 */
export function viewSheet(sheet: Sheet, owner: Viewer): Sheet {
  if (owner === null) return sheet;

  const columns = sheet.columns.filter(
    (column) => percentFor(shareOf(sheet, column), owner) > 0,
  );
  const values: Sheet["values"] = {};
  for (const month of monthsOf(sheet))
    for (const column of columns) {
      const key = cellKey(month, column.id);
      const amount = parseAmount(sheet.values[key] ?? "");
      if (!sheet.values[key]?.trim() || amount === null) continue;
      // Même arrondi que `ownedBy` : les deux parts refont le montant exact.
      const cents = Math.round(amount * 100);
      const first = Math.round((cents * shareOf(sheet, column)) / 100);
      values[key] = ((owner === 0 ? first : cents - first) / 100).toFixed(2);
    }

  return {
    ...sheet,
    viewer: owner,
    columns,
    values,
    subgroups: sheet.subgroups.filter(
      (sub) => percentFor(sub.share ?? 100, owner) > 0,
    ),
  };
}
