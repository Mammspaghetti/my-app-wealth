"use client";

import { useState } from "react";
import { signIn, useSyncStatus } from "./finance/store";

export function LoginDialog() {
  const status = useSyncStatus();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (status !== "locked") return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4 backdrop-blur"
    >
      <form
        className="card flex w-full max-w-sm flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          const message = await signIn(password);
          setBusy(false);
          setError(message ?? "");
          if (!message) setPassword("");
        }}
      >
        <h2 id="login-title" className="text-lg font-bold">
          Connexion
        </h2>
        <label className="flex flex-col gap-1">
          <span className="eyebrow">Mot de passe</span>
          <input
            className="control"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-negative">
            {error}
          </p>
        )}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Vérification…" : "Se connecter"}
        </button>
      </form>
    </div>
  );
}
