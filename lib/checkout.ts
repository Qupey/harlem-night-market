import "server-only";
import type Stripe from "stripe";
import { receiptEmail, sendEmail } from "./email";
import { recordBalancePayment, recordPayment } from "./payments";
import { listApplications } from "./store";

// Records a finished Stripe Checkout payment against the vendor it was for. Used by the
// webhook and by the success page (whichever arrives first); later calls do nothing.
export async function confirmCheckoutSession(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.mode !== "payment") return false;
  // "no_payment_required": a promotion code took the whole fee off.
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return false;
  const id = session.metadata?.application_id ?? session.client_reference_id;
  const app = id ? (await listApplications()).find((a) => a.id === id) : undefined;
  if (!app) return false;

  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const amountCents = session.amount_total ?? 0;
  const discountCents = session.total_details?.amount_discount ?? 0;
  // A balance payment (dates added after the vendor paid) adds to what they've paid.
  const coveredBefore = Number(session.metadata?.covered_before);
  const first =
    session.metadata?.kind === "balance"
      ? Number.isFinite(coveredBefore) && (await recordBalancePayment(app, { amountCents, discountCents, coveredBefore }))
      : await recordPayment(app, { amountCents, discountCents, paymentId: paymentIntent ?? session.id, method: "stripe" });
  if (first) await sendEmail(app.email, receiptEmail(app, amountCents, discountCents));
  return true;
}
