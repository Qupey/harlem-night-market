import "server-only";
import { AdminTablesMissing, findOne, upsert } from "./admin-db";

// Per-sign name size adjustments from /admin/signs, kept in admin_settings (no extra SQL).
// Shape: { "v:<application id>": 1.1, "m:<la marqueta name, lowercase>": 0.9 }. 1 = automatic size.
const KEY = "sign_name_scale";

export type SignScales = Record<string, number>;

// null: the admin tables haven't been set up yet (supabase/add-admin-logins.sql).
export async function getSignScales(): Promise<SignScales | null> {
  try {
    const value = (await findOne("admin_settings", { key: KEY }))?.value;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as SignScales) : {};
  } catch (err) {
    if (err instanceof AdminTablesMissing) return null;
    throw err;
  }
}

export async function saveSignScale(signKey: string, scale: number): Promise<void> {
  const all = (await getSignScales()) ?? {};
  if (Math.abs(scale - 1) < 0.001) delete all[signKey];
  else all[signKey] = scale;
  await upsert("admin_settings", { key: KEY, value: all, updated_at: new Date().toISOString() }, "key");
}
