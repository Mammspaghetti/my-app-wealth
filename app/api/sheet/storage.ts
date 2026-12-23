import { constants } from "node:fs";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type Saved = { revision: number; sheet: object | null };

const directory = () =>
  process.env.DATA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "data");
const file = () => path.join(directory(), "sheet.json");

export async function read(): Promise<Saved> {
  try {
    return JSON.parse(await readFile(file(), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return { revision: 0, sheet: null };
    // Fichier illisible : surtout ne pas le prendre pour un tableau vide.
    throw error;
  }
}

// Les écritures passent une à une.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Enregistre `sheet` si personne n'a écrit depuis la révision `base`. Sinon
 * renvoie `conflict` avec la version en place.
 */
export function write(base: number, sheet: object) {
  const result = queue.then(async () => {
    const current = await read();
    if (current.revision !== base) return { conflict: true, saved: current };

    const saved: Saved = { revision: base + 1, sheet };
    const backups = path.join(directory(), "backups");
    await mkdir(backups, { recursive: true });
    // Une copie par jour, prise avant la première modification de la journée.
    const day = new Date().toISOString().slice(0, 10);
    await copyFile(
      file(),
      path.join(backups, `sheet-${day}.json`),
      constants.COPYFILE_EXCL,
    ).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "EEXIST" && error.code !== "ENOENT") throw error;
    });
    // Écriture à côté puis renommage : jamais de fichier à moitié écrit.
    await writeFile(`${file()}.tmp`, JSON.stringify(saved, null, 2));
    await rename(`${file()}.tmp`, file());
    return { conflict: false, saved };
  });
  queue = result.catch(() => {});
  return result;
}
