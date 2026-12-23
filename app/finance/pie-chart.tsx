"use client";

import { useState } from "react";
import { formatCents, sumCents } from "./amounts";
import { GROUPS, groupName } from "./groups";
import { MonthSelect, useMonth } from "./month";
import { monthLabel } from "./months";
import { cellKey, type Sheet } from "./store";

const percentFormat = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 1,
});

const UNGROUPED = {
  id: undefined,
  name: "À classer",
  dot: "bg-group-none",
  fill: "fill-group-none",
};

/** Point du cercle à la fraction `turn` d'un tour, en partant de midi. */
function point(turn: number) {
  const angle = 2 * Math.PI * turn - Math.PI / 2;
  return `${100 * Math.cos(angle)} ${100 * Math.sin(angle)}`;
}

export function PieChart({ sheet }: { sheet: Sheet }) {
  const month = useMonth();
  const [hovered, setHovered] = useState<string | null>(null);

  const valuesOf = (month: number, columns: Sheet["columns"]) =>
    columns.map((column) => sheet.values[cellKey(month, column.id)] ?? "");

  const groups = [...GROUPS, UNGROUPED]
    .map((color) => ({
      ...color,
      name: color.id ? groupName(sheet, color.id) : "À classer",
      cents: sumCents(
        valuesOf(
          month,
          sheet.columns.filter((column) => column.group === color.id),
        ),
      ),
    }))
    .filter((group) => group.cents !== 0);

  // Un camembert ne peut pas représenter une part négative.
  const positive = groups.filter((group) => group.cents > 0);
  const negative = groups.filter((group) => group.cents < 0);
  const total = positive.reduce((sum, group) => sum + group.cents, 0);
  const slices = positive.map((group, index) => {
    const before = positive
      .slice(0, index)
      .reduce((sum, other) => sum + other.cents, 0);
    return {
      ...group,
      share: group.cents / total,
      start: before / total,
      end: (before + group.cents) / total,
    };
  });

  return (
    <section className="card min-w-0">
      <div className="card-head">
        <h2 className="eyebrow">Répartition par groupe</h2>
        <MonthSelect sheet={sheet} />
      </div>

      {slices.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Aucun montant positif pour {monthLabel(month)}.
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-8">
          <svg
            viewBox="-102 -102 204 204"
            className="size-52 shrink-0"
            role="img"
            aria-label={`Camembert de ${monthLabel(month)}, détaillé dans la légende`}
          >
            {slices.map((slice) => {
              const props = {
                className: `${slice.fill} stroke-surface transition-opacity ${hovered && hovered !== (slice.id ?? "none") ? "opacity-40" : ""}`,
                strokeWidth: slices.length > 1 ? 2 : 0,
                onMouseEnter: () => setHovered(slice.id ?? "none"),
                onMouseLeave: () => setHovered(null),
              };
              const title = (
                <title>{`${slice.name} : ${formatCents(slice.cents)} (${percentFormat.format(slice.share)})`}</title>
              );
              // Un arc de 360° ne se dessine pas : on trace un cercle.
              return slices.length === 1 ? (
                <circle key={slice.id ?? "none"} r={100} {...props}>
                  {title}
                </circle>
              ) : (
                <path
                  key={slice.id ?? "none"}
                  d={`M 0 0 L ${point(slice.start)} A 100 100 0 ${slice.share > 0.5 ? 1 : 0} 1 ${point(slice.end)} Z`}
                  {...props}
                >
                  {title}
                </path>
              );
            })}
          </svg>
          <ul className="flex-1 text-sm">
            {slices.map((slice) => (
              <li
                key={slice.id ?? "none"}
                className={`legend-row ${hovered === (slice.id ?? "none") ? "bg-surface-muted" : ""}`}
                onMouseEnter={() => setHovered(slice.id ?? "none")}
                onMouseLeave={() => setHovered(null)}
              >
                <span className={`size-2.25 rounded-xs ${slice.dot}`} />
                <span className="font-medium whitespace-nowrap">{slice.name}</span>
                <span className="num whitespace-nowrap">
                  {formatCents(slice.cents)}
                </span>
                <span className="num text-right text-muted">
                  {percentFormat.format(slice.share)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {negative.length > 0 && (
        <p className="mt-4 text-sm text-muted">
          Hors camembert, car négatif :{" "}
          {negative
            .map((group) => `${group.name} (${formatCents(group.cents)})`)
            .join(", ")}
          . Les pourcentages portent sur les seuls montants positifs.
        </p>
      )}
    </section>
  );
}
