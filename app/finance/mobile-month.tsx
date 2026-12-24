"use client";

/*
 * Sur téléphone, un tableau de mois × comptes ne tient pas : on montre un seul
 * mois à la fois, un compte par ligne.
 */
import { addAccount, addMonthAbove, addMonthBelow, lastAddedId, moveAccount, removeAccount, removeMonth, renameAccount, setShare, setValue, updateSubGroup } from "./actions";
import { parseAmount } from "./amounts";
import { Amount } from "./figures";
import { columnsOf, GROUPS, groupName, linesOf, looseOf, subGroupsOf, type Group, type GroupId } from "./groups";
import { MonthSelect, setMonth, useMonth } from "./month";
import { currentMonth, monthLabel } from "./months";
import { OwnerControl } from "./owner-control";
import { ownedBy, OWNERS, ownerName, shareOf } from "./owners";
import { cellKey, type Column, type Sheet } from "./store";
import { totalOf } from "./totals";
import { percentFor } from "./view";

/** Passer d'un mois à l'autre, en ajouter au début ou à la fin. */
export function MonthNav({ sheet }: { sheet: Sheet }) {
  const month = useMonth();
  const first = month === sheet.firstMonth;
  const last = month === sheet.firstMonth + sheet.monthCount - 1;
  const editable = sheet.viewer === undefined;

  const step = (offset: -1 | 1) => {
    if (offset === -1 && first) addMonthAbove();
    if (offset === 1 && last) addMonthBelow();
    setMonth(month + offset);
  };
  const arrow = (offset: -1 | 1, atEnd: boolean) => (
    <button
      className="ghost min-w-11 text-base"
      type="button"
      disabled={atEnd && !editable}
      aria-label={`${atEnd ? "Ajouter" : "Afficher"} ${monthLabel(month + offset)}`}
      onClick={() => step(offset)}
    >
      {atEnd && editable ? "+" : offset === -1 ? "‹" : "›"}
    </button>
  );

  return (
    <div className="mb-3">
      <div className="flex items-center gap-2">
        {arrow(-1, first)}
        <MonthSelect sheet={sheet} className="min-w-0 flex-1" />
        {arrow(1, last)}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{month === currentMonth() ? "● Mois en cours" : ""}</span>
        {editable && (first || last) && (
          <button
            className="cursor-pointer py-1 hover:text-negative"
            type="button"
            onClick={() => removeMonth(sheet, month)}
          >
            Supprimer ce mois
          </button>
        )}
      </div>
    </div>
  );
}

function AccountRow({ sheet, column }: { sheet: Sheet; column: Column }) {
  const month = useMonth();
  const key = cellKey(month, column.id);
  const value = sheet.values[key] ?? "";
  const amount = parseAmount(value);
  const { group, sub } = column;
  const share = shareOf(sheet, column);
  const name = column.name || "sans nom";
  const subs = group ? subGroupsOf(sheet, group) : [];

  if (sheet.viewer !== undefined)
    return (
      <li className="flex items-center justify-between gap-3 border-b border-line py-2">
        <span className="min-w-0 truncate">
          {column.name || "Sans nom"}
          {share > 0 && share < 100 && (
            <span className="ml-2 text-xs text-muted">{percentFor(share, sheet.viewer)} %</span>
          )}
        </span>
        <span className="num">
          {value && <Amount cents={totalOf(sheet, month, [column])} />}
        </span>
      </li>
    );

  return (
    <li className="border-b border-line py-1.5">
      <div className="flex items-center gap-2">
        <input
          className="min-w-0 flex-1 bg-transparent py-2"
          aria-label="Nom du compte"
          placeholder={sub ? "Nintendo…" : "Nom du compte"}
          autoFocus={column.id === lastAddedId}
          value={column.name}
          onChange={(event) => renameAccount(column.id, event.target.value)}
        />
        <input
          className="control num w-32 text-right"
          inputMode="decimal"
          aria-label={`${column.name || "Sans nom"}, ${monthLabel(month)}`}
          aria-invalid={amount === null}
          placeholder="0,00"
          value={value}
          onChange={(event) => setValue(key, event.target.value)}
        />
      </div>
      <details>
        <summary className="cursor-pointer py-1 text-xs text-muted">
          {share >= 100 ? ownerName(sheet, 0) : share <= 0 ? ownerName(sheet, 1) : "Partagé"} · réglages
        </summary>
        <div className="flex flex-col gap-2 py-2">
          {!sub && (
            <OwnerControl
              sheet={sheet}
              name={column.name}
              share={share}
              onChange={(next) => setShare(column.id, next)}
            />
          )}
          {!group && (
            <select
              className="control"
              aria-label={`Classer le compte ${name}`}
              value=""
              onChange={(event) => moveAccount(column.id, { group: event.target.value as GroupId })}
            >
              <option value="" disabled>Classer dans…</option>
              {GROUPS.map(({ id }) => (
                <option key={id} value={id}>{groupName(sheet, id)}</option>
              ))}
            </select>
          )}
          {group && !sub && subs.length > 0 && (
            <select
              className="control"
              aria-label={`Ranger ${name} dans un sous-groupe`}
              value=""
              onChange={(event) => moveAccount(column.id, { group, sub: event.target.value })}
            >
              <option value="" disabled>Ranger dans…</option>
              {subs.map((s) => (
                <option key={s.id} value={s.id}>{s.name || "Sans nom"}</option>
              ))}
            </select>
          )}
          {/* Le clavier numérique du téléphone n'a pas toujours le signe moins. */}
          <div className="flex gap-2">
            <button
              className="ghost"
              type="button"
              disabled={value.trim() === ""}
              onClick={() =>
                setValue(key, value.trim().startsWith("-") ? value.trim().slice(1) : `-${value.trim()}`)
              }
            >
              ± Montant négatif
            </button>
            <button className="ghost" type="button" onClick={() => removeAccount(sheet, column)}>
              Supprimer le compte
            </button>
          </div>
        </div>
      </details>
    </li>
  );
}

function GroupBlock({ sheet, group }: { sheet: Sheet; group: Group }) {
  const month = useMonth();
  const columns = columnsOf(sheet, group.id);
  const editable = sheet.viewer === undefined;

  return (
    <section className="mb-5">
      <div className={`flex items-center gap-2 rounded-md px-3 py-2 ${group.tint}`}>
        <span className={`size-2.25 shrink-0 rounded-xs ${group.dot}`} />
        <h3 className="flex-1 font-bold">{groupName(sheet, group.id)}</h3>
        <span className="num font-bold">
          <Amount cents={totalOf(sheet, month, columns)} />
        </span>
      </div>
      {subGroupsOf(sheet, group.id).map((sub) => (
        <div key={sub.id} className="mt-2 border-l-2 border-line pl-3">
          <div className="flex items-center justify-between gap-2">
            <input
              className="min-w-0 flex-1 bg-transparent py-2 font-semibold"
              aria-label="Nom du sous-groupe"
              placeholder="PEA, compte-titres…"
              readOnly={!editable}
              value={sub.name}
              onChange={(event) => updateSubGroup(sub.id, { name: event.target.value })}
            />
            <span className="num font-semibold">
              <Amount cents={totalOf(sheet, month, linesOf(sheet, sub.id))} />
            </span>
          </div>
          <ul>
            {linesOf(sheet, sub.id).map((column) => (
              <AccountRow key={column.id} sheet={sheet} column={column} />
            ))}
          </ul>
          {editable && (
            <>
              <button className="ghost mt-1" type="button" onClick={() => addAccount(group.id, sub.id)}>
                + Ligne
              </button>
              <div className="pt-1">
                <span className="eyebrow px-2">Propriétaire de ce sous-groupe</span>
                <OwnerControl
                  sheet={sheet}
                  name={sub.name}
                  share={sub.share ?? 100}
                  onChange={(share) => updateSubGroup(sub.id, { share })}
                />
              </div>
            </>
          )}
        </div>
      ))}
      <ul>
        {looseOf(sheet, group.id).map((column) => (
          <AccountRow key={column.id} sheet={sheet} column={column} />
        ))}
      </ul>
      {editable && (
        <button className="ghost mt-2" type="button" onClick={() => addAccount(group.id)}>
          + Ajouter un compte
        </button>
      )}
    </section>
  );
}

/** Le mois affiché, pour les groupes demandés. */
export function MobileMonth({ sheet, groups = GROUPS }: { sheet: Sheet; groups?: readonly Group[] }) {
  const month = useMonth();
  const all = groups === GROUPS;
  const columns = all ? sheet.columns : groups.flatMap((group) => columnsOf(sheet, group.id));
  const unsorted = all ? columnsOf(sheet, undefined) : [];

  return (
    <div className="md:hidden">
      <MonthNav sheet={sheet} />
      {groups.map((group) => (
        <GroupBlock key={group.id} sheet={sheet} group={group} />
      ))}
      {unsorted.length > 0 && (
        <section className="mb-5">
          <h3 className="eyebrow">À classer</h3>
          <ul>
            {unsorted.map((column) => (
              <AccountRow key={column.id} sheet={sheet} column={column} />
            ))}
          </ul>
        </section>
      )}
      <div className="border-t-2 border-line pt-2">
        <p className="flex justify-between text-base font-bold">
          Total
          <span className="num">
            <Amount cents={totalOf(sheet, month, columns)} />
          </span>
        </p>
        {sheet.viewer === undefined &&
          OWNERS.map((owner) => (
            <p key={owner} className="flex justify-between text-muted">
              dont {ownerName(sheet, owner)}
              <span className="num">
                <Amount cents={ownedBy(sheet, month, columns, owner)} />
              </span>
            </p>
          ))}
      </div>
    </div>
  );
}
