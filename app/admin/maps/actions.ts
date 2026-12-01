"use server";

import { adminForAction, audit } from "@/lib/admin-auth";
import { events } from "@/lib/events";
import { saveMarquetaList } from "@/lib/map-notes";

const ALL_DATES = events.flatMap((e) => e.dates.map((d) => d.id));

// Saves the La Marqueta (115th) names for one market date: one name per line.
export async function saveMarquetaAction(date: string, text: string): Promise<{ ok: boolean; names: string[]; error?: string }> {
  const admin = await adminForAction();
  if (!ALL_DATES.includes(date)) return { ok: false, names: [], error: "Unknown date." };
  const names = String(text)
    .split("\n")
    .map((s) => s.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 40);
  try {
    await saveMarquetaList(date, names);
  } catch {
    return { ok: false, names, error: "Couldn't save the list. Try again." };
  }
  await audit(admin, "Updated the La Marqueta list on the vendor map", `${date}: ${names.length} names`);
  return { ok: true, names };
}
