import { Variation } from "./figures";
import { monthLabel } from "./months";

const PERIODS = [
  { back: 1, label: "1 mois" },
  { back: 6, label: "6 mois" },
  { back: 12, label: "1 an" },
];

/** L'évolution depuis 1 mois, 6 mois et 1 an avant `month`. */
export function Comparisons({
  month,
  variation,
}: {
  month: number;
  variation: (back: number) => { cents: number; ratio: number | null } | null;
}) {
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {PERIODS.map(({ back, label }) => (
        <div
          key={back}
          className="contents"
          title={`Par rapport à ${monthLabel(month - back)}`}
        >
          <dt className="text-muted">{label}</dt>
          <dd className="num text-right whitespace-nowrap">
            <Variation value={variation(back)} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
