"use client";

import { useState, type ReactNode } from "react";
import { monthLabel } from "./months";
import { ownerName } from "./owners";
import { useViewer, viewSheet } from "./view";
import { refresh, updateSheet, useSheet, useSyncStatus, type Sheet } from "./store";

/** Attend les données, et demande le mois de départ s'il n'est pas choisi. */
export function SheetGate({ children }: { children: (sheet: Sheet) => ReactNode }) {
  const sheet = useSheet();
  const status = useSyncStatus();
  const viewer = useViewer();

  if (!sheet && status === "load-error")
    return (
      <div className="card flex flex-wrap items-center gap-3">
        <p className="text-negative">
          Impossible de lire vos données. Vérifiez que l’application tourne et que
          le fichier data/sheet.json est lisible.
        </p>
        <button className="ghost" type="button" onClick={() => void refresh()}>
          Réessayer
        </button>
      </div>
    );

  // La fenêtre de connexion couvre la page.
  if (status === "locked") return null;
  if (!sheet) return <p className="text-muted">Chargement…</p>;
  if (sheet.monthCount === 0) return <StartMonthForm />;
  return (
    <>
      {viewer !== null && (
        <p className="card py-3 text-muted">
          Bilan de <strong className="text-foreground">{ownerName(sheet, viewer)}</strong> :
          ses comptes et sa part des comptes partagés. Lecture seule, revenez sur
          « Foyer » pour modifier.
        </p>
      )}
      {children(viewSheet(sheet, viewer))}
    </>
  );
}

function StartMonthForm() {
  const [today] = useState(() => new Date());
  const [month, setMonth] = useState(today.getMonth());
  const [year, setYear] = useState(String(today.getFullYear()));

  return (
    <form
      className="card flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        updateSheet((sheet) => ({
          ...sheet,
          firstMonth: Number(year) * 12 + month,
          monthCount: 1,
        }));
      }}
    >
      <label className="flex flex-col gap-1">
        Mois de départ
        <select
          className="control"
          value={month}
          onChange={(event) => setMonth(Number(event.target.value))}
        >
          {Array.from({ length: 12 }, (_, index) => (
            <option key={index} value={index}>
              {monthLabel(2000 * 12 + index).split(" ")[0]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        Année
        <input
          className="control w-24"
          type="number"
          min={1900}
          max={2200}
          required
          value={year}
          onChange={(event) => setYear(event.target.value)}
        />
      </label>
      <button className="btn" type="submit">
        Commencer
      </button>
    </form>
  );
}
