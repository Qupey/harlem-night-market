import { audit, requireAdmin, unauthorized } from "@/lib/admin-auth";
import { sendBalanceDue, sendInvite } from "@/lib/invites";
import { balanceDueCents, canBeInvited, canPayBalance, dollars, PAYMENT_STATE_LABELS, paymentState } from "@/lib/payments";
import { listApplications } from "@/lib/store";

// Market board: POST { id, updated? } emails a vendor their payment invite, or sends it again.
// updated: true sends the "your dates have changed" version and restarts the 10-day clock.
// The vendor's email address stays on the server, so errors are reworded to leave it out.
// Admins only (checked here and in proxy.ts).
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return unauthorized();
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string") return Response.json({ error: "Expected { id }" }, { status: 400 });

  const app = (await listApplications()).find((a) => a.id === body.id);
  if (!app) return Response.json({ error: "Vendor not found" }, { status: 404 });
  // balance: true emails a paid vendor booked on more dates since the balance they still owe.
  if (body.balance === true) {
    if (!canPayBalance(app)) return Response.json({ error: "No balance is due for this vendor." }, { status: 409 });
    const result = await sendBalanceDue(app);
    if (result.columnsMissing) {
      return Response.json({ error: "Run supabase/add-payments.sql in the Supabase SQL Editor first." }, { status: 409 });
    }
    if (!result.sent) {
      return Response.json({ error: (result.error ?? "The email didn't send.").replaceAll(app.email, "the vendor") }, { status: 502 });
    }
    await audit(admin, "Sent a balance due email", `${app.businessName}: ${dollars(balanceDueCents(app))}`);
    return Response.json({ sent: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (!canBeInvited(app)) {
    return Response.json({ error: "This vendor needs to be accepted, booked on a date and unpaid." }, { status: 409 });
  }

  const updated = body.updated === true && !!app.invitedAt;
  const result = await sendInvite(app, { updated });
  if (result.columnsMissing) {
    return Response.json({ error: "Run supabase/add-payments.sql in the Supabase SQL Editor first." }, { status: 409 });
  }
  if (!result.sent) {
    return Response.json({ error: (result.error ?? "The email didn't send.").replaceAll(app.email, "the vendor") }, { status: 502 });
  }
  await audit(admin, updated ? "Sent an updated invite" : "Sent a payment invite", app.businessName);
  const state = paymentState({ ...app, invitedAt: result.invitedAt });
  return Response.json(
    { invitedAt: result.invitedAt, invitedDates: app.assignedDates ?? [], paymentState: state, paymentLabel: PAYMENT_STATE_LABELS[state] },
    { headers: { "Cache-Control": "no-store" } },
  );
}
