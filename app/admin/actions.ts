"use server";

import { redirect } from "next/navigation";
import { adminForAction, audit } from "@/lib/admin-auth";
import { getEvent } from "@/lib/events";
import { MARKET_CATEGORIES, STATUS_LABELS } from "@/lib/selection";
import { declineEmail, reminderEmail, sendEmail } from "@/lib/email";
import { sendBalanceDue, sendInvite } from "@/lib/invites";
import {
  amountDueCents,
  assignedDateLabels,
  balanceDueCents,
  canBeInvited,
  canPayBalance,
  dollars,
  feePerDateCents,
  newInviteToken,
} from "@/lib/payments";
import { refundOwedCents } from "@/lib/refunds";
import {
  deleteApplication,
  listApplications,
  updatePayment,
  updateSelection,
  type StoredApplication,
} from "@/lib/store";

export async function saveSelectionAction(form: FormData) {
  const admin = await adminForAction();

  const id = String(form.get("id") ?? "");
  const app = (await listApplications()).find((a) => a.id === id);
  const status = String(form.get("status")) as StoredApplication["status"];
  if (!app || !(status in STATUS_LABELS)) throw new Error("Unknown application or status");

  const validDates = new Set(getEvent(app.eventSlug)?.dates.map((d) => d.id));
  const assignedDates = form.getAll("assignedDates").map(String).filter((d) => validDates.has(d)).sort();
  const category = String(form.get("marketCategory") ?? "");
  const marketCategory = (MARKET_CATEGORIES as readonly string[]).includes(category) ? category : "";

  const result = await updateSelection(id, { status, assignedDates, marketCategory });
  if (status !== app.status) {
    await audit(admin, "Changed a vendor's status", `${app.businessName}: ${STATUS_LABELS[app.status]} → ${STATUS_LABELS[status]}`);
  }

  // Back to the same filtered list, with a note on what happened.
  const back = new URLSearchParams(String(form.get("back") ?? ""));
  back.set("saved", result.columnsMissing ? "status-only" : "1");
  // Reopen the card that was saved; the same vendor can appear more than once on /admin/requests.
  const returnTo = form.get("returnTo") === "/admin/requests" ? "/admin/requests" : "/admin";
  const formAnchor = String(form.get("anchor") ?? "");
  const anchor = /^[\w-]+$/.test(formAnchor) ? formAnchor : `app-${id}`;
  back.set("open", anchor);
  redirect(`${returnTo}?${back}#${anchor}`);
}

export async function deleteApplicationAction(form: FormData) {
  const admin = await adminForAction();

  const id = String(form.get("id") ?? "");
  const app = (await listApplications()).find((a) => a.id === id);
  const deleted = await deleteApplication(id);
  if (deleted) await audit(admin, "Deleted a vendor application", app ? `${app.businessName} (${app.email})` : id);

  const back = new URLSearchParams(String(form.get("back") ?? ""));
  back.set("saved", deleted ? "deleted" : "delete-missing");
  const returnTo = form.get("returnTo") === "/admin/requests" ? "/admin/requests" : "/admin";
  redirect(`${returnTo}?${back}`);
}

// --- Vendor fees -------------------------------------------------------------

// Where to land after a payment action: the same filtered list, with a note, scrolled to the card.
function backTo(form: FormData, saved: string, id?: string): never {
  const back = new URLSearchParams(String(form.get("back") ?? ""));
  back.set("saved", saved);
  const returnTo = form.get("returnTo") === "/admin/requests" ? "/admin/requests" : "/admin";
  const formAnchor = String(form.get("anchor") ?? "");
  const anchor = /^[\w-]+$/.test(formAnchor) ? formAnchor : id ? `app-${id}` : "";
  if (anchor) back.set("open", anchor);
  redirect(`${returnTo}?${back}${anchor ? `#${anchor}` : ""}`);
}

const requireAdmin = () => adminForAction();

// Emails each selected vendor their payment link and starts their 10-day clock.
// Used by the button on one card and by "Send invites to selected".
export async function sendInvitesAction(form: FormData) {
  const admin = await requireAdmin();
  const ids = new Set(form.getAll("ids").map(String));
  const apps = (await listApplications()).filter((a) => ids.has(a.id));
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const a of apps) {
    if (!canBeInvited(a)) {
      skipped++;
      continue;
    }
    const result = await sendInvite(a);
    if (result.columnsMissing) backTo(form, "payments-missing", ids.size === 1 ? a.id : undefined);
    if (!result.sent) {
      failed++;
      continue;
    }
    sent++;
    await audit(admin, "Sent a payment invite", a.businessName);
  }
  backTo(form, `invites-${sent}-${failed}-${skipped}`, ids.size === 1 ? [...ids][0] : undefined);
}

// For an invited, unpaid vendor whose dates changed: emails the invite again with their new dates
// and total (same payment link) and restarts their 10-day clock.
export async function sendUpdatedInviteAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  if (!canBeInvited(a) || !a.invitedAt) backTo(form, "email-skipped", a.id);
  const result = await sendInvite(a, { updated: true });
  if (result.columnsMissing) backTo(form, "payments-missing", a.id);
  if (!result.sent) backTo(form, "email-failed", a.id);
  await audit(admin, "Sent an updated invite", `${a.businessName}: ${assignedDateLabels(a).join(", ")} (${dollars(amountDueCents(a))})`);
  backTo(form, "updated-invite-sent", a.id);
}

// For a paid vendor booked on more dates since: emails them the balance with their payment link.
export async function sendBalanceDueAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  if (!canPayBalance(a)) backTo(form, "balance-none", a.id);
  const result = await sendBalanceDue(a);
  if (result.columnsMissing) backTo(form, "payments-missing", a.id);
  if (!result.sent) backTo(form, "email-failed", a.id);
  await audit(admin, "Sent a balance due email", `${a.businessName}: ${dollars(balanceDueCents(a))}`);
  backTo(form, "balance-sent", a.id);
}

// A balance paid outside Stripe (cash, Zelle...): adds it to what the vendor has paid.
export async function markBalancePaidAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  if (!canPayBalance(a)) backTo(form, "balance-none", a.id);
  const method = ["cash", "zelle", "other"].includes(String(form.get("method"))) ? String(form.get("method")) : "other";
  const typed = Math.round(Number(String(form.get("amount") ?? "").replace(/[$,\s]/g, "")) * 100);
  const amountCents = Number.isFinite(typed) && typed > 0 ? typed : balanceDueCents(a);
  await updatePayment(a.id, { amountPaidCents: (a.amountPaidCents ?? 0) + amountCents });
  await audit(admin, "Recorded a balance payment", `${a.businessName}: ${dollars(amountCents)} (${method})`);
  backTo(form, "balance-paid", a.id);
}

// Records a refund made in Stripe (or paid back by hand) for dates a paid vendor dropped.
export async function markRefundedAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  const owed = refundOwedCents({
    amountPaidCents: a.amountPaidCents,
    amountDiscountCents: a.amountDiscountCents,
    refundedCents: a.refundedCents,
    bookedDates: (a.assignedDates ?? []).length,
    feePerDateCents: feePerDateCents(a),
  });
  if (!a.paid || owed <= 0) backTo(form, "refund-none", a.id);
  const saved = await updatePayment(a.id, { refundedCents: (a.refundedCents ?? 0) + owed, refundedAt: new Date().toISOString() });
  if (saved.columnsMissing) backTo(form, "refunds-missing", a.id);
  await audit(admin, "Marked a refund as made", `${a.businessName}: ${dollars(owed)}`);
  backTo(form, "refunded", a.id);
}

// Makes the vendor's /pay link without emailing it (to text it to them, or to test a payment).
export async function createPayLinkAction(form: FormData) {
  await requireAdmin();
  const a = await findApp(form);
  if (!canBeInvited(a)) backTo(form, "email-skipped", a.id);
  if (a.inviteToken) backTo(form, "link-ready", a.id);
  const saved = await updatePayment(a.id, { inviteToken: newInviteToken() });
  backTo(form, saved.columnsMissing ? "payments-missing" : "link-ready", a.id);
}

export async function sendReminderAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  if (!canBeInvited(a) || !a.inviteToken) backTo(form, "email-skipped", a.id);
  const result = await sendEmail(a.email, reminderEmail(a));
  if (!result.sent) backTo(form, "email-failed", a.id);
  await updatePayment(a.id, { reminderSentAt: new Date().toISOString() });
  await audit(admin, "Sent a payment reminder", a.businessName);
  backTo(form, "email-sent", a.id);
}

export async function sendDeclineEmailAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  if (a.status !== "rejected") backTo(form, "email-skipped", a.id);
  const result = await sendEmail(a.email, declineEmail(a));
  if (!result.sent) backTo(form, "email-failed", a.id);
  const saved = await updatePayment(a.id, { declineEmailedAt: new Date().toISOString() });
  await audit(admin, "Sent a decline email", a.businessName);
  backTo(form, saved.columnsMissing ? "payments-missing" : "email-sent", a.id);
}

// For fees paid outside Stripe (cash, Zelle...).
export async function markPaidAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  const method = ["cash", "zelle", "other"].includes(String(form.get("method"))) ? String(form.get("method")) : "other";
  const typed = Math.round(Number(String(form.get("amount") ?? "").replace(/[$,\s]/g, "")) * 100);
  const amountCents = Number.isFinite(typed) && typed > 0 ? typed : amountDueCents(a);
  const saved = await updatePayment(a.id, {
    paid: true,
    amountPaidCents: amountCents,
    paidAt: new Date().toISOString(),
    paymentId: null,
    paymentMethod: method,
  });
  if (!saved.columnsMissing) await audit(admin, "Marked a vendor paid", `${a.businessName}: $${(amountCents / 100).toFixed(2)} (${method})`);
  backTo(form, saved.columnsMissing ? "payments-missing" : "paid", a.id);
}

// Undo a payment recorded by mistake. Refunds themselves are done in the Stripe dashboard.
export async function markUnpaidAction(form: FormData) {
  const admin = await requireAdmin();
  const a = await findApp(form);
  await updatePayment(a.id, { paid: false, amountPaidCents: null, paidAt: null, paymentId: null, paymentMethod: null });
  if (a.amountDiscountCents) await updatePayment(a.id, { amountDiscountCents: null });
  if (a.refundedCents) await updatePayment(a.id, { refundedCents: null, refundedAt: null });
  await audit(admin, "Marked a vendor unpaid", a.businessName);
  backTo(form, "unpaid", a.id);
}

async function findApp(form: FormData) {
  const id = String(form.get("id") ?? "");
  const a = (await listApplications()).find((x) => x.id === id);
  if (!a) throw new Error("Unknown application");
  return a;
}
