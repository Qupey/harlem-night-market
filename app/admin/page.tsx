import { connection } from "next/server";
import { Suspense } from "react";
import { events } from "@/lib/events";
import { matchesSearch } from "@/lib/name-search";
import { MARKET_CATEGORIES, STATUS_LABELS } from "@/lib/selection";
import { listApplications, type StoredApplication } from "@/lib/store";
import { ExpandAll } from "./ExpandAll";
import { BulkInviteBar, FeesTile, matchesPaymentFilter, PAYMENT_FILTERS, PaymentsSetupNotice } from "./Payments";
import { ScrollToCard } from "./ScrollToCard";
import { SavedNotice, VendorCard } from "./VendorCard";

type Filters = {
  q?: string; // name search
  status?: string;
  date?: string;
  category?: string;
  payment?: string;
  sort?: string;
  saved?: string;
  open?: string;
};

const ALL_DATES = events.flatMap((e) => e.dates);

// "A to Z" sorts by business name, ignoring case, punctuation and a leading "The"; ties go by contact name.
const sortName = (name: string) =>
  name
    .toLowerCase()
    .replace(/^\s*the\s+/, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
const byName = (a: StoredApplication, b: StoredApplication) =>
  sortName(a.businessName).localeCompare(sortName(b.businessName), "en", { numeric: true }) ||
  a.contactName.localeCompare(b.contactName, "en", { sensitivity: "base" });

const matchesQuery = (a: StoredApplication, q: string) => matchesSearch([a.businessName, a.contactName, a.email, a.instagram], q);

export const metadata = { title: "Vendor applications | Harlem Night Market" };

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-gold">Harlem Night Market admin</p>
          <h1 className="mt-2 display text-4xl text-orange">Vendor applications</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/admin/requests" className="btn-secondary">
            Requested dates
          </a>
          <a href="/admin/markets" className="btn-secondary">
            Vendors by market
          </a>
          <a href="/admin/board" className="btn-secondary">
            Market board
          </a>
          <a href="/admin/maps" className="btn-secondary">
            Maps
          </a>
          <a href="/admin/signs" className="btn-secondary">
            Signs
          </a>
          <a href="/admin/survey" className="btn-secondary">
            Survey
          </a>
          <a href="/admin/broadcast" className="btn-secondary">
            Message vendors
          </a>
          <a href="/admin/faq" className="btn-secondary">
            Manage FAQ
          </a>
          <a href="/api/admin/email-preview?type=invite" target="_blank" rel="noreferrer" className="btn-secondary">
            Preview vendor emails
          </a>
          <a href="/api/admin/export?format=xlsx" className="btn-primary px-5 py-2 text-sm">
            Download Excel (.xlsx)
          </a>
          <a href="/api/admin/export?format=csv" className="btn-secondary">
            Download CSV
          </a>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">
        For Google Sheets, download the Excel file, then in Google Drive choose New, File upload, and open it with
        Google Sheets.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading applications...</p>}>
        <ApplicationList searchParams={searchParams as Promise<Filters>} />
      </Suspense>
    </main>
  );
}

async function ApplicationList({ searchParams }: { searchParams: Promise<Filters> }) {
  await connection();
  const filters = await searchParams;
  const all = await listApplications();

  if (all.length === 0) {
    return <p className="mt-8 rounded-xl border border-line bg-panel px-4 py-6 text-muted">No applications yet.</p>;
  }

  const q = (filters.q ?? "").slice(0, 100);
  const apps = all.filter(
    (a) =>
      matchesQuery(a, q) &&
      (!filters.status || a.status === filters.status) &&
      (!filters.date || (a.assignedDates ?? []).includes(filters.date)) &&
      (!filters.category || a.marketCategory === filters.category) &&
      matchesPaymentFilter(a, filters.payment ?? ""),
  );
  if (filters.sort === "az") apps.sort(byName); // otherwise newest first, as listApplications returns them
  const back = new URLSearchParams(
    Object.entries({
      q: q || undefined,
      status: filters.status,
      date: filters.date,
      category: filters.category,
      payment: filters.payment,
      sort: filters.sort === "az" ? "az" : undefined,
    }).filter((e): e is [string, string] => !!e[1]),
  ).toString();

  return (
    <>
      <SavedNotice saved={filters.saved} />
      <ScrollToCard />
      <PaymentsSetupNotice />
      <AcceptedCounts apps={all} />
      <FilterBar filters={filters} />
      <BulkInviteBar back={back} returnTo="/admin" />
      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="text-sm font-medium text-muted">
          {q
            ? `${apps.length} result${apps.length === 1 ? "" : "s"} for “${q.trim()}”`
            : `${apps.length === all.length ? all.length : `${apps.length} of ${all.length}`} application${all.length === 1 ? "" : "s"}`}
        </p>
        <ExpandAll />
      </div>
      <ul className="mt-3 space-y-3">
        {apps.map((a) => (
          <VendorCard
            key={a.id}
            app={a}
            back={back}
            returnTo="/admin"
            anchor={`app-${a.id}`}
            open={filters.open === `app-${a.id}`}
          />
        ))}
      </ul>
    </>
  );
}

function AcceptedCounts({ apps }: { apps: StoredApplication[] }) {
  const accepted = apps.filter((a) => a.status === "accepted");
  const onDate = (id: string) => accepted.filter((a) => (a.assignedDates ?? []).includes(id)).length;
  const inCategory = (c: string) => accepted.filter((a) => a.marketCategory === c).length;
  const tile = "rounded-xl border border-line bg-panel px-4 py-3";

  return (
    <section className="mt-8 grid gap-3 sm:grid-cols-[auto_1fr_1fr_auto]">
      <div className={`${tile} text-center`}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Accepted vendors</p>
        <p className="display mt-1 text-4xl text-orange">{accepted.length}</p>
      </div>
      <div className={tile}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Accepted by market date</p>
        <ul className="mt-2 space-y-1 text-sm">
          {ALL_DATES.map((d) => (
            <li key={d.id} className="flex justify-between gap-4">
              <span className="text-cream">{d.short}</span>
              <span className="font-semibold text-gold">{onDate(d.id)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className={tile}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Accepted by category</p>
        <ul className="mt-2 space-y-1 text-sm">
          {MARKET_CATEGORIES.map((c) => (
            <li key={c} className="flex justify-between gap-4">
              <span className="text-cream">{c}</span>
              <span className="font-semibold text-gold">{inCategory(c)}</span>
            </li>
          ))}
        </ul>
      </div>
      <FeesTile apps={apps} />
    </section>
  );
}

function FilterBar({ filters }: { filters: Filters }) {
  return (
    <form method="get" action="/admin" className="mt-6 flex flex-wrap items-end gap-3">
      <label className="block w-full sm:w-auto sm:min-w-72 sm:flex-1">
        <span className="field-label">Search by name</span>
        <span className="relative block">
          <input
            type="search"
            name="q"
            defaultValue={filters.q ?? ""}
            maxLength={100}
            placeholder="Business, contact, email or Instagram"
            className="field-input pr-9"
          />
          {filters.q && (
            <a
              href={`/admin?${new URLSearchParams(
                Object.entries({ status: filters.status, date: filters.date, category: filters.category, payment: filters.payment, sort: filters.sort }).filter(
                  (e): e is [string, string] => !!e[1],
                ),
              )}`}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 px-1 text-lg leading-none text-muted hover:text-cream"
            >
              ×
            </a>
          )}
        </span>
      </label>
      <label className="block">
        <span className="field-label">Status</span>
        <select name="status" defaultValue={filters.status ?? ""} className="field-input">
          <option value="">All</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Market date</span>
        <select name="date" defaultValue={filters.date ?? ""} className="field-input">
          <option value="">All</option>
          {ALL_DATES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.short}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Category</span>
        <select name="category" defaultValue={filters.category ?? ""} className="field-input">
          <option value="">All</option>
          {MARKET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Payment</span>
        <select name="payment" defaultValue={filters.payment ?? ""} className="field-input">
          {PAYMENT_FILTERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Sort</span>
        <select name="sort" defaultValue={filters.sort === "az" ? "az" : ""} className="field-input">
          <option value="">Newest first</option>
          <option value="az">A to Z</option>
        </select>
      </label>
      <button type="submit" className="btn-secondary">
        Filter
      </button>
      {(filters.q || filters.status || filters.date || filters.category || filters.payment || filters.sort) && (
        <a href="/admin" className="pb-2 text-sm text-muted underline">
          Clear
        </a>
      )}
    </form>
  );
}
