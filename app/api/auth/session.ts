import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { PASSWORD_HASH } from "./password";

const COOKIE = "session";

export const passwordHash = () => process.env.PASSWORD_HASH ?? PASSWORD_HASH;

// En mémoire : redémarrer le serveur déconnecte. `globalThis` les partage entre
// les routes. Chaque session est liée au mot de passe qui l'a ouverte.
const sessions: Map<string, string> = ((
  globalThis as { sessions?: Map<string, string> }
).sessions ??= new Map());

function matches(password: string) {
  const [salt, expected] = passwordHash().split(":");
  if (!salt || !expected) return Promise.resolve(false);
  return new Promise<boolean>((resolve, reject) =>
    scrypt(password, Buffer.from(salt, "hex"), 64, (error, key) => {
      if (error) reject(error);
      else resolve(timingSafeEqual(key, Buffer.from(expected, "hex")));
    }),
  );
}

// Les essais passent un à un, et un échec coûte une seconde.
let queue: Promise<unknown> = Promise.resolve();

/** Renvoie l'en-tête `Set-Cookie` d'une nouvelle session, ou `null`. */
export function login(password: string) {
  const attempt = queue.then(async () => {
    if (!(await matches(password))) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return null;
    }
    const token = randomBytes(32).toString("hex");
    sessions.set(token, passwordHash());
    // Sans durée : le cookie disparaît à la fermeture du navigateur.
    return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict`;
  });
  queue = attempt.catch(() => {});
  return attempt;
}

const tokenOf = (request: Request) =>
  request.headers.get("cookie")?.match(/(?:^|;\s*)session=([0-9a-f]+)/)?.[1] ?? "";

export const isLoggedIn = (request: Request) =>
  sessions.get(tokenOf(request)) === passwordHash() && passwordHash() !== "";

export function logout(request: Request) {
  sessions.delete(tokenOf(request));
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}
