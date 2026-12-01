import { audit, requireAdmin, unauthorized } from "@/lib/admin-auth";
import { listApplications, setBusinessName } from "@/lib/store";

// Corrects a vendor's business name: POST { id, name }. Admins only (checked here and in proxy.ts).
// The old name is kept in the admin change log.
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return unauthorized();
  const body = await request.json().catch(() => null);
  // Same limit as the application form (lib/schema.ts); no line breaks.
  const name = typeof body?.name === "string" ? body.name.replace(/\s+/g, " ").trim() : "";
  if (typeof body?.id !== "string" || !name || name.length > 120) {
    return Response.json({ error: "Enter a business name of up to 120 characters." }, { status: 400 });
  }
  const app = (await listApplications()).find((a) => a.id === body.id);
  if (!app) return Response.json({ error: "Vendor not found" }, { status: 404 });
  if (app.businessName === name) return Response.json({ name });

  const result = await setBusinessName(app.id, name);
  if (!result.ok) return Response.json({ error: "Vendor not found" }, { status: 404 });
  await audit(admin, "Renamed a vendor", `${app.businessName} → ${name}`);
  return Response.json({ name }, { headers: { "Cache-Control": "no-store" } });
}
