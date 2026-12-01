import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { events } from "@/lib/events";
import { getMarquetaLists } from "@/lib/map-notes";
import { getSignScales } from "@/lib/sign-settings";
import { paidDates, publicName } from "@/lib/public-vendors";
import { listApplications } from "@/lib/store";
import { SignSheet, type SignVendor } from "./SignSheet";

export const metadata = { title: "Vendor signs | Harlem Night Market admin" };

const ALL_DATES = events.flatMap((e) => e.dates);

export default function SignsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <div className="print:hidden">
        <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-gold">Harlem Night Market admin</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="display text-4xl text-orange">Vendor signs</h1>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/admin/maps" className="btn-secondary">
              Vendor maps
            </Link>
            <Link href="/admin" className="text-sm text-muted underline">
              ← Back to applications
            </Link>
          </div>
        </div>
        <p className="mt-3 max-w-4xl text-sm text-muted">
          One 11 × 8.5 sign per vendor paid for the chosen Saturday and every accepted artist booked that day, plus the La Marqueta year-round vendors from that date&rsquo;s
          list on the Maps page. Untick anyone you don&rsquo;t need, then print, or choose &ldquo;Save as PDF&rdquo; in the print
          window to get one PDF with every sign. A wrong name? Fix it with &ldquo;Edit name&rdquo; on the vendor&rsquo;s card.
        </p>
      </div>
      <Suspense fallback={<p className="mt-8 text-muted">Loading...</p>}>
        <SignsData />
      </Suspense>
    </main>
  );
}

async function SignsData() {
  await connection();
  const [apps, marqueta, scales] = await Promise.all([listApplications(), getMarquetaLists(), getSignScales()]);
  // A sign for every date a vendor has paid for; artists get one for every date they're booked
  // on once accepted, paid or not (artists usually don't pay).
  const vendors: SignVendor[] = apps
    .map((a) => {
      const artist = a.marketCategory === "Art";
      const booked = artist && a.status === "accepted" ? (a.assignedDates ?? []) : [];
      return { id: a.id, name: publicName(a), dates: [...new Set([...paidDates(a), ...booked])], artist };
    })
    .filter((v) => v.dates.length > 0);
  return (
    <SignSheet
      vendors={vendors}
      marqueta={marqueta ?? {}}
      initialScales={scales ?? {}}
      canSaveScales={scales !== null}
      dates={ALL_DATES.map((d) => ({ id: d.id, label: d.label, short: d.short }))}
    />
  );
}
