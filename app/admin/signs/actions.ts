"use server";

import { adminForAction } from "@/lib/admin-auth";
import { saveSignScale } from "@/lib/sign-settings";

// Saves one sign's name size adjustment (0.5 to 1.5; 1 = automatic).
export async function saveSignScaleAction(signKey: string, scale: number): Promise<{ ok: boolean }> {
  await adminForAction();
  if (typeof signKey !== "string" || !/^(v|m):.{1,120}$/.test(signKey)) return { ok: false };
  if (typeof scale !== "number" || !Number.isFinite(scale) || scale < 0.5 || scale > 1.5) return { ok: false };
  try {
    await saveSignScale(signKey, Math.round(scale * 100) / 100);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
