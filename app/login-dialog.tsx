"use client";

import { useState } from "react";
import { forget, hasVault, parseSheetFile, signIn, useSyncStatus } from "./finance/store";

/** Site en ligne : pas de serveur, le mot de passe chiffre les données du navigateur. */
const ONLINE = process.env.NEXT_PUBLIC_STORAGE === "browser";

export function LoginDialog() {
  const status = useSyncStatus();
  return status === "locked" ? <LoginForm /> : null;
}

function LoginForm() {
  const [creating, setCreating] = useState(() => ONLINE && !hasVault());
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    let imported = null;
    if (creating) {
      if (password !== repeat) return "Les deux mots de passe sont différents.";
      if (file) {
        imported = parseSheetFile(await file.text());
        if (!imported) return "Ce fichier n’est pas un sheet.json.";
      }
    }
    return signIn(password, imported);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-background/90 p-4 backdrop-blur"
    >
      <form
        className="card flex w-full max-w-sm flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          // En cas de succès la fenêtre disparaît d'elle-même.
          const message = await submit();
          setBusy(false);
          setError(message ?? "");
        }}
      >
        <h2 id="login-title" className="text-lg font-bold">
          {creating ? "Première visite" : "Connexion"}
        </h2>
        {creating && (
          <p className="text-muted">
            Choisissez un mot de passe. Vos données restent dans ce navigateur,
            chiffrées : rien n’est envoyé sur Internet.
          </p>
        )}
        <label className="flex flex-col gap-1">
          <span className="eyebrow">Mot de passe</span>
          <input
            className="control"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={creating ? 10 : undefined}
            autoFocus
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {creating && (
          <>
            <label className="flex flex-col gap-1">
              <span className="eyebrow">Encore une fois</span>
              <input
                className="control"
                type="password"
                autoComplete="new-password"
                required
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="eyebrow">Mon fichier sheet.json (facultatif)</span>
              <input
                className="control"
                type="file"
                accept=".json,application/json"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <span className="text-xs text-muted">
                Sur votre ordinateur : dossier data du projet.
              </span>
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-negative">
            {error}
          </p>
        )}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Vérification…" : creating ? "Créer" : "Se connecter"}
        </button>
        {ONLINE && !creating && (
          <button
            className="ghost text-xs"
            type="button"
            onClick={() => {
              if (!confirm("Effacer toutes les données de ce navigateur ?")) return;
              forget();
              setPassword("");
              setError("");
              setCreating(true);
            }}
          >
            Mot de passe oublié : tout effacer
          </button>
        )}
      </form>
    </div>
  );
}
