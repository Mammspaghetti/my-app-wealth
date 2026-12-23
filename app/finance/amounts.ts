/**
 * Lit un montant saisi à la française : « 1 500,50 € », « -200 », « 1.500,50 ».
 * Renvoie `0` pour une case vide et `null` si le texte n'est pas un montant.
 */
export function parseAmount(text: string): number | null {
  let cleaned = text.replace(/[\s€]/g, "");
  if (cleaned === "") return 0;
  if (cleaned.includes(",")) cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned) ? Number(cleaned) : null;
}

const amountFormat = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Les sommes se font en centimes pour éviter les erreurs d'arrondi (0,1 + 0,2).
export const sumCents = (texts: string[]) =>
  texts.reduce(
    (total, text) => total + Math.round((parseAmount(text) ?? 0) * 100),
    0,
  );

export const formatCents = (cents: number) => amountFormat.format(cents / 100);
