import { isLoggedIn } from "../auth/session";
import { forbidden, isJson, isLocal } from "../security";
import { read, write } from "./storage";

const unauthorized = () => new Response("Connexion requise", { status: 401 });

export async function GET(request: Request) {
  if (!isLocal(request)) return forbidden();
  if (!isLoggedIn(request)) return unauthorized();
  return Response.json(await read());
}

export async function PUT(request: Request) {
  if (!isLocal(request)) return forbidden();
  if (!isLoggedIn(request)) return unauthorized();
  if (!isJson(request)) return new Response("JSON attendu", { status: 415 });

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
