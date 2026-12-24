"use client";

import { renameOwner } from "./finance/actions";
import { Comparisons } from "./finance/comparisons";
import { Amount, formatPercent } from "./finance/figures";
import { columnsOf, GROUPS, groupName } from "./finance/groups";
import { MonthSelect, useMonth } from "./finance/month";
import { ownedBy, OWNERS, ownerName, ownerVariation } from "./finance/owners";
import { useSheet, type Sheet } from "./finance/store";
import { totalOf, variationOf } from "./finance/totals";
import { setViewer, useViewer, type Viewer } from "./finance/view";

/** Le bilan d'une personne, ou du foyer ; un clic l'affiche dans la page. */
function BalanceCard({ sheet, owner }: { sheet: Sheet; owner: Viewer }) {
  const month = useMonth();
  const viewer = useViewer();
  const selected = viewer === owner;
  const household = totalOf(sheet, month, sheet.columns);
  const amountOf = (columns: Sheet["columns"]) =>
    owner === null
      ? totalOf(sheet, month, columns)
      : ownedBy(sheet, month, columns, owner);
  const cents = amountOf(sheet.columns);

  return (
    <section className={`card px-4 py-3 ${selected ? "border-accent" : "max-lg:hidden"}`}>
      <div className="flex items-center justify-between gap-2">
        {owner === null ? (
          <h2 className="eyebrow">Foyer</h2>
        ) : (
          <input
            className="eyebrow min-w-0 flex-1 bg-transparent"
            aria-label={`Nom du compte ${owner + 1}`}
            title="Cliquez pour renommer"
            placeholder={`Compte ${owner + 1}`}
            value={sheet.owners[owner] || ""}
            onChange={(event) => renameOwner(owner, event.target.value)}
          />
        )}
        <button
          type="button"
          className={`ghost py-0.5 text-xs ${selected ? "border-solid text-accent" : ""}`}
          aria-pressed={selected}
          aria-label={`Afficher le bilan ${owner === null ? "du foyer" : `de ${ownerName(sheet, owner)}`}`}
          onClick={() => setViewer(owner)}
        >
          {selected ? "Affiché" : "Voir"}
        </button>
      </div>
      <p className="num mt-1 text-2xl">
        <Amount cents={cents} />
      </p>
      {owner !== null && household > 0 && cents >= 0 && (
        <p className="text-xs text-muted">
          {formatPercent(cents / household)} du foyer
        </p>
      )}
      <Comparisons
        month={month}
        variation={(back) =>
          owner === null
            ? variationOf(sheet, month, sheet.columns, back)
            : ownerVariation(sheet, month, sheet.columns, owner, back)
        }
      />
      <ul className="mt-2 border-t border-line pt-2 text-xs max-lg:hidden">
        {GROUPS.map((group) => (
          <li key={group.id} className="flex items-center gap-2 py-0.5">
            <span className={`size-2 rounded-xs ${group.dot}`} />
            <span className="flex-1 text-muted">{groupName(sheet, group.id)}</span>
            <span className="num">
              <Amount cents={amountOf(columnsOf(sheet, group.id))} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Sidebar() {
  const sheet = useSheet();
  const viewer = useViewer();
  if (!sheet || sheet.monthCount === 0) return null;

  return (
    <aside
      aria-label="Bilans"
      className="grid content-start gap-3 lg:sticky lg:top-[58px] lg:max-h-[calc(100vh-58px)] lg:w-72 lg:shrink-0 lg:grid-cols-1 lg:overflow-y-auto lg:border-r lg:border-line lg:py-6 lg:pr-4"
    >
      {/* Petit écran : on choisit la personne, une seule carte s'affiche. */}
      <div className="view-tabs lg:hidden" role="group" aria-label="Bilan affiché">
        {[null, ...OWNERS].map((owner) => (
          <button
            key={String(owner)}
            className="view-tab flex-1 cursor-pointer"
            type="button"
            aria-pressed={viewer === owner}
            onClick={() => setViewer(owner)}
          >
            {owner === null ? "Foyer" : ownerName(sheet, owner)}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 max-lg:hidden">
        <span className="eyebrow">Mois affiché</span>
        <MonthSelect sheet={sheet} />
      </label>
      {[null, ...OWNERS].map((owner) => (
        <BalanceCard key={String(owner)} sheet={sheet} owner={owner} />
      ))}
    </aside>
  );
}
