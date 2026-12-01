import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { events } from "@/lib/events";
import { getMarquetaLists } from "@/lib/map-notes";
import { paidDates } from "@/lib/public-vendors";
import { getSpaces, listApplications } from "@/lib/store";
import { MapBoard, type MapVendor } from "./MapBoard";

export const metadata = { title: "Vendor maps | Harlem Night Market admin" };

const ALL_DATES = events.flatMap((e) => e.dates);

export default function MapsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <div className="print:hidden">
        <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-gold">Harlem Night Market admin</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="display text-4xl text-orange">Vendor maps</h1>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/admin/board" className="btn-secondary">
              Market board
            </Link>
            <Link href="/admin/signs" className="btn-secondary">
              Signs
            </Link>
            <Link href="/admin" className="text-sm text-muted underline">
              ← Back to applications
            </Link>
          </div>
        </div>
        <p className="mt-3 max-w-4xl text-sm text-muted">
          Each numbered spot is the same space number as on the market board, so moving a vendor here moves them there too.
          Drag a vendor onto a spot (or tap a vendor, then tap a spot). Dropping on a taken spot swaps the two. Containers hold
          two vendors: with one vendor, they fill the whole container. Drag a vendor to &ldquo;Needs a spot&rdquo; to take them off the map.
        </p>
      </div>
      <Suspense fallback={<p className="mt-8 text-muted">Loading...</p>}>
        <MapsData />
      </Suspense>
    </main>
  );
}

async function MapsData() {
  await connection();
  const [apps, spaces, marqueta] = await Promise.all([listApplications(), getSpaces(), getMarquetaLists()]);

  // Everyone booked on a market date, whatever their status (same as the market board).
  const vendors: MapVendor[] = apps
    .filter((a) => (a.assignedDates ?? []).some((d) => ALL_DATES.some((x) => x.id === d)))
    .map((a) => ({
      id: a.id,
      name: a.businessName.trim(),
      category: a.marketCategory ?? "",
      status: a.status,
      paidDates: paidDates(a), // dates this vendor's payment covers (same rule as the public Vendors page)
      invited: !!a.invitedAt,
      assignedDates: a.assignedDates ?? [],
    }));

  return (
    <MapBoard
      vendors={vendors}
      initialSpaces={spaces}
      initialMarqueta={marqueta}
      dates={ALL_DATES.map((d) => ({ id: d.id, label: d.label, short: d.short }))}
    />
  );
}
