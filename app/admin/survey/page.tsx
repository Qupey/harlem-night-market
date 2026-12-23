import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { siteUrl } from "@/lib/payments";
import {
  AGAIN,
  CUSTOMERS,
  DJS,
  FEE_COMPARE,
  FEE_SALES,
  FEE_WILLING,
  FEES,
  FOODIE_PASS,
  PREPARATION,
  PRICE_POINT,
  SOLD_OUT,
  TAKEAWAY_RATINGS,
  MUSIC_SALES,
  salesNumber,
  STRATEGIES,
  SURVEY_DATES,
  SURVEY_KEY,
  SURVEY_TITLE,
  TRANSACTIONS,
  VOLUME,
  type SurveyResponse,
} from "@/lib/survey";
import { surveyColumns } from "@/lib/survey-export";
import { isSurveyOpen, listSurveyResponses } from "@/lib/survey-store";
import { setSurveyOpenAction } from "./actions";

export const metadata = { title: "Vendor survey | Harlem Night Market admin" };

export default function SurveyAdminPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-gold">Harlem Night Market admin</p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="display text-4xl text-orange">Vendor survey</h1>
        <Link href="/admin" className="text-sm text-muted underline">
          ← Back to applications
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">{SURVEY_TITLE}. Vendors who send it again replace their earlier answers.</p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading...</p>}>
        <SurveyData />
      </Suspense>
    </main>
  );
}

async function SurveyData() {
  await connection();
  const [open, rows] = await Promise.all([isSurveyOpen(), listSurveyResponses(SURVEY_KEY)]);
  const link = `${siteUrl()}/survey`;

  return (
    <>
      <section className={`mt-6 rounded-2xl border-2 p-5 ${open ? "border-teal bg-teal/10" : "border-line bg-panel"}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="display text-3xl">
              {open ? <span className="text-teal">Survey is open</span> : <span className="text-muted">Survey is hidden</span>}
            </p>
            <p className="mt-1 text-sm text-muted">
              {open ? "Vendors can fill it in at the link below." : "The link shows “The vendor survey isn't open right now.”"}
            </p>
          </div>
          <form action={setSurveyOpenAction}>
            <input type="hidden" name="open" value={open ? "0" : "1"} />
            <button type="submit" className={open ? "btn-secondary px-6 py-3 text-base" : "btn-primary"}>
              {open ? "Hide the survey" : "Open the survey"}
            </button>
          </form>
        </div>
        <div className="mt-4">
          <Link href="/admin/survey/send" className="btn-primary inline-block">
            Email the survey to vendors
          </Link>
        </div>
        <p className="mt-4 text-sm text-cream">
          Survey link:{" "}
          <a href="/survey" target="_blank" rel="noreferrer" className="break-all font-semibold text-teal underline">
            {link}
          </a>
        </p>
      </section>

      {rows === null ? (
        <p className="mt-6 rounded-lg border border-gold bg-gold/10 px-4 py-3 text-sm text-gold">
          Run supabase/add-vendor-survey.sql in the Supabase SQL Editor before opening the survey, so answers can be saved.
        </p>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h2 className="display text-3xl text-cream">
              {rows.length} response{rows.length === 1 ? "" : "s"}
            </h2>
            {rows.length > 0 && (
              <div className="flex gap-3">
                <a href="/api/admin/survey-export?format=xlsx" className="btn-secondary">
                  Download Excel
                </a>
                <a href="/api/admin/survey-export?format=csv" className="btn-secondary">
                  Download CSV
                </a>
              </div>
            )}
          </div>
          {rows.length > 0 && <Summary rows={rows} />}
          <ul className="mt-6 space-y-3">
            {rows.map((r) => (
              <Response key={r.id} r={r} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

const avg = (ns: number[]) => (ns.length ? ns.reduce((s, n) => s + n, 0) / ns.length : null);
const fmt = (n: number | null, digits = 1) => (n === null ? "–" : n.toFixed(digits));
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

function Summary({ rows }: { rows: SurveyResponse[] }) {
  const tally = (pick: (r: SurveyResponse) => string[], options: readonly { value: string; label: string }[]) =>
    options.map((o) => ({ label: o.label, count: rows.filter((r) => pick(r).includes(o.value)).length }));
  const tile = "rounded-xl border border-line bg-panel p-4";
  const one = (pick: (r: SurveyResponse) => string | null | undefined, options: readonly { value: string; label: string }[]) =>
    options.map((o) => ({ label: o.label, count: rows.filter((r) => pick(r) === o.value).length }));
  const avgOf = (pick: (r: SurveyResponse) => number | null | undefined) =>
    fmt(avg(rows.map(pick).filter((n): n is number => typeof n === "number")));

  return (
    <section className="mt-4 grid gap-4 md:grid-cols-2">
      <div className={tile}>
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted">Sales by date</h3>
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1">Date</th>
              <th>Vendors</th>
              <th>Total sales</th>
              <th>Average</th>
              <th>Rating</th>
            </tr>
          </thead>
          <tbody>
            {SURVEY_DATES.map((d) => {
              const there = rows.filter((r) => r.answers.dates.includes(d.id));
              const amounts = there.map((r) => salesNumber(r.answers.sales[d.id]?.amount)).filter((n): n is number => n !== null);
              const ratings = there.map((r) => r.answers.sales[d.id]?.rating).filter((n): n is number => typeof n === "number");
              return (
                <tr key={d.id} className="border-t border-line/60 text-cream">
                  <td className="py-1.5">{d.label.replace(/^\w+,\s*/, "")}</td>
                  <td>{there.length}</td>
                  <td>{amounts.length ? money(amounts.reduce((s, n) => s + n, 0)) : "–"}</td>
                  <td>{amounts.length ? money(avg(amounts)!) : "–"}</td>
                  <td>{fmt(avg(ratings))} / 10</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">Totals only count answers with a number in them (N/A and blanks are skipped).</p>
      </div>

      <div className={tile}>
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted">Entertainment &amp; music</h3>
        <p className="mt-2 text-sm text-cream">
          Entertainment rating:{" "}
          <strong>{fmt(avg(rows.map((r) => r.answers.entertainment).filter((n): n is number => typeof n === "number")))} / 10</strong>
        </p>
        <ul className="mt-2 space-y-1 text-sm text-cream">
          {DJS.map((d) => (
            <li key={d.key}>
              {d.label}:{" "}
              <span className="text-muted">
                {MUSIC_SALES.map((m) => `${m.label.split(" ")[0]} ${rows.filter((r) => r.answers.musicVariety[d.key] === m.value).length}`).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
        <Counts title="Music volume" items={tally((r) => r.answers.volume, VOLUME)} />
      </div>

      <div className={tile}>
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted">What helped sales (average rank, 1 = most important)</h3>
        <ul className="mt-2 space-y-1 text-sm text-cream">
          {STRATEGIES.map((s) => ({ s, a: avg(rows.map((r) => r.answers.strategies[s.key]).filter((n): n is number => typeof n === "number")) }))
            .sort((x, y) => (x.a ?? 9) - (y.a ?? 9))
            .map(({ s, a }) => (
              <li key={s.key} className="flex justify-between gap-4">
                <span>{s.label}</span>
                <span className="shrink-0 font-semibold text-gold">{fmt(a)}</span>
              </li>
            ))}
        </ul>
        <Counts title="Transactions accepted" items={TRANSACTIONS.map((t) => ({ label: t, count: rows.filter((r) => r.answers.transactions.includes(t)).length }))} />
      </div>

      <div className={tile}>
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted">Ratings (average, 1-10)</h3>
        <ul className="mt-2 space-y-1 text-sm text-cream">
          {[
            ...TAKEAWAY_RATINGS.map((t) => ({ label: t.label, value: avgOf((r) => r.answers.ratings?.[t.key]) })),
            { label: "Importance of fees", value: avgOf((r) => r.answers.feeImportance) },
            { label: "Value of the HNM to vendors", value: avgOf((r) => r.answers.valueRating) },
            { label: "Likely to participate again", value: avgOf((r) => r.answers.likelyAgain) },
          ].map((i) => (
            <li key={i.label} className="flex justify-between gap-4">
              <span>{i.label}</span>
              <span className="shrink-0 font-semibold text-gold">{i.value}</span>
            </li>
          ))}
        </ul>
        <Counts title="Would happily pay (per date)" items={one((r) => r.answers.feeWilling, FEE_WILLING)} />
      </div>

      <div className={tile}>
        <Counts title="Fees vs other markets" items={one((r) => r.answers.feeCompare, FEE_COMPARE)} first />
        <Counts title="Fees vs sales" items={one((r) => r.answers.feeSales, FEE_SALES)} />
      </div>

      <div className={tile}>
        <Counts title="$8–$14 menu item" items={one((r) => r.answers.pricePoint, PRICE_POINT)} first />
        <Counts title="$5 Foodie Pass" items={one((r) => r.answers.foodiePass, FOODIE_PASS)} />
      </div>

      <div className={tile}>
        <Counts title="Preparation" items={one((r) => r.answers.preparation, PREPARATION)} first />
        <Counts title="Brought food to serve (customers)" items={one((r) => r.answers.customersPrepared, CUSTOMERS)} />
        <h3 className="mt-4 text-xs font-bold uppercase tracking-wide text-muted">Sold out, by market</h3>
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1">Date</th>
              {SOLD_OUT.map((o) => (
                <th key={o.value}>{o.value === "no" ? "Didn't" : o.label.replace(" hour", "")}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SURVEY_DATES.map((d) => (
              <tr key={d.id} className="border-t border-line/60 text-cream">
                <td className="py-1.5">{d.label.replace(/^\w+,\s*/, "")}</td>
                {SOLD_OUT.map((o) => (
                  <td key={o.value}>{rows.filter((r) => r.answers.soldOutByDate?.[d.id] === o.value).length}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.some((r) => (r.answers.soldOut ?? []).length > 0) && (
          <Counts title="Sold out (old question, any date)" items={tally((r) => r.answers.soldOut ?? [], SOLD_OUT)} />
        )}
      </div>

      <div className={tile}>
        <Counts title="Participate again" items={tally((r) => r.answers.again, AGAIN)} first />
        {rows.some((r) => (r.answers.fees ?? []).length > 0) && (
          <Counts title="Willing to pay a vendor fee (old question)" items={tally((r) => r.answers.fees ?? [], FEES)} />
        )}
      </div>
    </section>
  );
}

function Counts({ title, items, first }: { title: string; items: { label: string; count: number }[]; first?: boolean }) {
  return (
    <>
      <h3 className={`${first ? "" : "mt-4"} text-xs font-bold uppercase tracking-wide text-muted`}>{title}</h3>
      <ul className="mt-2 space-y-1 text-sm text-cream">
        {items.map((i) => (
          <li key={i.label} className="flex justify-between gap-4">
            <span>{i.label}</span>
            <span className="shrink-0 font-semibold text-gold">{i.count}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Response({ r }: { r: SurveyResponse }) {
  const cols = surveyColumns().slice(3); // name, email and time are in the summary line
  return (
    <li className="rounded-xl border border-line bg-panel">
      <details>
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="font-semibold text-cream">{r.name}</span> <span className="text-sm text-muted">· {r.email}</span>
            {r.applicationId && <span className="ml-2 rounded-full bg-teal/20 px-2 py-0.5 text-xs text-teal">Applicant</span>}
          </span>
          <span className="text-xs text-muted">{new Date(r.submittedAt).toLocaleString("en-US", { timeZone: "America/New_York" })}</span>
        </summary>
        <dl className="grid gap-x-6 gap-y-3 border-t border-line px-4 py-4 text-sm sm:grid-cols-2">
          {cols.map((c) => {
            const v = c.value(r);
            if (v === null || v === "") return null;
            return (
              <div key={c.header}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{c.header}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-cream">{String(v)}</dd>
              </div>
            );
          })}
        </dl>
      </details>
    </li>
  );
}
