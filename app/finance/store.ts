import { useSyncExternalStore } from "react";
import { GROUPS, type GroupId } from "./groups";
import { isVault, newSecret, open, seal, unlock, type Secret } from "./vault";

/** Un compte. Sans `group`, il reste à classer (ancienne saisie). */
export type Column = {
  id: string;
  name: string;
  group?: GroupId;
  /** Part du Compte 1, de 0 à 100 ; le reste revient au Compte 2. */
  share?: number;
  /** Sous-groupe du compte, par exemple « PEA ». */
  sub?: string;
};

export type SubGroup = {
  id: string;
  group: GroupId;
  name: string;
  /** Part du Compte 1, commune à toutes les lignes du sous-groupe. */
  share?: number;
  collapsed?: boolean;
};

/** Revenu ou dépense constante ; ses montants sont dans `values`. */
export type BudgetLine = {
  /** Dépense payée une fois par an : le montant saisi compte pour 1/12 par mois. */
  yearly?: boolean;
  id: string;
  kind: "income" | "expense";
  name: string;
  /** Part du Compte 1, de 0 à 100. */
  share?: number;
};

/** Entrée ou sortie d'argent propre à un seul mois. */
export type Extra = BudgetLine & { month: number; amount: string };

export type Sheet = {
  /** Premier mois affiché, encodé en `année * 12 + mois` (mois de 0 à 11). */
  firstMonth: number;
  /** Nombre de mois consécutifs ; 0 tant qu'aucun mois de départ n'est choisi. */
  monthCount: number;
  columns: Column[];
  /** Noms des deux personnes ; vide tant qu'ils ne sont pas changés. */
  owners: string[];
  subgroups: SubGroup[];
  budget: BudgetLine[];
  extras: Extra[];
  /** Nom et état (réduit ou détaillé) de chaque groupe. */
  groups: Partial<Record<GroupId, { name?: string; collapsed?: boolean }>>;
  /** Valeurs saisies, indexées par `cellKey`. */
  values: Record<string, string>;
  /** Posé à l'affichage du bilan d'une personne (voir `viewSheet`), jamais enregistré. */
  viewer?: 0 | 1;
};

const STORAGE_KEY = "my-app-wealth:sheet";

const EMPTY_SHEET: Sheet = {
  firstMonth: 0,
  monthCount: 0,
  columns: [],
  owners: [],
  subgroups: [],
  budget: [],
  extras: [],
  groups: {},
  values: {},
};

// La clé dépend du mois réel et non du numéro de ligne : ajouter un mois
// au-dessus ne décale donc aucune valeur.
export const cellKey = (month: number, columnId: string) =>
  `${month}:${columnId}`;

type LegacyColumn = Column & { color?: string };
type LegacySheet = Omit<Sheet, "columns" | "groups"> & {
  columns: LegacyColumn[];
  groups?: Record<string, { name?: string; collapsed?: boolean }>;
};

/**
 * Convertit les anciens groupes de couleur. Le vert devient « Banques » ; les
 * autres sont reconnus à leur nom, sinon le compte reste à classer.
 */
function migrate(saved: LegacySheet): Sheet {
  const guess = (color: string): GroupId | undefined => {
    const name = saved.groups?.[color]?.name ?? "";
    if (/banque/i.test(name)) return "banques";
    if (/mobili|immo/i.test(name)) return "mobilier";
    if (/action|pea/i.test(name)) return "actions";
    return color === "green" ? "banques" : undefined;
  };
  return {
    ...saved,
    columns: saved.columns.map(({ color, ...column }) =>
      color ? { ...column, group: guess(color) } : column,
    ),
    groups: Object.fromEntries(
      GROUPS.flatMap(({ id }) =>
        saved.groups?.[id] ? [[id, saved.groups[id]]] : [],
      ),
    ),
  };
}

/*
 * La référence est le fichier tenu par `/api/sheet`. `localStorage` garde une
 * copie de secours, pour ne rien perdre si un enregistrement échoue.
 *
 * Sur le site statique (GitHub Pages) il n'y a pas de serveur : `localStorage`
 * est alors le seul stockage, chiffré avec le mot de passe (voir `vault.ts`).
 */
const BROWSER_ONLY = process.env.NEXT_PUBLIC_STORAGE === "browser";
const API = "/api/sheet";
/** Révision sur laquelle reposent des changements pas encore enregistrés. */
const PENDING_KEY = `${STORAGE_KEY}:pending`;
/** Dernière révision confirmée ; prévient aussi les autres onglets. */
const REVISION_KEY = `${STORAGE_KEY}:revision`;
const BACKUP_KEY = `${STORAGE_KEY}:backup`;

export type SyncStatus =
  | "loading"
  | "saving"
  | "saved"
  | "conflict"
  | "save-error"
  | "load-error"
  | "locked";

let cache: Sheet | null = null;
let status: SyncStatus = "loading";
let revision = 0;
let dirty = false;
let saving = false;
/** Site en ligne : clé du coffre, gardée en mémoire seulement. */
let secret: Secret | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

function setStatus(next: SyncStatus) {
  status = next;
  emit();
}

/** La copie de secours est un confort : son échec ne bloque rien. */
function local<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

const stored = () => local(() => localStorage.getItem(STORAGE_KEY));

const fromText = (text: string): Sheet =>
  migrate({ ...EMPTY_SHEET, ...JSON.parse(text) });

/** Vrai si un mot de passe a déjà été choisi dans ce navigateur. */
export const hasVault = () => isVault(stored() ?? "");

/** Lit un `sheet.json` choisi par l'utilisateur ; `null` s'il n'en est pas un. */
export function parseSheetFile(text: string): Sheet | null {
  try {
    const data = JSON.parse(text);
    const sheet = data?.sheet ?? data;
    const valid =
      typeof sheet?.firstMonth === "number" &&
      typeof sheet.monthCount === "number" &&
      Array.isArray(sheet.columns) &&
      typeof sheet.values === "object";
    return valid ? migrate({ ...EMPTY_SHEET, ...sheet, viewer: undefined }) : null;
  } catch {
    return null;
  }
}

/** Même format que `data/sheet.json`, qu'il peut donc remplacer. */
export const exportText = () =>
  JSON.stringify({ revision: 1, sheet: cache }, null, 2);

/** Efface les données de ce navigateur (mot de passe oublié). */
export function forget() {
  local(() => localStorage.removeItem(STORAGE_KEY));
}

/** Ouvre le coffre, ou le crée à la première visite. */
async function openVault(password: string, imported: Sheet | null) {
  const raw = stored();
  if (raw && isVault(raw)) {
    const opened = await unlock(password, raw);
    if (!opened) return "Mot de passe incorrect.";
    secret = opened.secret;
    cache = fromText(opened.text);
  } else {
    const sheet = imported ?? localSheet() ?? EMPTY_SHEET;
    const created = await newSecret(password);
    const sealed = await seal(created, JSON.stringify(sheet));
    const written = local(() => {
      localStorage.setItem(STORAGE_KEY, sealed);
      return true;
    });
    if (!written) return "Ce navigateur refuse d’enregistrer les données.";
    secret = created;
    cache = sheet;
  }
  dirty = false;
  setStatus("saved");
  return null;
}

const localSheet = () =>
  local(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? migrate({ ...EMPTY_SHEET, ...JSON.parse(raw) }) : null;
  });

/** Renvoie `false` si le navigateur refuse d'écrire. */
function mirror() {
  return (
    local(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
      return true;
    }) ?? false
  );
}

function confirmed(next: number) {
  revision = next;
  local(() => {
    localStorage.setItem(REVISION_KEY, String(next));
    if (!dirty) localStorage.removeItem(PENDING_KEY);
  });
}

/** Met de côté la copie locale avant de la remplacer par la version du fichier. */
function adopt(saved: { revision: number; sheet: LegacySheet }) {
  cache = migrate({ ...EMPTY_SHEET, ...saved.sheet });
  dirty = false;
  confirmed(saved.revision);
  mirror();
}

/**
 * Plus de session : on n'affiche rien. La copie du navigateur est effacée, sauf
 * s'il reste des changements que le serveur n'a pas reçus.
 */
function lock() {
  local(() => {
    if (!dirty && localStorage.getItem(PENDING_KEY) === null)
      localStorage.removeItem(STORAGE_KEY);
  });
  if (!dirty) cache = null;
  setStatus("locked");
}

/**
 * Renvoie un message d'erreur, ou `null` si la connexion a réussi. `imported`
 * ne sert qu'à la première visite du site en ligne.
 */
export async function signIn(password: string, imported: Sheet | null = null) {
  if (BROWSER_ONLY) return openVault(password, imported);
  try {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (response.status === 401) return "Mot de passe incorrect.";
    if (response.status === 503)
      return "Aucun mot de passe défini : lancez « npm run mot-de-passe » dans le terminal.";
    if (!response.ok) return `Connexion impossible (${response.status}).`;
  } catch {
    return "Le serveur ne répond pas.";
  }
  setStatus("loading");
  // Des changements attendaient la reconnexion : ils partent d'abord.
  if (dirty) await save();
  else await refresh();
  return null;
}

export async function signOut() {
  if (BROWSER_ONLY) {
    secret = null;
    cache = null;
    return setStatus("locked");
  }
  await fetch("/api/auth", { method: "DELETE" });
  lock();
}

export async function refresh() {
  if (dirty || saving) return;
  if (BROWSER_ONLY) {
    const text = secret && (await open(secret, stored() ?? ""));
    // Pas encore connecté, ou données effacées depuis un autre onglet.
    if (text === null) {
      secret = null;
      cache = null;
      return setStatus("locked");
    }
    if (dirty || saving) return;
    cache = fromText(text);
    setStatus("saved");
    return;
  }
  try {
    const response = await fetch(API, { cache: "no-store" });
    if (response.status === 401) return lock();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const saved = await response.json();
    // Une saisie faite pendant la lecture l'emporte.
    if (dirty || saving) return;

    const copy = localSheet();
    const pending = local(() => localStorage.getItem(PENDING_KEY));
    const neverSynced = local(() => localStorage.getItem(REVISION_KEY)) === null;
    const hasData = copy !== null && copy.monthCount > 0;

    // Fichier encore vide (première fois), ou changements restés en attente.
    if (hasData && (!saved.sheet || pending === String(saved.revision))) {
      cache = copy;
      revision = saved.revision;
      dirty = true;
      emit();
      void save();
      return;
    }
    if (hasData && (pending !== null || neverSynced))
      local(() => localStorage.setItem(BACKUP_KEY, JSON.stringify(copy)));

    if (saved.sheet) adopt(saved);
    else {
      cache = EMPTY_SHEET;
      revision = saved.revision;
    }
    setStatus("saved");
  } catch (error) {
    console.warn("Impossible de lire les données", error);
    if (!cache) setStatus("load-error");
  }
}

async function saveVault() {
  if (!secret) return;
  const current = secret;
  saving = true;
  setStatus("saving");
  let result: SyncStatus = "saved";
  try {
    while (dirty) {
      dirty = false;
      localStorage.setItem(STORAGE_KEY, await seal(current, JSON.stringify(cache)));
    }
  } catch (error) {
    console.warn("Impossible d'enregistrer le tableau", error);
    dirty = true;
    result = "save-error";
  }
  saving = false;
  setStatus(result);
}

/** Un seul envoi à la fois ; les saisies faites entre-temps partent ensuite. */
export async function save() {
  if (saving) return;
  if (BROWSER_ONLY) return saveVault();
  saving = true;
  setStatus("saving");
  let result: SyncStatus = "saved";
  try {
    while (dirty) {
      dirty = false;
      const body = JSON.stringify({ revision, sheet: cache });
      const response = await fetch(API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
        // Termine l'envoi si la page se ferme (limité à 64 Ko par le navigateur).
        keepalive: body.length < 30_000,
      });
      if (response.status === 409) {
        // Modifié ailleurs : on garde la version du fichier, et la nôtre à côté.
        local(() => localStorage.setItem(BACKUP_KEY, JSON.stringify(cache)));
        adopt(await response.json());
        result = "conflict";
      } else if (response.status === 401) {
        dirty = true;
        result = "locked";
        break;
      } else if (response.ok) {
        confirmed((await response.json()).revision);
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    }
  } catch (error) {
    console.warn("Impossible d'enregistrer le tableau", error);
    dirty = true;
    result = "save-error";
  }
  saving = false;
  setStatus(result);
}

export function updateSheet(change: (sheet: Sheet) => Sheet) {
  if (!cache) return;
  cache = change(cache);
  dirty = true;
  if (BROWSER_ONLY) {
    // Affichage immédiat : le chiffrement, lui, prend un instant.
    emit();
    void save();
    return;
  }
  local(() => {
    if (localStorage.getItem(PENDING_KEY) === null)
      localStorage.setItem(PENDING_KEY, String(revision));
  });
  mirror();
  emit();
  void save();
}

function onStorage(event: StorageEvent) {
  if (event.key === (BROWSER_ONLY ? STORAGE_KEY : REVISION_KEY))
    void refresh();
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (dirty || saving) event.preventDefault();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", onStorage);
    window.addEventListener("beforeunload", onBeforeUnload);
    void refresh();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener("focus", refresh);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("beforeunload", onBeforeUnload);
  };
}

/** Renvoie `null` tant que les données ne sont pas lues. */
export const useSheet = () =>
  useSyncExternalStore(
    subscribe,
    () => (status === "locked" ? null : cache),
    () => null,
  );

export const useSyncStatus = () =>
  useSyncExternalStore(
    subscribe,
    () => status,
    () => "loading" as const,
  );
