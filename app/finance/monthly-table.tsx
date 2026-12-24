"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { addMonthAbove, addMonthBelow, removeAccount, removeMonth, setValue } from "./actions";
import { parseAmount } from "./amounts";
import { Amount, Variation } from "./figures";
import { columnsOf, GROUPS, groupName, linesOf, looseOf, subGroupsOf, type Group } from "./groups";
import { AccountHeader, GroupHeader, SubGroupHeader } from "./headers";
import { MobileMonth } from "./mobile-month";
import { setMonth, useMonth } from "./month";
import { currentMonth, monthLabel } from "./months";
import { ownedBy, OWNERS, ownerName } from "./owners";
import { cellKey, type Column, type Sheet } from "./store";
import { monthsOf, totalOf, variationOf } from "./totals";

function ValueCell({
  sheet,
  month,
  column,
  tint,
}: {
  sheet: Sheet;
  month: number;
  column: Column;
  tint: string;
}) {
  const key = cellKey(month, column.id);
  const value = sheet.values[key] ?? "";
  const amount = parseAmount(value);

  if (sheet.viewer !== undefined)
    return (
      <td className={`subtotal num font-normal ${tint}`}>
        {value && <Amount cents={totalOf(sheet, month, [column])} />}
      </td>
    );

  return (
    <td className={`p-0.5 ${tint}`}>
      <input
        className={`cell num ${amount !== null && amount < 0 ? "text-negative" : ""}`}
        aria-label={`${column.name || "Sans nom"}, ${monthLabel(month)}`}
        aria-invalid={amount === null}
        title={
          amount === null
            ? "Ce n'est pas un montant : ignoré dans la somme"
            : undefined
        }
        value={value}
        onChange={(event) => setValue(key, event.target.value)}
      />
    </td>
  );
}

/** Le cadre commun : boutons de mois, grille défilante et colonne des mois. */
export function MonthGrid({
  sheet,
  head,
  cells,
}: {
  sheet: Sheet;
  head: ReactNode;
  cells: (month: number) => ReactNode;
}) {
  const months = monthsOf(sheet);
  const selected = useMonth();
  const current = currentMonth();
  const editable = sheet.viewer === undefined;

  return (
    <>
      {editable && (
        <button className="ghost mb-2" type="button" onClick={addMonthAbove}>
          ↑ Ajouter {monthLabel(sheet.firstMonth - 1)}
        </button>
      )}
      <div className="grid-scroll">
        <table className="sheet">
          <thead>{head}</thead>
          <tbody>
            {months.map((month, index) => (
              <tr
                key={month}
                data-current={month === current || undefined}
                data-selected={month === selected || undefined}
              >
                <th scope="row" className="month-col">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      className="cursor-pointer font-semibold hover:text-accent"
                      type="button"
                      aria-pressed={month === selected}
                      title="Afficher ce mois"
                      onClick={() => setMonth(month)}
                    >
                      {monthLabel(month)}
                    </button>
                    {month === current && (
                      <span
                        className="mr-auto size-2 shrink-0 rounded-full bg-foreground"
                        role="img"
                        aria-label="Mois en cours"
                        title="Mois en cours"
                      />
                    )}
                    {editable && (index === 0 || index === months.length - 1) && (
                      <button
                        className="cursor-pointer text-muted hover:text-negative"
                        type="button"
                        aria-label={`Supprimer ${monthLabel(month)}`}
                        title="Supprimer le mois"
                        onClick={() => removeMonth(sheet, month)}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </th>
                {cells(month)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editable && (
        <button className="ghost mt-2" type="button" onClick={addMonthBelow}>
          ↓ Ajouter {monthLabel(sheet.firstMonth + sheet.monthCount)}
        </button>
      )}
    </>
  );
}

const monthHeader = (rowSpan: number) => (
  <th rowSpan={rowSpan} className="month-col eyebrow">
    Mois
  </th>
);

/** Ce qui revient à chacun, parmi les comptes donnés. */
const ownersShown = (sheet: Sheet) => (sheet.viewer === undefined ? OWNERS : []);

const ownerHeaders = (sheet: Sheet, rowSpan: number) =>
  ownersShown(sheet).map((owner) => (
    <th key={owner} rowSpan={rowSpan} className="subtotal eyebrow">
      {ownerName(sheet, owner)}
    </th>
  ));

const ownerCells = (sheet: Sheet, month: number, columns: Column[]) =>
  ownersShown(sheet).map((owner) => (
    <td key={owner} className="subtotal num">
      <Amount cents={ownedBy(sheet, month, columns, owner)} />
    </td>
  ));

/**
 * Vue générale : un total par groupe. Détaillé, il montre ses sous-groupes (en
 * total, leurs lignes se saisissent sur la page du groupe) et ses autres comptes.
 */
export function OverviewTable({ sheet }: { sheet: Sheet }) {
  const blocks = GROUPS.map((group) => ({
    group,
    columns: columnsOf(sheet, group.id),
    subs: subGroupsOf(sheet, group.id),
    loose: looseOf(sheet, group.id),
    collapsed: sheet.groups[group.id]?.collapsed ?? true,
  }));
  const unsorted = columnsOf(sheet, undefined);
  const isOpen = (b: (typeof blocks)[number]) =>
    !b.collapsed && b.subs.length + b.loose.length > 0;
  // La seconde ligne d'en-tête ne sert qu'aux groupes détaillés et non vides.
  const detailed = blocks.filter(isOpen);
  const rowSpan = detailed.length > 0 ? 2 : 1;

  return (
    <>
    <MobileMonth sheet={sheet} />
    <div className="max-md:hidden">
    <MonthGrid
      sheet={sheet}
      head={
        <>
          <tr>
            {monthHeader(rowSpan)}
            {blocks.map((block) => (
              <GroupHeader
                key={block.group.id}
                sheet={sheet}
                group={block.group}
                collapsed={block.collapsed}
                colSpan={
                  isOpen(block) ? block.subs.length + block.loose.length + 1 : 1
                }
                rowSpan={isOpen(block) ? 1 : rowSpan}
              />
            ))}
            {unsorted.length > 0 && (
              <th colSpan={unsorted.length} className="subtotal eyebrow">
                À classer
              </th>
            )}
            {ownerHeaders(sheet, rowSpan)}
            <th rowSpan={rowSpan} className="total-col eyebrow">
              Total
            </th>
          </tr>
          {(detailed.length > 0 || unsorted.length > 0) && (
            <tr>
              {detailed.map(({ group, subs, loose }) => (
                <Fragment key={group.id}>
                  {subs.map((sub) => (
                    <th key={sub.id} className={`subtotal eyebrow ${group.tint}`}>
                      <Link href={`/${group.id}`} className="hover:text-accent">
                        {sub.name || "Sans nom"} →
                      </Link>
                    </th>
                  ))}
                  {loose.map((column) => (
                    <AccountHeader
                      key={column.id}
                      sheet={sheet}
                      column={column}
                      onRemove={() => removeAccount(sheet, column)}
                    />
                  ))}
                  <th className={`subtotal eyebrow ${group.tint}`}>
                    Total {groupName(sheet, group.id)}
                  </th>
                </Fragment>
              ))}
              {unsorted.map((column) => (
                <AccountHeader
                  key={column.id}
                  sheet={sheet}
                  column={column}
                  onRemove={() => removeAccount(sheet, column)}
                />
              ))}
            </tr>
          )}
        </>
      }
      cells={(month) => (
        <>
          {blocks.map(({ group, columns, subs, loose, collapsed }) => (
            <Fragment key={group.id}>
              {!collapsed && (
                <>
                  {subs.map((sub) => (
                    <td key={sub.id} className={`subtotal num ${group.tint}`}>
                      <Amount
                        cents={totalOf(sheet, month, linesOf(sheet, sub.id))}
                      />
                    </td>
                  ))}
                  {loose.map((column) => (
                    <ValueCell
                      key={column.id}
                      sheet={sheet}
                      month={month}
                      column={column}
                      tint={group.tint}
                    />
                  ))}
                </>
              )}
              <td className={`subtotal num ${group.tint}`}>
                <Amount cents={totalOf(sheet, month, columns)} />
              </td>
            </Fragment>
          ))}
          {unsorted.map((column) => (
            <ValueCell
              key={column.id}
              sheet={sheet}
              month={month}
              column={column}
              tint=""
            />
          ))}
          {ownerCells(sheet, month, sheet.columns)}
          <td className="total-col num">
            <Amount cents={totalOf(sheet, month, sheet.columns)} />
          </td>
        </>
      )}
    />
    </div>
    </>
  );
}

/** Vue d'un groupe : sous-groupes, lignes, comptes, total et évolution. */
export function GroupTable({ sheet, group }: { sheet: Sheet; group: Group }) {
  const columns = columnsOf(sheet, group.id);
  const loose = looseOf(sheet, group.id);
  const subs = subGroupsOf(sheet, group.id).map((sub) => {
    const lines = linesOf(sheet, sub.id);
    return { sub, lines, open: !sub.collapsed && lines.length > 0 };
  });
  const rowSpan = subs.some((s) => s.open) ? 2 : 1;

  return (
    <>
    <MobileMonth sheet={sheet} groups={[group]} />
    <div className="max-md:hidden">
    <MonthGrid
      sheet={sheet}
      head={
        <>
          <tr>
            {monthHeader(rowSpan)}
            {subs.map(({ sub, lines, open }) => (
              <SubGroupHeader
                key={sub.id}
                sheet={sheet}
                sub={sub}
                tint={group.tint}
                colSpan={open ? lines.length + 1 : 1}
                rowSpan={open ? 1 : rowSpan}
              />
            ))}
            {loose.map((column) => (
              <AccountHeader
                key={column.id}
                sheet={sheet}
                column={column}
                rowSpan={rowSpan}
                onRemove={() => removeAccount(sheet, column)}
              />
            ))}
            {ownerHeaders(sheet, rowSpan)}
            <th rowSpan={rowSpan} className="subtotal eyebrow">
              Variation
            </th>
            <th rowSpan={rowSpan} className="total-col eyebrow">
              Total
            </th>
          </tr>
          {rowSpan === 2 && (
            <tr>
              {subs
                .filter((s) => s.open)
                .map(({ sub, lines }) => (
                  <Fragment key={sub.id}>
                    {lines.map((column) => (
                      <AccountHeader
                        key={column.id}
                        sheet={sheet}
                        column={column}
                        onRemove={() => removeAccount(sheet, column)}
                      />
                    ))}
                    <th className={`subtotal eyebrow ${group.tint}`}>
                      Total {sub.name}
                    </th>
                  </Fragment>
                ))}
            </tr>
          )}
        </>
      }
      cells={(month) => (
        <>
          {subs.map(({ sub, lines, open }) => (
            <Fragment key={sub.id}>
              {open &&
                lines.map((column) => (
                  <ValueCell
                    key={column.id}
                    sheet={sheet}
                    month={month}
                    column={column}
                    tint={group.tint}
                  />
                ))}
              <td className={`subtotal num ${group.tint}`}>
                <Amount cents={totalOf(sheet, month, lines)} />
              </td>
            </Fragment>
          ))}
          {loose.map((column) => (
            <ValueCell
              key={column.id}
              sheet={sheet}
              month={month}
              column={column}
              tint={group.tint}
            />
          ))}
          {ownerCells(sheet, month, columns)}
          <td className="subtotal num">
            <Variation value={variationOf(sheet, month, columns)} />
          </td>
          <td className="total-col num">
            <Amount cents={totalOf(sheet, month, columns)} />
          </td>
        </>
      )}
    />
    </div>
    </>
  );
}
