"use client";

import { exportText, parseSheetFile, updateSheet } from "./finance/store";

/** Site en ligne : reprendre un `sheet.json`, ou le récupérer. */
export function FileActions() {
  async function importFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Permet de rechoisir le même fichier ensuite.
    const sheet = file ? parseSheetFile(await file.text()) : null;
    input.value = "";
    if (!file) return;
    if (!sheet) return alert("Ce fichier n’est pas un sheet.json.");
    if (confirm("Remplacer les données affichées par celles de ce fichier ?"))
      updateSheet(() => sheet);
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob([exportText()], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sheet.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <label className="ghost inline-flex cursor-pointer items-center py-0.5 text-xs focus-within:outline-2">
        Importer
        <input
          className="sr-only"
          type="file"
          accept=".json,application/json"
          onChange={(event) => void importFile(event.target)}
        />
      </label>
      <button className="ghost py-0.5 text-xs" type="button" onClick={download}>
        Exporter
      </button>
    </>
  );
}
