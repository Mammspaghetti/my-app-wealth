/*
 * L'API ne répond qu'à l'ordinateur lui-même. Vérifier `Host` bloque aussi un
 * site web qui ferait pointer son domaine vers 127.0.0.1.
 */
export function isLocal(request: Request) {
  const host = request.headers.get("host")?.replace(/:\d+$/, "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

/** Impose une requête CORS préalable à tout autre site. */
export const isJson = (request: Request) =>
  request.headers.get("content-type")?.startsWith("application/json") ?? false;

export const forbidden = () => new Response("Accès local uniquement", { status: 403 });
