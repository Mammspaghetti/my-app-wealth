"use client";

import { useState } from "react";
import { OWNERS, ownerName } from "./owners";
import type { Sheet } from "./store";

/** À qui appartient un compte : à l'un, à l'autre, ou partagé. */
export function OwnerControl({
  sheet,
  name,
  share,
  onChange,
}: {
  sheet: Sheet;
  name: string;
  share: number;
  onChange: (share: number) => void;
}) {
  const shared = share > 0 && share < 100;
  // Ce qui est en cours de frappe, tant que ce n'est pas un pourcentage valide.
  const [draft, setDraft] = useState<string | null>(null);
  const label = name || "sans nom";

  return (
    <div className="flex flex-col gap-1 px-2 pb-2 text-xs font-normal">
      <select
        className="control py-0.5"
        aria-label={`Propriétaire du compte ${label}`}
        value={shared ? "shared" : share === 100 ? "0" : "1"}
        onChange={(event) => {
          const { value } = event.target;
          onChange(value === "shared" ? 50 : value === "0" ? 100 : 0);
        }}
      >
        {OWNERS.map((owner) => (
          <option key={owner} value={owner}>
            {ownerName(sheet, owner)}
          </option>
        ))}
        <option value="shared">Partagé</option>
      </select>
      {shared && (
        <label className="flex items-center justify-center gap-1 text-muted">
          <input
            className="control num w-14 py-0 text-right"
            type="number"
            min={1}
            max={99}
            aria-label={`Part de ${ownerName(sheet, 0)} sur ${label}, en pour cent`}
            value={draft ?? share}
            onChange={(event) => {
              const next = Number(event.target.value);
              const valid = next >= 1 && next <= 99;
              setDraft(valid ? null : event.target.value);
              if (valid) onChange(next);
            }}
            onBlur={() => setDraft(null)}
          />
          % / {100 - share} %
        </label>
      )}
    </div>
  );
}
