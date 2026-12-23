"use client";

import { useEffect, useRef, useState } from "react";
import { formatCents } from "./amounts";
import { formatPercent } from "./figures";
import { columnsOf, GROUPS, groupName } from "./groups";
import { setMonth, useMonth } from "./month";
import { monthLabel } from "./months";
import type { Sheet } from "./store";
import { isFilled, monthsOf, totalOf } from "./totals";

const HEIGHT = 280;
const TOP = 10;
const BOTTOM = 26;
const LEFT = 40;
const RIGHT = 56;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

const shortMonth = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
const compact = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Arrondit au multiple « rond » supérieur, pour graduer l'axe. */
function niceCeil(value: number) {
  if (value <= 0) return 0;
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 8, 10].find((step) => step * unit >= value)! * unit;
}

/** Largeur réelle du cadre, pour que le texte du graphique garde sa taille. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      // Une page masquée mesure 0 : on garde la dernière largeur connue.
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function TrendChart({ sheet }: { sheet: Sheet }) {
  const [ref, width] = useWidth();
  const selected = useMonth();
  const [active, setActive] = useState<number | null>(null);

  const series = [
    ...GROUPS.map((group) => ({
      key: group.id as string,
      name: groupName(sheet, group.id),
      fill: group.fill,
      dot: group.dot,
      columns: columnsOf(sheet, group.id),
    })),
    {
      key: "none",
      name: "À classer",
      fill: "fill-group-none",
      dot: "bg-group-none",
      columns: columnsOf(sheet, undefined),
    },
  ].filter((entry) => entry.columns.length > 0);

  const data = monthsOf(sheet).map((month) => {
    const parts = series.map((entry) => ({
      ...entry,
      cents: totalOf(sheet, month, entry.columns),
    }));
    // Les parts ne portent que sur les montants positifs.
    const positive = parts.reduce((sum, p) => sum + Math.max(0, p.cents), 0);
    return {
      month,
      parts: parts.map((p) => ({
        ...p,
        share: positive > 0 ? Math.max(0, p.cents) / positive : 0,
      })),
      total: isFilled(sheet, month, sheet.columns)
        ? totalOf(sheet, month, sheet.columns)
        : null,
    };
  });

  const totals = data.flatMap((d) => (d.total === null ? [] : [d.total]));
  const max = niceCeil(Math.max(0, ...totals)) || 100;
  const min = -niceCeil(-Math.min(0, ...totals));

  const plotWidth = Math.max(0, width - LEFT - RIGHT);
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const slot = plotWidth / data.length;
  const barWidth = Math.min(28, slot * 0.6);
  const center = (index: number) => LEFT + slot * (index + 0.5);
  const lineY = (cents: number) =>
    TOP + plotHeight * (1 - (cents - min) / (max - min));
  const labelStep = Math.ceil(56 / slot);

  // Un mois sans saisie interrompt la courbe au lieu de la faire tomber à zéro.
  const path = data
    .map((d, i) =>
      d.total === null
        ? ""
        : `${i > 0 && data[i - 1].total !== null ? "L" : "M"} ${center(i)} ${lineY(d.total)}`,
    )
    .join(" ");

  const shown = active !== null ? data[active] : undefined;

  return (
    <section className="card min-w-0">
      <div className="card-head">
        <h2 className="eyebrow">Évolution : total et parts</h2>
      </div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {series.map((entry) => (
          <li key={entry.key} className="flex items-center gap-1.5">
            <span className={`size-2.25 rounded-xs ${entry.dot}`} />
            Part {entry.name} (%)
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-foreground" />
          Total (montant, axe de droite)
        </li>
      </ul>

      <div ref={ref} className="relative">
        <svg
          width={width}
          height={HEIGHT}
          className="block max-w-full"
          role="img"
          aria-label="Parts de chaque groupe et total par mois, détaillés dans le tableau"
          onMouseLeave={() => setActive(null)}
        >
          {TICKS.map((tick) => {
            const y = TOP + plotHeight * (1 - tick);
            return (
              <g key={tick} className="num fill-muted text-[10px]">
                <line x1={LEFT} x2={LEFT + plotWidth} y1={y} y2={y} className="stroke-line" />
                <text x={LEFT - 6} y={y + 3} textAnchor="end">
                  {tick * 100} %
                </text>
                <text x={LEFT + plotWidth + 6} y={y + 3}>
                  {compact.format((min + (max - min) * tick) / 100)}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => (
            <g key={d.month} className={active !== null && active !== i ? "opacity-50" : ""}>
              {d.parts.map((part, rank) => {
                const below = d.parts.slice(0, rank).reduce((sum, p) => sum + p.share, 0);
                // 2 px de fond entre deux segments empilés.
                const height = Math.max(0, part.share * plotHeight - 2);
                return (
                  <rect
                    key={part.key}
                    className={part.fill}
                    x={center(i) - barWidth / 2}
                    y={TOP + plotHeight * (1 - below - part.share) + 1}
                    width={barWidth}
                    height={height}
                  />
                );
              })}
            </g>
          ))}

          <path d={path} fill="none" className="stroke-surface" strokeWidth={6} strokeLinejoin="round" />
          <path d={path} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" />
          {data.map((d, i) =>
            d.total === null ? null : (
              <circle
                key={d.month}
                cx={center(i)}
                cy={lineY(d.total)}
                r={4}
                className="fill-foreground stroke-surface"
                strokeWidth={2}
              />
            ),
          )}

          {/* Repère du mois affiché. */}
          {data.map((d, i) =>
            d.month === selected ? (
              <rect key={d.month} x={LEFT + slot * i} y={TOP} width={slot} height={plotHeight} className="fill-accent/10 stroke-accent" />
            ) : null,
          )}

          {data.map((d, i) => (
            <g key={d.month}>
              {i % labelStep === 0 && (
                <text x={center(i)} y={HEIGHT - 8} textAnchor="middle" className="num fill-muted text-[10px]">
                  {shortMonth.format(new Date(Date.UTC(Math.floor(d.month / 12), d.month % 12, 1)))}
                </text>
              )}
              {/* Zone de survol : toute la tranche du mois. */}
              <rect
                x={LEFT + slot * i}
                y={TOP}
                width={slot}
                height={plotHeight}
                fill="transparent"
                onMouseEnter={() => setActive(i)}
                onClick={() => setMonth(d.month)}
                className="cursor-pointer"
              />
            </g>
          ))}
        </svg>

        {shown && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-md border border-line bg-surface-muted px-3 py-2 text-xs whitespace-nowrap"
            style={
              center(active!) < width / 2
                ? { left: center(active!) + slot / 2 }
                : { right: width - center(active!) + slot / 2 }
            }
          >
            <p className="font-semibold">{monthLabel(shown.month)}</p>
            {shown.parts.map((part) => (
              <p key={part.key} className="num">
                {part.name} : {formatCents(part.cents)} ({formatPercent(part.share)})
              </p>
            ))}
            <p className="num font-semibold">
              Total : {shown.total === null ? "—" : formatCents(shown.total)}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
