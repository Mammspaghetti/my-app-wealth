"use client";

import { Fragment } from "react";
import { parseAmount } from "../finance/amounts";
import { balanceOf, carried, concerns, extraCents, lineCents, restVariation, type Kind } from "../finance/budget";
import { addExtra, addLine, lastBudgetId, removeExtra, removeLine, updateExtra, updateLine } from "../finance/budget-actions";
import { setValue } from "../finance/actions";
import { Comparisons } from "../finance/comparisons";
import { Amount } from "../finance/figures";
import { MonthNav } from "../finance/mobile-month";
import { MonthSelect, setMonth, useMonth } from "../finance/month";
import { monthLabel } from "../finance/months";
import { MonthGrid } from "../finance/monthly-table";
import { OwnerControl } from "../finance/owner-control";
import { OWNERS, ownerName, type Owner } from "../finance/owners";
import { SheetGate } from "../finance/sheet-gate";
import { monthsOf } from "../finance/totals";
import { cellKey, useSheet, type BudgetLine, type Sheet } from "../finance/store";
import { percentFor, useViewer } from "../finance/view";

const KINDS: { kind: Kind; title: string; add: string; hint: string; once: string }[] = [
  { kind: "income", title: "Revenus", add: "+ Revenu constant", hint: "Salaire…", once: "Cadeau des parents, prime…" },
  { kind: "expense", title: "Dépenses", add: "+ Dépense constante", hint: "Loyer…", once: "Réparation, vacances…" },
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

function YearlyTag() {
  return <span className="block px-3 text-xs font-normal text-muted">Annuel ÷ 12</span>;
}

function LineHeader({ sheet, line, viewer, hint }: { sheet: Sheet; line: BudgetLine; viewer: Owner | null; hint: string }) {
  if (viewer !== null)
    return (
      <th className="px-3 py-2 text-left">
        {line.name || "Sans nom"}
        {line.yearly && <YearlyTag />}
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
      {line.yearly && <YearlyTag />}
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

const ROW = "flex flex-wrap items-center gap-2 border-b border-line py-1.5";

/** Une ligne du relevé : libellé, nature, montant, propriétaire. */
function Row({
  sheet,
  viewer,
  name,
  hint,
  focus,
  tag,
  yearly,
  onYearly,
  share,
  cents,
  amount,
  placeholder,
  onName,
  onAmount,
  onShare,
  onRemove,
}: {
  sheet: Sheet;
  viewer: Owner | null;
  name: string;
  hint: string;
  focus: boolean;
  tag: string;
  yearly?: boolean;
  /** Présent seulement sur les dépenses constantes : choix mensuel ou annuel. */
  onYearly?: (yearly: boolean) => void;
  share?: number;
  cents: number;
  amount: string;
  placeholder: string;
  onName: (name: string) => void;
  onAmount: (amount: string) => void;
  onShare: (share: number) => void;
  onRemove: () => void;
}) {
  const label = name || "sans nom";
  const badge = <span className="eyebrow w-20 shrink-0">{tag}</span>;

  if (viewer !== null)
    return (
      <li className={ROW}>
        <span className="min-w-40 flex-1">
          {name || "Sans nom"}
          {yearly && <span className="block text-xs text-muted">Annuel ÷ 12</span>}
          <SharedTag share={share} viewer={viewer} />
        </span>
        {badge}
        <span className="num w-32 text-right">
          <Amount cents={cents} />
        </span>
      </li>
    );

  return (
    <li className={ROW}>
      <input
        className="control min-w-40 flex-1 max-md:basis-full"
        aria-label="Libellé"
        placeholder={hint}
        autoFocus={focus}
        value={name}
        onChange={(event) => onName(event.target.value)}
      />
      {onYearly ? (
        <select
          className="control w-28 shrink-0"
          aria-label={`Fréquence de ${label}`}
          value={yearly ? "year" : "month"}
          onChange={(event) => onYearly(event.target.value === "year")}
        >
          <option value="month">Mensuel</option>
          <option value="year">Annuel</option>
        </select>
      ) : (
        badge
      )}
      <input
        className="control num w-32 text-right max-md:min-w-0 max-md:flex-1"
        inputMode="decimal"
        aria-label={`Montant de ${label}`}
        aria-invalid={parseAmount(amount) === null}
        placeholder={placeholder}
        value={amount}
        onChange={(event) => onAmount(event.target.value)}
      />
      <div className="w-36 max-md:order-last max-md:w-full [&>div]:p-0">
        <OwnerControl sheet={sheet} name={name} share={share ?? 100} onChange={onShare} />
      </div>
      <button
        className="cursor-pointer px-2 text-muted hover:text-negative"
        type="button"
        aria-label={`Supprimer ${label}`}
        onClick={onRemove}
      >
        ×
      </button>
      {yearly && (
        <p className="num w-full text-right text-xs text-muted">
          compté <Amount cents={cents} /> par mois
        </p>
      )}
    </li>
  );
}

/** Le relevé d'un mois : revenus, dépenses, puis ce qu'il reste. */
function Statement({ sheet, month, viewer }: { sheet: Sheet; month: number; viewer: Owner | null }) {
  const balance = balanceOf(sheet, month, viewer);

  return (
    <section className="card w-full max-w-3xl self-center">
      <div className="card-head">
        <h2 className="eyebrow">Relevé · {monthLabel(month)}</h2>
        <MonthSelect sheet={sheet} />
      </div>

      {KINDS.map(({ kind, title, add, hint, once }) => {
        const lines = sheet.budget.filter(
          (line) => line.kind === kind && concerns(line.share, viewer),
        );
        const extras = sheet.extras.filter(
          (extra) => extra.month === month && extra.kind === kind && concerns(extra.share, viewer),
        );
        return (
          <div key={kind} className="mb-6">
            <div className="flex items-baseline justify-between border-b border-line pb-1">
              <h3 className="text-base font-bold">{title}</h3>
              <span className="num text-base font-bold">
                <Amount cents={kind === "income" ? balance.income : balance.expense} />
              </span>
            </div>
            <ul>
              {lines.map((line) => {
                const key = cellKey(month, line.id);
                const value = sheet.values[key] ?? "";
                return (
                  <Row
                    key={line.id}
                    sheet={sheet}
                    viewer={viewer}
                    name={line.name}
                    hint={hint}
                    focus={line.id === lastBudgetId}
                    tag="Constant"
                    yearly={line.yearly}
                    onYearly={
                      kind === "expense"
                        ? (yearly) => updateLine(line.id, { yearly })
                        : undefined
                    }
                    share={line.share}
                    cents={lineCents(sheet, line, month, viewer)}
                    amount={value}
                    // En grisé : le montant repris des mois précédents.
                    placeholder={carried(sheet, line, month) ?? "0,00"}
                    onName={(name) => updateLine(line.id, { name })}
                    onAmount={(amount) => setValue(key, amount)}
                    onShare={(share) => updateLine(line.id, { share })}
                    onRemove={() => removeLine(sheet, line)}
                  />
                );
              })}
              {extras.map((extra) => (
                <Row
                  key={extra.id}
                  sheet={sheet}
                  viewer={viewer}
                  name={extra.name}
                  hint={once}
                  focus={extra.id === lastBudgetId}
                  tag="Ce mois"
                  share={extra.share}
                  cents={extraCents(extra, viewer)}
                  amount={extra.amount}
                  placeholder="0,00"
                  onName={(name) => updateExtra(extra.id, { name })}
                  onAmount={(amount) => updateExtra(extra.id, { amount })}
                  onShare={(share) => updateExtra(extra.id, { share })}
                  onRemove={() => removeExtra(extra.id)}
                />
              ))}
            </ul>
            {lines.length + extras.length === 0 && <p className="py-2 text-muted">Rien pour l’instant.</p>}
            {viewer === null && (
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="ghost" type="button" onClick={() => addLine(kind)}>
                  {add}
                </button>
                <button className="ghost" type="button" onClick={() => addExtra(month, kind)}>
                  + Seulement ce mois
                </button>
              </div>
            )}
          </div>
        );
      })}

      <div className="border-t-2 border-line pt-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-base font-bold">Reste</h3>
          <span className="num text-3xl font-bold">
            <Amount cents={balance.rest} />
          </span>
        </div>
        {viewer === null && (
          <ul className="mt-2">
            {OWNERS.map((owner) => (
              <li key={owner} className="flex justify-between py-0.5">
                <span className="text-muted">dont {ownerName(sheet, owner)}</span>
                <span className="num">
                  <Amount cents={balanceOf(sheet, month, owner).rest} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <Comparisons month={month} variation={(back) => restVariation(sheet, month, viewer, back)} />
        <p className="mt-3 text-xs text-muted">
          Un montant « Constant » se répète les mois suivants (en grisé). Retapez-en
          un pour le changer, ou 0 pour l’arrêter.
        </p>
      </div>
    </section>
  );
}

function Budget() {
  const sheet = useSheet()!;
  const viewer = useViewer();
  const month = useMonth();
  const groups = KINDS.map((entry) => ({
    ...entry,
    lines: sheet.budget.filter(
      (line) => line.kind === entry.kind && concerns(line.share, viewer),
    ),
  }));
  return (
    <>
      <Statement sheet={sheet} month={month} viewer={viewer} />

      <section className="card">
        <div className="card-head">
          <h2 className="eyebrow">Récapitulatif</h2>
        </div>
        {/* Sur téléphone : un résultat par mois au lieu du tableau. */}
        <div className="md:hidden">
          <MonthNav sheet={{ ...sheet, viewer: viewer ?? undefined }} />
          <ul>
            {monthsOf(sheet).map((m) => {
              const row = balanceOf(sheet, m, viewer);
              return (
                <li key={m} className="border-b border-line">
                  <button
                    className={`w-full py-2 text-left ${m === month ? "text-accent" : ""}`}
                    type="button"
                    aria-pressed={m === month}
                    onClick={() => setMonth(m)}
                  >
                    <span className="flex justify-between font-semibold">
                      {monthLabel(m)}
                      <span className="num">
                        <Amount cents={row.rest} />
                      </span>
                    </span>
                    <span className="num flex justify-between text-xs text-muted">
                      <span>Revenus <Amount cents={row.income} /></span>
                      <span>Dépenses <Amount cents={row.expense} /></span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="max-md:hidden">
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
        </div>
        <p className="mt-2 text-xs text-muted">
          Les totaux comprennent les lignes ponctuelles du mois.
        </p>
      </section>

    </>
  );
}
