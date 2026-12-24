// Demande un mot de passe et écrit son empreinte scrypt dans le code.
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const FILE = process.env.PASSWORD_FILE ?? "app/api/auth/password.ts";
const MIN_LENGTH = 10;

/** Lit une ligne sans l'afficher. */
function ask(question) {
  process.stdout.write(question);
  return new Promise((resolve) => {
    let text = "";
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\u0003") process.exit(1); // Ctrl+C
        if (char === "\r" || char === "\n") {
          process.stdin.off("data", onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write("\n");
          return resolve(text);
        }
        text = char === "\b" || char === "\u007f" ? text.slice(0, -1) : text + char;
      }
    };
    process.stdin.on("data", onData);
  });
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

let password;
if (process.stdin.isTTY) {
  password = await ask(`Nouveau mot de passe (${MIN_LENGTH} caractères minimum) : `);
  if ((await ask("Encore une fois : ")) !== password) fail("Les deux saisies diffèrent.");
} else {
  password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
}
if (password.length < MIN_LENGTH) fail(`Trop court : ${MIN_LENGTH} caractères minimum.`);

const salt = randomBytes(16);
const hash = `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
const source = readFileSync(FILE, "utf8").replace(
  /PASSWORD_HASH = "[^"]*"/,
  `PASSWORD_HASH = "${hash}"`,
);
writeFileSync(FILE, source);
console.log(`Mot de passe enregistré dans ${FILE}.`);
