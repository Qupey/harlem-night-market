// Name search used across the admin: case, accents, apostrophes, punctuation and spacing don't matter
// ("lizzys treats" finds "Lizzy's Treats", "eggroll" finds "Egg Roll Queen"), and every word typed
// has to match somewhere.
export const searchText = (s: string | undefined | null) =>
  (s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}@]+/gu, " ")
    .trim();

export function matchesSearch(fields: (string | undefined | null)[], query: string): boolean {
  const words = searchText(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const hay = fields.map(searchText).join(" | ");
  const compact = hay.replace(/ /g, "");
  return words.every((w) => hay.includes(w) || compact.includes(w));
}
