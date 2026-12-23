import { formatCents } from "./amounts";

const percentFormat = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 1,
});

export const formatPercent = (ratio: number) => percentFormat.format(ratio);

export function Amount({ cents }: { cents: number }) {
  return (
    <span className={cents < 0 ? "text-negative" : ""}>
      {formatCents(cents)}
    </span>
  );
}

export function Variation({
  value,
}: {
  value: { cents: number; ratio: number | null } | null;
}) {
  if (!value) return <span className="text-muted">—</span>;
  const sign = value.cents > 0 ? "+" : "";
  return (
    <span
      className={
        value.cents < 0
          ? "text-negative"
          : value.cents > 0
            ? "text-group-banques"
            : "text-muted"
      }
    >
      {sign}
      {formatCents(value.cents)}
      {value.ratio !== null && ` (${sign}${formatPercent(value.ratio)})`}
    </span>
  );
}
