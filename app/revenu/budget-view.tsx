"use client";

import { Fragment } from "react";
import { parseAmount } from "../finance/amounts";
import { balanceOf, carried, concerns, extraCents, lineCents, restVariation, type Kind } from "../finance/budget";
import { addExtra, addLine, lastBudgetId, removeExtra, removeLine, updateExtra, updateLine } from "../finance/budget-actions";
import { setValue } from "../finance/actions";
import { Comparisons } from "../finance/comparisons";
import { Amount } from "../finance/figures";
import { MonthSelect, useMonth } from "../finance/month";
import { monthLabel } from "../finance/months";
import { MonthGrid } from "../finance/monthly-table";
import { OwnerControl } from "../finance/owner-control";
import { OWNERS, ownerName, type Owner } from "../finance/owners";
import { SheetGate } from "../finance/sheet-gate";
import { cellKey, useSheet, type BudgetLine, type Sheet } from "../finance/store";
import { percentFor, useViewer } from "../finance/view";

const KINDS: { kind: Kind; title: string; add: string; hint: string }[] = [
  { kind: "income", title: "Revenus", add: "+ Revenu constant", hint: "Salaire…" },
  { kind: "expense", title: "Dépenses", add: "+ Dépense constante", hint: "Loyer…" },
];

export function BudgetView() {
  // `SheetGate` attend les données ; le partage par personne est calculé ici.
  return <SheetGate>{() => <Budget />}</SheetGate>;
}

/** À qui revient la ligne, en lecture seule. */
function SharedTag({ share = 100, viewer }: { share?: number; viewer: Owner }) {
  if (share <= 0 || share >= 100) return null;
  return (
    <span className="block text-xs font-normal text-muted">
      Partagé · {percentFor(share, viewer)} %
    </span>
  );
}

function LineHeader({ sheet, line, viewer, hint }: { sheet: Sheet; line: BudgetLine; viewer: Owner | null; hint: string }) {
  if (viewer !== null)
    return (
      <th className="px-3 py-2 text-left">
        {line.name || "Sans nom"}
        <SharedTag share={line.share} viewer={viewer} />
      </th>
    );

  return (
    <th className="p-0">
      <div className="flex items-center">
        <input
          className="w-32 min-w-0 flex-1 bg-transparent py-2 pl-3 font-semibold"
          aria-label="Nom de la ligne"
          placeholder={hint}
          autoFocus={line.id === lastBudgetId}
          value={line.name}
          onChange={(event) => updateLine(line.id, { name: event.target.value })}
        />
        <button
          className="cursor-pointer px-2 text-muted hover:text-negative"
          type="button"
          aria-label={`Supprimer ${line.name || "sans nom"}`}
          title="Supprimer la ligne"
          onClick={() => removeLine(sheet, line)}
        >
          ×
        </button>
      </div>
      <OwnerControl
        sheet={sheet}
        name={line.name}
        share={line.share ?? 100}
        onChange={(share) => updateLine(line.id, { share })}
      />
    </th>
  );
}

function LineCell({ sheet, line, month, viewer }: { sheet: Sheet; line: BudgetLine; month: number; viewer: Owner | null }) {
  if (viewer !== null)
    return (
      <td className="subtotal num font-normal">
        <Amount cents={lineCents(sheet, line, month, viewer)} />
      </td>
    );

  const key = cellKey(month, line.id);
  const value = sheet.values[key] ?? "";
  return (
    <td className="p-0.5">
      <input
        className="cell num"
        aria-label={`${line.name || "Sans nom"}, ${monthLabel(month)}`}
        aria-invalid={parseAmount(value) === null}
        // En grisé : le montant repris des mois précédents.
        placeholder={value === "" ? (carried(sheet, line, month) ?? "") : ""}
        value={value}
        onChange={(event) => setValue(key, event.target.value)}
      />
    </td>
  );
}

/** Cadeaux, primes, imprévus : des lignes propres à un seul mois. */
function Extras({ sheet, month, viewer }: { sheet: Sheet; month: number; viewer: Owner | null }) {
  const extras = sheet.extras.filter(
    (extra) => extra.month === month && concerns(extra.share, viewer),
  );

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="eyebrow">Ponctuel · {monthLabel(month)}</h2>
        <div className="flex gap-2">
          <MonthSelect sheet={sheet} />
          {viewer === null && (
            <button className="btn" type="button" onClick={() => addExtra(month)}>
              + Ajouter une ligne
            </button>
          )}
        </div>
      </div>

      {extras.length === 0 && (
        <p className="text-muted">
          Rien ce mois-ci (cadeau des parents, prime, réparation…).
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {extras.map((extra) => {
          const label = extra.name || "sans nom";
          if (viewer !== null)
            return (
              <li key={extra.id} className="flex items-center gap-3 border-b border-line py-1">
                <span className="flex-1">
                  {extra.name || "Sans nom"}
                  <SharedTag share={extra.share} viewer={viewer} />
                </span>
                <span className="text-muted">
                  {extra.kind === "income" ? "Entrée" : "Sortie"}
                </span>
                <span className="num">
                  <Amount cents={extraCents(extra, viewer)} />
                </span>
              </li>
            );
          return (
            <li key={extra.id} className="flex flex-wrap items-start gap-2">
              <input
                className="control min-w-40 flex-1"
                aria-label="Libellé"
                placeholder="Cadeau des parents…"
                autoFocus={extra.id === lastBudgetId}
                value={extra.name}
                onChange={(event) => updateExtra(extra.id, { name: event.target.value })}
              />
              <select
                className="control"
                aria-label={`Sens de ${label}`}
                value={extra.kind}
                onChange={(event) => updateExtra(extra.id, { kind: event.target.value as Kind })}
              >
                <option value="income">Entrée</option>
                <option value="expense">Sortie</option>
              </select>
              <input
                className="control num w-32 text-right"
                aria-label={`Montant de ${label}`}
                aria-invalid={parseAmount(extra.amount) === null}
                placeholder="0,00"
                value={extra.amount}
                onChange={(event) => updateExtra(extra.id, { amount: event.target.value })}
              />
              <div className="w-40 [&>div]:p-0">
                <OwnerControl
                  sheet={sheet}
                  name={extra.name}
                  share={extra.share ?? 100}
                  onChange={(share) => updateExtra(extra.id, { share })}
                />
              </div>
              <button
                className="cursor-pointer px-2 py-1.5 text-muted hover:text-negative"
                type="button"
                aria-label={`Supprimer ${label}`}
                onClick={() => removeExtra(extra.id)}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Budget() {
  const sheet = useSheet()!;
  const viewer = useViewer();
  const month = useMonth();
  const balance = balanceOf(sheet, month, viewer);
  const groups = KINDS.map((entry) => ({
    ...entry,
    lines: sheet.budget.filter(
      (line) => line.kind === entry.kind && concerns(line.share, viewer),
    ),
  }));
  const cards = [
    { title: "Revenus", cents: balance.income },
    { title: "Dépenses", cents: balance.expense },
    { title: "Reste (revenus − dépenses)", cents: balance.rest },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card, index) => (
          <section key={card.title} className="card">
            <h2 className="eyebrow">{card.title} · {monthLabel(month)}</h2>
            <p className="num mt-2 text-2xl">
              <Amount cents={card.cents} />
            </p>
            {index === 2 && (
              <>
                {viewer === null && (
                  <ul className="mt-2 text-xs">
                    {OWNERS.map((owner) => (
                      <li key={owner} className="flex justify-between">
                        <span className="text-muted">{ownerName(sheet, owner)}</span>
                        <span className="num">
                          <Amount cents={balanceOf(sheet, month, owner).rest} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <Comparisons
                  month={month}
                  variation={(back) => restVariation(sheet, month, viewer, back)}
                />
              </>
            )}
          </section>
        ))}
      </div>

      <section className="card">
        <div className="card-head">
          <h2 className="eyebrow">Constantes mensuelles</h2>
          {viewer === null && (
            <div className="flex flex-wrap gap-2">
              {KINDS.map(({ kind, add }) => (
                <button key={kind} className="btn" type="button" onClick={() => addLine(kind)}>
                  {add}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="mb-3 text-xs text-muted">
          Saisissez un montant une fois : il se répète les mois suivants (en
          grisé). Retapez-en un pour le changer, ou 0 pour l’arrêter.
        </p>
        <MonthGrid
          sheet={{ ...sheet, viewer: viewer ?? undefined }}
          head={
            <tr>
              <th className="month-col eyebrow">Mois</th>
              {groups.map(({ kind, title, lines, hint }) => (
                <Fragment key={kind}>
                  {lines.map((line) => (
                    <LineHeader key={line.id} sheet={sheet} line={line} viewer={viewer} hint={hint} />
                  ))}
                  <th className="subtotal eyebrow">Total {title.toLowerCase()}</th>
                </Fragment>
              ))}
              <th className="total-col eyebrow">Reste</th>
            </tr>
          }
          cells={(m) => {
            const row = balanceOf(sheet, m, viewer);
            return (
              <>
                {groups.map(({ kind, lines }) => (
                  <Fragment key={kind}>
                    {lines.map((line) => (
                      <LineCell key={line.id} sheet={sheet} line={line} month={m} viewer={viewer} />
                    ))}
                    <td className="subtotal num">
                      <Amount cents={kind === "income" ? row.income : row.expense} />
                    </td>
                  </Fragment>
                ))}
                <td className="total-col num">
                  <Amount cents={row.rest} />
                </td>
              </>
            );
          }}
        />
        <p className="mt-2 text-xs text-muted">
          Les totaux comprennent les lignes ponctuelles du mois.
        </p>
      </section>

      <Extras sheet={sheet} month={month} viewer={viewer} />
    </>
  );
}
