"use client";

import Link from "next/link";
import { Comparisons } from "./comparisons";
import { Amount, formatPercent } from "./figures";
import { columnsOf, GROUPS, groupName } from "./groups";
import { useMonth } from "./month";
import { monthLabel } from "./months";
import { OverviewTable } from "./monthly-table";
import { ownerName } from "./owners";
import { PieChart } from "./pie-chart";
import { SheetGate } from "./sheet-gate";
import { totalOf, variationOf } from "./totals";
import { TrendChart } from "./trend-chart";

export function Overview() {
  const month = useMonth();

  return (
    <SheetGate>
      {(sheet) => {
        const total = totalOf(sheet, month, sheet.columns);
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <section className="card max-md:hidden">
                <h2 className="eyebrow">Total · {monthLabel(month)}</h2>
                <p className="num mt-2 text-3xl">
                  <Amount cents={total} />
                </p>
                <Comparisons
                  month={month}
                  variation={(back) => variationOf(sheet, month, sheet.columns, back)}
                />
              </section>
              {GROUPS.map((group) => {
                const columns = columnsOf(sheet, group.id);
                const cents = totalOf(sheet, month, columns);
                return (
                  <Link key={group.id} href={`/${group.id}`} className="card hover:border-accent">
                    <h2 className="eyebrow flex items-center gap-2">
                      <span className={`size-2.25 rounded-xs ${group.dot}`} />
                      {groupName(sheet, group.id)}
                    </h2>
                    <p className="num mt-2 text-2xl">
                      <Amount cents={cents} />
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {total > 0 && cents >= 0
                        ? `${formatPercent(cents / total)} du total · `
                        : ""}
                      Détail →
                    </p>
                    <div className="max-md:hidden">
                      <Comparisons
                        month={month}
                        variation={(back) => variationOf(sheet, month, columns, back)}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
            <section className="card">
              <div className="card-head">
                <h2 className="eyebrow">
                  Suivi mensuel ·{" "}
                  {sheet.viewer === undefined
                    ? "Foyer"
                    : ownerName(sheet, sheet.viewer)}
                </h2>
              </div>
              <OverviewTable sheet={sheet} />
            </section>
            {sheet.columns.length > 0 && (
              <div className="grid gap-4 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <TrendChart sheet={sheet} />
                <PieChart sheet={sheet} />
              </div>
            )}
          </>
        );
      }}
    </SheetGate>
  );
}
