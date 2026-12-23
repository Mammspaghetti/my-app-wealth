"use client";

import { useState, type DragEvent } from "react";
import { addAccount, lastAddedId, moveAccount, removeSubGroup, renameAccount, setShare, updateGroup, updateSubGroup } from "./actions";
import { GROUPS, groupName, linesOf, subGroupsOf, type Group, type GroupId } from "./groups";
import { OwnerControl } from "./owner-control";
import { shareOf } from "./owners";
import { percentFor } from "./view";
import type { Column, Sheet, SubGroup } from "./store";

// Type propre aux comptes : glisser du texte sur un en-tête reste sans effet.
const DRAG_TYPE = "application/x-finance-column";

/** Rend un en-tête capable de recevoir un compte glissé. */
function useDropTarget(onDrop: (id: string) => void) {
  const [isOver, setIsOver] = useState(false);

  return {
    outline: isOver ? "outline-2 -outline-offset-2 outline-accent" : "",
    dropProps: {
      onDragOver(event: DragEvent) {
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        setIsOver(true);
      },
      onDragLeave(event: DragEvent) {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setIsOver(false);
      },
      onDrop(event: DragEvent) {
        setIsOver(false);
        const id = event.dataTransfer.getData(DRAG_TYPE);
        if (!id) return;
        event.preventDefault();
        onDrop(id);
      },
    },
  };
}

/** En lecture seule : la part détenue, si le compte n'est pas à la personne seule. */
function SharedTag({ sheet, share }: { sheet: Sheet; share: number }) {
  if (sheet.viewer === undefined || share <= 0 || share >= 100) return null;
  return (
    <span className="block text-xs font-normal text-muted">
      Partagé · {percentFor(share, sheet.viewer)} %
    </span>
  );
}

export function AccountHeader({
  sheet,
  column,
  rowSpan,
  onRemove,
}: {
  sheet: Sheet;
  column: Column;
  rowSpan?: number;
  onRemove: () => void;
}) {
  const { group, sub } = column;
  const { outline, dropProps } = useDropTarget((id) => {
    if (group) moveAccount(id, { group, sub }, column.id);
  });
  const name = column.name || "sans nom";
  const subGroups = group ? subGroupsOf(sheet, group) : [];

  /** Échange avec le voisin du même groupe et du même sous-groupe. */
  function step(offset: -1 | 1) {
    if (!group) return;
    const siblings = sheet.columns.filter(
      (c) => c.group === group && c.sub === sub,
    );
    const target = siblings[siblings.indexOf(column) + offset];
    if (target) moveAccount(column.id, { group, sub }, target.id);
  }

  if (sheet.viewer !== undefined)
    return (
      <th
        rowSpan={rowSpan}
        className={`px-3 py-2 text-left ${GROUPS.find(({ id }) => id === group)?.tint ?? ""}`}
      >
        {column.name || "Sans nom"}
        {!sub && <SharedTag sheet={sheet} share={shareOf(sheet, column)} />}
      </th>
    );

  return (
    <th
      rowSpan={rowSpan}
      className={`p-0 ${GROUPS.find(({ id }) => id === group)?.tint ?? ""} ${outline}`}
      {...dropProps}
    >
      <div className="flex items-center">
        <button
          className="cursor-grab px-2 py-2 text-muted hover:text-foreground"
          type="button"
          draggable
          aria-label={`Déplacer le compte ${name} (flèches gauche et droite)`}
          title="Glisser pour déplacer, y compris vers un autre groupe"
          onDragStart={(event) => {
            event.dataTransfer.setData(DRAG_TYPE, column.id);
            event.dataTransfer.effectAllowed = "move";
            const header = event.currentTarget.closest("th");
            if (header) event.dataTransfer.setDragImage(header, 10, 10);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
          }}
        >
          ⠿
        </button>
        <input
          className="w-28 min-w-0 flex-1 bg-transparent py-2 font-semibold"
          aria-label="Nom du compte"
          placeholder={sub ? "Nintendo…" : "Nom du compte"}
          autoFocus={column.id === lastAddedId}
          value={column.name}
          onChange={(event) => renameAccount(column.id, event.target.value)}
        />
        <button
          className="cursor-pointer px-2 text-muted hover:text-negative"
          type="button"
          aria-label={`Supprimer le compte ${name}`}
          title="Supprimer le compte"
          onClick={onRemove}
        >
          ×
        </button>
      </div>
      {/* Dans un sous-groupe, le propriétaire se règle sur celui-ci. */}
      {!sub && (
        <OwnerControl
          sheet={sheet}
          name={column.name}
          share={shareOf(sheet, column)}
          onChange={(share) => setShare(column.id, share)}
        />
      )}
      {group && !sub && subGroups.length > 0 && (
        <div className="px-2 pb-2">
          <select
            className="control w-full py-0.5 text-xs font-normal"
            aria-label={`Ranger ${name} dans un sous-groupe`}
            value=""
            onChange={(event) =>
              moveAccount(column.id, { group, sub: event.target.value })
            }
          >
            <option value="" disabled>
              Ranger dans…
            </option>
            {subGroups.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name || "Sans nom"}
              </option>
            ))}
          </select>
        </div>
      )}
      {!group && (
        <select
          className="control mx-2 mb-2 text-xs font-normal"
          aria-label={`Classer le compte ${name}`}
          value=""
          onChange={(event) =>
            moveAccount(column.id, { group: event.target.value as GroupId })
          }
        >
          <option value="" disabled>
            Classer dans…
          </option>
          {GROUPS.map(({ id }) => (
            <option key={id} value={id}>
              {groupName(sheet, id)}
            </option>
          ))}
        </select>
      )}
    </th>
  );
}

export function SubGroupHeader({
  sheet,
  sub,
  tint,
  colSpan,
  rowSpan,
}: {
  sheet: Sheet;
  sub: SubGroup;
  tint: string;
  colSpan: number;
  rowSpan: number;
}) {
  const { outline, dropProps } = useDropTarget((id) =>
    moveAccount(id, { group: sub.group, sub: sub.id }),
  );
  const name = sub.name || "sans nom";

  if (sheet.viewer !== undefined)
    return (
      <th colSpan={colSpan} rowSpan={rowSpan} className={`px-3 py-2 text-left ${tint}`}>
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold">{sub.name || "Sans nom"}</span>
          {linesOf(sheet, sub.id).length > 0 && (
            <button
              className="cursor-pointer text-xs font-medium text-muted hover:text-foreground"
              type="button"
              aria-expanded={!sub.collapsed}
              onClick={() => updateSubGroup(sub.id, { collapsed: !sub.collapsed })}
            >
              {sub.collapsed ? "▸ Détails" : "◂ Fermer"}
            </button>
          )}
        </div>
        <SharedTag sheet={sheet} share={sub.share ?? 100} />
      </th>
    );

  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      className={`p-0 ${tint} ${outline}`}
      {...dropProps}
    >
      <div className="flex items-center gap-2 px-3 pt-1">
        <input
          className="w-32 bg-transparent py-1 text-sm font-bold"
          aria-label="Nom du sous-groupe"
          placeholder="PEA, compte-titres…"
          autoFocus={sub.id === lastAddedId}
          value={sub.name}
          onChange={(event) =>
            updateSubGroup(sub.id, { name: event.target.value })
          }
        />
        <button
          className="ghost py-0.5 text-xs whitespace-nowrap"
          type="button"
          onClick={() => addAccount(sub.group, sub.id)}
        >
          + Ligne
        </button>
        {linesOf(sheet, sub.id).length > 0 && (
          <button
            className="cursor-pointer text-xs font-medium whitespace-nowrap text-muted hover:text-foreground"
            type="button"
            aria-expanded={!sub.collapsed}
            onClick={() =>
              updateSubGroup(sub.id, { collapsed: !sub.collapsed })
            }
          >
            {sub.collapsed ? "▸ Détails" : "◂ Fermer"}
          </button>
        )}
        <button
          className="cursor-pointer px-1 text-muted hover:text-negative"
          type="button"
          aria-label={`Retirer le sous-groupe ${name}`}
          title="Retirer le sous-groupe (ses lignes sont conservées)"
          onClick={() => removeSubGroup(sub.id)}
        >
          ×
        </button>
      </div>
      <div className="max-w-56">
        <OwnerControl
          sheet={sheet}
          name={sub.name}
          share={sub.share ?? 100}
          onChange={(share) => updateSubGroup(sub.id, { share })}
        />
      </div>
    </th>
  );
}

export function GroupHeader({
  sheet,
  group,
  collapsed,
  colSpan,
  rowSpan,
}: {
  sheet: Sheet;
  group: Group;
  collapsed: boolean;
  colSpan: number;
  rowSpan: number;
}) {
  const { outline, dropProps } = useDropTarget((id) =>
    moveAccount(id, { group: group.id }),
  );

  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      className={`p-0 ${group.tint} ${outline}`}
      {...dropProps}
    >
      <div className="flex items-center gap-2 px-3 py-1">
        <span className={`size-2.25 shrink-0 rounded-xs ${group.dot}`} />
        <input
          readOnly={sheet.viewer !== undefined}
          className="w-24 bg-transparent py-1 text-sm font-bold"
          aria-label={`Nom du groupe ${group.name}`}
          placeholder={group.name}
          value={sheet.groups[group.id]?.name ?? group.name}
          onChange={(event) =>
            updateGroup(group.id, { name: event.target.value })
          }
        />
        {sheet.viewer === undefined && (
          <button
            className="ghost py-0.5 text-xs whitespace-nowrap"
            type="button"
            onClick={() => addAccount(group.id)}
          >
            + Ajouter
          </button>
        )}
        <button
          className="cursor-pointer text-xs font-medium whitespace-nowrap text-muted hover:text-foreground"
          type="button"
          aria-expanded={!collapsed}
          onClick={() => updateGroup(group.id, { collapsed: !collapsed })}
        >
          {collapsed ? "▸ Détails" : "◂ Fermer"}
        </button>
      </div>
    </th>
  );
}
