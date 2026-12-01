import "server-only";
import { AdminTablesMissing, findOne, upsert } from "./admin-db";

// The La Marqueta (115th) names on the vendor map: year-round vendors inside the permanent
// market, so they're a plain list per date rather than numbered spaces. Kept in admin_settings
// (no extra SQL needed). Shape: { "2026-12-05": ["Cocotazo", ...], ... }.
const KEY = "map_marqueta_115";

export type MarquetaLists = Record<string, string[]>;

// null: the admin tables haven't been set up yet (supabase/add-admin-logins.sql).
export async function getMarquetaLists(): Promise<MarquetaLists | null> {
  try {
    const row = await findOne("admin_settings", { key: KEY });
    const value = row?.value;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as MarquetaLists) : {};
  } catch (err) {
    if (err instanceof AdminTablesMissing) return null;
    throw err;
  }
}

export async function saveMarquetaList(date: string, names: string[]): Promise<void> {
  const all = (await getMarquetaLists()) ?? {};
  all[date] = names;
  await upsert("admin_settings", { key: KEY, value: all, updated_at: new Date().toISOString() }, "key");
}
