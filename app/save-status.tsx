"use client";

import { FileActions } from "./file-actions";
import { save, signOut, useSyncStatus } from "./finance/store";

const LABELS = {
  loading: "",
  saving: "Enregistrement…",
  saved:
    process.env.NEXT_PUBLIC_STORAGE === "browser"
      ? "✓ Enregistré dans ce navigateur"
      : "✓ Enregistré",
  conflict: "Modifié ailleurs : dernière version rechargée, ressaisissez votre changement",
  "save-error": "Non enregistré",
  "load-error": "",
  locked: "",
};

export function SaveStatus() {
  const status = useSyncStatus();
  const failed = status === "save-error";

  return (
    <p
      role="status"
      className={`ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 text-xs ${failed || status === "conflict" ? "text-negative" : "text-muted"}`}
    >
      {/* Sur téléphone, la place est aux boutons. */}
      <span className={status === "saved" && process.env.NEXT_PUBLIC_STORAGE === "browser" ? "max-md:sr-only" : ""}>
        {LABELS[status]}
      </span>
      {failed && (
        <button className="ghost py-0.5 text-xs" type="button" onClick={() => void save()}>
          Réessayer
        </button>
      )}
      {status === "saved" && (
        <>
          {process.env.NEXT_PUBLIC_STORAGE === "browser" && <FileActions />}
          <button className="ghost py-0.5 text-xs" type="button" onClick={() => void signOut()}>
            Se déconnecter
          </button>
        </>
      )}
    </p>
  );
}
