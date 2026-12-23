import type { Sheet } from "./store";

/** Les trois familles de patrimoine, dans leur ordre d'affichage. */
export const GROUPS = [
  { id: "banques", name: "Banques", hint: "Livret A, compte courant…", dot: "bg-group-banques", tint: "bg-group-banques/8", fill: "fill-group-banques" },
  { id: "mobilier", name: "Mobilier", hint: "Voiture, bien immobilier…", dot: "bg-group-mobilier", tint: "bg-group-mobilier/8", fill: "fill-group-mobilier" },
  { id: "actions", name: "Actions", hint: "PEA, PEE…", dot: "bg-group-actions", tint: "bg-group-actions/8", fill: "fill-group-actions" },
] as const;

export type Group = (typeof GROUPS)[number];
export type GroupId = Group["id"];

export const groupOf = (id: GroupId) => GROUPS.find((group) => group.id === id)!;

export const groupName = (sheet: Sheet, id: GroupId) =>
  sheet.groups[id]?.name?.trim() || groupOf(id).name;

export const columnsOf = (sheet: Sheet, id: GroupId | undefined) =>
  sheet.columns.filter((column) => column.group === id);

export const subGroupsOf = (sheet: Sheet, id: GroupId) =>
  sheet.subgroups.filter((sub) => sub.group === id);

export const linesOf = (sheet: Sheet, subId: string) =>
  sheet.columns.filter((column) => column.sub === subId);

/** Les comptes d'un groupe qui ne sont dans aucun sous-groupe. */
export const looseOf = (sheet: Sheet, id: GroupId) =>
  columnsOf(sheet, id).filter((column) => !column.sub);

/**
 * Range `id` dans `place`, à la position de `targetId` ou à la fin. En quittant
 * un sous-groupe, le compte garde le propriétaire qu'il y avait.
 */
export function moveColumn(
  sheet: Sheet,
  id: string,
  place: { group: GroupId; sub?: string },
  targetId?: string,
) {
  const from = sheet.columns.findIndex((column) => column.id === id);
  if (from === -1 || id === targetId) return sheet.columns;
  const to = sheet.columns.findIndex((column) => column.id === targetId);
  const next = [...sheet.columns];
  const [moved] = next.splice(from, 1);
  const left = sheet.subgroups.find((sub) => sub.id === moved.sub);
  next.splice(to === -1 ? next.length : to, 0, {
    ...moved,
    group: place.group,
    sub: place.sub,
    share: left && left.id !== place.sub ? left.share : moved.share,
  });
  return next;
}
