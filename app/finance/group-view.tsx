"use client";

import { addAccount, addSubGroup } from "./actions";
import { Comparisons } from "./comparisons";
import { Amount, formatPercent, Variation } from "./figures";
import { columnsOf, groupName, groupOf, subGroupsOf, type GroupId } from "./groups";
import { useMonth } from "./month";
import { monthLabel } from "./months";
import { GroupTable } from "./monthly-table";
import { SheetGate } from "./sheet-gate";
import { monthsOf, totalOf, variationOf } from "./totals";

type Bar = { key: string; label: string; cents: number; note: React.ReactNode };

/** Barres horizontales d'une seule couleur ; les montants négatifs en rouge. */
function Bars({ title, bars, color }: { title: string; bars: Bar[]; color: string }) {
  const max = Math.max(1, ...bars.map((bar) => Math.abs(bar.cents)));

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="eyebrow">{title}</h2>
      </div>
      <ul>
        {bars.map((bar) => (
          <li key={bar.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-1.5">
            <span className="truncate">{bar.label}</span>
            <span className="num text-right">
              <Amount cents={bar.cents} />
              <span className="ml-3 text-xs">{bar.note}</span>
            </span>
            <span className="col-span-2 mt-1 h-1.5 rounded-xs bg-surface-muted">
              <span
                className={`block h-full rounded-xs ${bar.cents < 0 ? "bg-negative" : color}`}
                style={{ width: `${(Math.abs(bar.cents) / max) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GroupView({ id }: { id: GroupId }) {
  const group = groupOf(id);
  const month = useMonth();

  return (
    <SheetGate>
      {(sheet) => {
        const name = groupName(sheet, id);
        const columns = columnsOf(sheet, id);
        const cents = totalOf(sheet, month, columns);
        const total = totalOf(sheet, month, sheet.columns);
        const stats = [
          { label: `${name} · ${monthLabel(month)}`, value: <Amount cents={cents} /> },
          { label: "Évolution", value: <Comparisons month={month} variation={(back) => variationOf(sheet, month, columns, back)} /> },
          { label: "Part du patrimoine", value: total > 0 && cents >= 0 ? formatPercent(cents / total) : "—" },
          { label: "Lignes et comptes", value: columns.length },
        ];
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {stats.map((stat) => (
                <section
                  key={stat.label}
                  // Sur téléphone, seule l’évolution n’est pas déjà dans la liste.
                  className={`card ${stat.label === "Évolution" ? "" : "max-md:hidden"}`}
                >
                  <h2 className="eyebrow">{stat.label}</h2>
                  <div className="num mt-2 text-xl">{stat.value}</div>
                </section>
              ))}
            </div>

            <section className="card">
              <div className="card-head">
                <h2 className="eyebrow flex items-center gap-2">
                  <span className={`size-2.25 rounded-xs ${group.dot}`} />
                  Comptes {name}
                </h2>
                <div className={`flex flex-wrap gap-2 ${sheet.viewer === undefined ? "" : "hidden"}`}>
                  <button className="ghost" type="button" onClick={() => addSubGroup(id)}>
                    + Sous-groupe
                  </button>
                  <button className="btn" type="button" onClick={() => addAccount(id)}>
                    + Ajouter un compte
                  </button>
                </div>
              </div>
              {columns.length === 0 && (
                <p className="mb-3 text-muted">
                  Aucun compte pour l’instant ({group.hint})
                </p>
              )}
              <GroupTable sheet={sheet} group={group} />
            </section>

            {columns.length > 0 && (
              <div className="grid items-start gap-4 xl:grid-cols-2">
                <Bars
                  title={`Par compte · ${monthLabel(month)}`}
                  color={group.dot}
                  bars={columns.map((column) => {
                    const own = totalOf(sheet, month, [column]);
                    const sub = subGroupsOf(sheet, id).find((s) => s.id === column.sub);
                    const label = column.name || "Sans nom";
                    return {
                      key: column.id,
                      label: sub ? `${sub.name || "Sans nom"} · ${label}` : label,
                      cents: own,
                      note: cents > 0 && own >= 0 ? formatPercent(own / cents) : null,
                    };
                  })}
                />
                <Bars
                  title="Évolution mensuelle"
                  color={group.dot}
                  bars={monthsOf(sheet).map((m) => ({
                    key: String(m),
                    label: monthLabel(m),
                    cents: totalOf(sheet, m, columns),
                    note: <Variation value={variationOf(sheet, m, columns)} />,
                  }))}
                />
              </div>
            )}
          </>
        );
      }}
    </SheetGate>
  );
}
