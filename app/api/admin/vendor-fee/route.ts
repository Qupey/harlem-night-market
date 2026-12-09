import { audit, requireAdmin, unauthorized } from "@/lib/admin-auth";
import { dollars, standardFeeCents } from "@/lib/payments";
import { listApplications, updatePayment } from "@/lib/store";

// Sets a vendor's custom fee per market date: POST { id, cents } (0 = no fee), or { id, cents: null }
// to go back to the standard fee. Admins only (checked here and in proxy.ts). Logged in the change log.
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return unauthorized();
  const body = await request.json().catch(() => null);
  const cents = body?.cents;
  if (typeof body?.id !== "string" || !(cents === null || (Number.isInteger(cents) && cents >= 0 && cents <= 100000))) {
    return Response.json({ error: "Enter a fee from $0 to $1,000." }, { status: 400 });
  }
  const app = (await listApplications()).find((a) => a.id === body.id);
  if (!app) return Response.json({ error: "Vendor not found" }, { status: 404 });

  const result = await updatePayment(app.id, { feeOverrideCents: cents });
  if (result.columnsMissing) {
    return Response.json({ error: "Run supabase/add-fee-override.sql in Supabase first.", columnsMissing: true }, { status: 409 });
  }
  if (!result.ok) return Response.json({ error: "Vendor not found" }, { status: 404 });
  const standard = `standard ${dollars(standardFeeCents(app.marketCategory))}`;
  const before = typeof app.feeOverrideCents === "number" ? dollars(app.feeOverrideCents) : standard;
  const after = cents === null ? standard : dollars(cents);
  await audit(admin, "Changed a vendor's fee", `${app.businessName}: ${before} → ${after} per date`);
  return Response.json({ cents }, { headers: { "Cache-Control": "no-store" } });
}
