import { read, write } from "./storage";

// Pas de mot de passe : l'API ne répond qu'à l'ordinateur lui-même. Vérifier
// `Host` bloque aussi un site web qui ferait pointer son domaine vers 127.0.0.1.
function isLocal(request: Request) {
  const host = request.headers.get("host")?.replace(/:\d+$/, "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

const forbidden = () => new Response("Accès local uniquement", { status: 403 });

export async function GET(request: Request) {
  if (!isLocal(request)) return forbidden();
  return Response.json(await read());
}

export async function PUT(request: Request) {
  if (!isLocal(request)) return forbidden();
  // Impose une requête CORS préalable à tout autre site.
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response("JSON attendu", { status: 415 });

  const body = await request.json().catch(() => null);
  const sheet = body?.sheet;
  if (
    !Number.isInteger(body?.revision) ||
    !Array.isArray(sheet?.columns) ||
    !Number.isInteger(sheet?.monthCount) ||
    typeof sheet?.values !== "object"
  )
    return new Response("Tableau invalide", { status: 400 });

  const { conflict, saved } = await write(body.revision, sheet);
  return Response.json(saved, { status: conflict ? 409 : 200 });
}
