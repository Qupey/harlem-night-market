"use server";

import { revalidatePath } from "next/cache";
import { adminForAction, audit } from "@/lib/admin-auth";
import { setSurveyOpen } from "@/lib/survey-store";

// Opens or closes the public vendor survey (/survey).
export async function setSurveyOpenAction(form: FormData) {
  const admin = await adminForAction();
  const open = form.get("open") === "1";
  await setSurveyOpen(open);
  await audit(admin, open ? "Opened the vendor survey" : "Closed the vendor survey");
  revalidatePath("/admin/survey");
}
