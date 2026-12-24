/*
 * Coffre du site en ligne : les données gardées dans le navigateur sont chiffrées
 * (AES-GCM) avec une clé tirée du mot de passe (PBKDF2). Le mot de passe n'est
 * enregistré nulle part : sans lui, le contenu est illisible.
 */
export type Secret = { key: CryptoKey; salt: string };

type Vault = { v: 1; salt: string; iv: string; data: string };

const encode = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));

const decode = (text: string) =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

function parse(raw: string): Vault | null {
  try {
    const vault = JSON.parse(raw);
    return vault?.v === 1 && vault.salt && vault.iv && vault.data ? vault : null;
  } catch {
    return null;
  }
}

export const isVault = (raw: string) => parse(raw) !== null;

export async function newSecret(
  password: string,
  salt = encode(crypto.getRandomValues(new Uint8Array(16))),
): Promise<Secret> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations: 600_000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}

export async function seal({ key, salt }: Secret, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(text),
  );
  const vault: Vault = { v: 1, salt, iv: encode(iv), data: encode(new Uint8Array(data)) };
  return JSON.stringify(vault);
}

/** `null` si la clé n'est pas la bonne ou si le contenu est abîmé. */
export async function open({ key, salt }: Secret, raw: string) {
  const vault = parse(raw);
  if (!vault || vault.salt !== salt) return null;
  try {
    const data = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(vault.iv) },
      key,
      decode(vault.data),
    );
    return new TextDecoder().decode(data);
  } catch {
    return null;
  }
}

export async function unlock(password: string, raw: string) {
  const vault = parse(raw);
  if (!vault) return null;
  const secret = await newSecret(password, vault.salt);
  const text = await open(secret, raw);
  return text === null ? null : { secret, text };
}
