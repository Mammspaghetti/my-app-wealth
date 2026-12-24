import { forbidden, isJson, isLocal } from "../security";
import { login, logout, passwordHash } from "./session";

export async function POST(request: Request) {
  if (!isLocal(request) || !isJson(request)) return forbidden();
  if (!passwordHash())
    return new Response("Aucun mot de passe défini", { status: 503 });

  const body = await request.json().catch(() => null);
  if (typeof body?.password !== "string" || body.password.length > 200)
    return new Response("Mot de passe attendu", { status: 400 });

  const cookie = await login(body.password);
  if (!cookie) return new Response("Mot de passe incorrect", { status: 401 });
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookie } });
}

export function DELETE(request: Request) {
  if (!isLocal(request)) return forbidden();
  return new Response(null, { status: 204, headers: { "Set-Cookie": logout(request) } });
}
