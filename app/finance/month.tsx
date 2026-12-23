"use client";

import { useSyncExternalStore } from "react";
import { monthLabel } from "./months";
import { useSheet, type Sheet } from "./store";
import { latestMonth, monthsOf } from "./totals";

// Le mois regardé, partagé par la barre latérale, les tableaux et les graphiques.
let chosen: number | null = null;
const listeners = new Set<() => void>();

export function setMonth(month: number) {
  chosen = month;
  listeners.forEach((listener) => listener());
}

/** Le mois choisi ; à défaut, le dernier qui contient des montants. */
export function useMonth() {
  const sheet = useSheet();
  const month = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => chosen,
    () => null,
  );
  if (!sheet) return 0;
  return month !== null && monthsOf(sheet).includes(month)
    ? month
    : latestMonth(sheet, sheet.columns);
}

export function MonthSelect({ sheet, className = "" }: { sheet: Sheet; className?: string }) {
  const month = useMonth();

  return (
    <select
      className={`control ${className}`}
      aria-label="Mois affiché"
      value={month}
      onChange={(event) => setMonth(Number(event.target.value))}
    >
      {monthsOf(sheet).map((m) => (
        <option key={m} value={m}>
          {monthLabel(m)}
        </option>
      ))}
    </select>
  );
}
