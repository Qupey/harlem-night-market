"use client";

import { useEffect, useRef, useState } from "react";
import { AGAIN, DJS, FEES, MUSIC_SALES, RANKS, STRATEGIES, SURVEY_DATES, TRANSACTIONS, VOLUME, type SurveyAnswers } from "@/lib/survey";

type Answers = Omit<SurveyAnswers, "entertainment"> & { entertainment: number | null };

const EMPTY: Answers = {
  email: "",
  name: "",
  dates: [],
  sales: {},
  transactions: [],
  transactionsOther: "",
  preferredMethod: "",
  entertainment: null,
  moreOrLess: "",
  musicVariety: {},
  volume: [],
  volumeOther: "",
  musicComments: "",
  strategies: {},
  strategyIdeas: "",
  locationBest: "",
  locationChallenges: "",
  communication: "",
  marketing: "",
  overallBest: "",
  overallChallenges: "",
  again: [],
  againOther: "",
  otherLocations: "",
  fees: [],
  thoughts: "",
};

const STEPS = ["About you", "Sales", "Entertainment & music", "Location", "Takeaways"] as const;
const short = (dateLabel: string) => dateLabel.replace(/^\w+,\s*/, ""); // "December 5"

export function SurveyForm() {
  const [a, setA] = useState<Answers>(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [formError, setFormError] = useState("");
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const honeypot = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => {
    setA((x) => ({ ...x, [k]: v }));
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(next)) if (key === k || key.startsWith(`${String(k)}.`)) delete next[key];
      return next;
    });
  };
  const toggle = (k: "dates" | "transactions" | "volume" | "again" | "fees", v: string) =>
    set(k, (a[k] as string[]).includes(v) ? (a[k] as string[]).filter((x) => x !== v) : [...(a[k] as string[]), v]);

  const attended = SURVEY_DATES.filter((d) => a.dates.includes(d.id));

  // Required answers for each step, checked before moving on (the server checks everything again).
  const check = (s: number): Record<string, string> => {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email.trim())) e.email = "Enter a valid email address";
      if (!a.name.trim()) e.name = "Enter your name or business name";
      if (a.dates.length === 0) e.dates = "Choose at least one date";
    }
    if (s === 1) for (const d of attended) if (!a.sales[d.id]?.amount?.trim()) e[`sales.${d.id}.amount`] = "Enter your sales for this date (or N/A)";
    if (s === 4) {
      if (!a.overallBest.trim()) e.overallBest = "Please answer this question";
      if (!a.overallChallenges.trim()) e.overallChallenges = "Please answer this question";
      if ((a.again.includes("other-location") || a.againOther.trim()) && !a.otherLocations.trim())
        e.otherLocations = "Please tell us the location you have in mind";
      if (!a.thoughts.trim()) e.thoughts = "Please answer this question";
    }
    return e;
  };

  const go = (next: number) => {
    if (next > step) {
      const e = check(step);
      setErrors(e);
      if (Object.keys(e).length > 0) return;
    }
    setStep(next);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = async () => {
    const e = check(4);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setStatus("sending");
    setFormError("");
    try {
      const res = await fetch("/api/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: a, hnm_ref: honeypot.current?.value ?? "", startedAt: startedAt.current }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        if (body?.issues) {
          const map: Record<string, string> = {};
          for (const i of body.issues as { path: (string | number)[]; message: string }[]) map[i.path.join(".")] = i.message;
          setErrors(map);
        }
        throw new Error(body?.error ?? "Something went wrong. Please try again.");
      }
      setStatus("done");
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setStatus("idle");
      setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  };

  if (status === "done") {
    return (
      <div ref={top} className="mt-10 scroll-mt-6 rounded-xl border border-teal/60 bg-panel px-5 py-10 text-center">
        <p className="display text-4xl text-teal">Thank you!</p>
        <p className="mt-4 text-lg text-cream">Thanks so much for rocking it out with us at the Harlem Night Market!</p>
      </div>
    );
  }

  return (
    <div ref={top} className="mt-6 scroll-mt-6">
      {step === 0 && (
        <div className="space-y-4 text-base leading-relaxed text-cream">
          <p>
            Thank you for participating in the Harlem Night Market at La Marqueta. We first created the market back in 2019 in order
            to: boost economic development for local small businesses, celebrate our neighborhood, and make La Marqueta the place to
            be.
          </p>
          <p>
            We do our best to keep the market at a low cost to vendors by fundraising from supporters. Your feedback will help us
            measure the impact of this event as we continue to fundraise for next year.
          </p>
          <p>
            Your input also helps us make changes for future events. Vendors who have been with us for several years know that their
            past feedback has enabled us to work with the City to both bring more electricity to the market, as well as reduce
            insurance requirements for vendors.
          </p>
          <p className="text-muted">
            Please note this information is for internal purposes only, and we do not report any of your personal information to
            external agencies except in an aggregated and anonymous format. If there are specific quotes that we may be able to use
            for fundraising purposes, we will use the quotes anonymously.
          </p>
        </div>
      )}

      <ol className="mt-8 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wider" aria-label="Survey steps">
        {STEPS.map((s, i) => (
          <li key={s} className={`rounded-full px-3 py-1 ${i === step ? "bg-orange text-navy-deep" : i < step ? "bg-teal/20 text-teal" : "bg-panel text-muted"}`}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < STEPS.length - 1) go(step + 1);
          else void submit();
        }}
        className="mt-6 space-y-5"
      >
        {/* Hidden from people; bots fill it in. */}
        <input ref={honeypot} type="text" name="hnm_ref" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

        {step === 0 && (
          <>
            <Card>
              <Field label="Email" required error={errors.email}>
                <input type="email" value={a.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" className="field-input" />
              </Field>
            </Card>
            <Card>
              <Field label="Name (you or your business)" required error={errors.name}>
                <input value={a.name} onChange={(e) => set("name", e.target.value)} autoComplete="organization" className="field-input" />
              </Field>
            </Card>
            <Card>
              <Question label="What dates did you participate in the Harlem Night Market?" required error={errors.dates} />
              <div className="mt-3 grid gap-2">
                {SURVEY_DATES.map((d) => (
                  <Check key={d.id} label={d.label} checked={a.dates.includes(d.id)} onChange={() => toggle("dates", d.id)} />
                ))}
              </div>
            </Card>
          </>
        )}

        {step === 1 && (
          <>
            <Section title="Sales" />
            {attended.map((d) => (
              <Card key={d.id}>
                <Field label={`What were your sales (dollar amount) on ${short(d.label)}?`} required error={errors[`sales.${d.id}.amount`]}>
                  <input
                    inputMode="decimal"
                    value={a.sales[d.id]?.amount ?? ""}
                    onChange={(e) => set("sales", { ...a.sales, [d.id]: { amount: e.target.value, rating: a.sales[d.id]?.rating ?? null } })}
                    placeholder="e.g. $850, or N/A"
                    className="field-input max-w-xs"
                  />
                </Field>
                <div className="mt-5">
                  <Question label={`How would you rate your sales on ${short(d.label)}?`} />
                  <Scale
                    value={a.sales[d.id]?.rating ?? null}
                    onChange={(v) => set("sales", { ...a.sales, [d.id]: { amount: a.sales[d.id]?.amount ?? "", rating: v } })}
                    low="Poor"
                    high="Excellent"
                  />
                </div>
              </Card>
            ))}
            <Card>
              <Question label="What types of transactions did you accept during the market?" />
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {TRANSACTIONS.map((t) => (
                  <Check key={t} label={t} checked={a.transactions.includes(t)} onChange={() => toggle("transactions", t)} />
                ))}
              </div>
              <OtherText value={a.transactionsOther} onChange={(v) => set("transactionsOther", v)} />
            </Card>
            <Card>
              <Field label="What is your preferred method of transaction?">
                <input value={a.preferredMethod} onChange={(e) => set("preferredMethod", e.target.value)} className="field-input" />
              </Field>
            </Card>
          </>
        )}

        {step === 2 && (
          <>
            <Section title="Entertainment & music" />
            <Card>
              <Question label="ENTERTAINMENT: What did you think of the diversity & quality of entertainment and family activities? (Craft workshops, live music, DJs, photo booth, party buses, live art at the Graffiti Truck Gallery, Charlie Brown Christmas trees)" />
              <Scale value={a.entertainment} onChange={(v) => set("entertainment", v)} low="Very bad" high="Very good" />
            </Card>
            <Card>
              <Field label="What types of vendors or activities would you like to see more or less of?">
                <TextArea value={a.moreOrLess} onChange={(v) => set("moreOrLess", v)} />
              </Field>
            </Card>
            {DJS.some((d) => a.dates.includes(d.date)) && (
              <Card>
                <Question label="MUSIC VARIETY: Please let us know if you noticed any connection between the music and sales in Lot 2." />
                <div className="mt-4 space-y-4">
                  {DJS.filter((d) => a.dates.includes(d.date)).map((d) => (
                    <fieldset key={d.key}>
                      <legend className="text-sm font-semibold text-cream">{d.label}</legend>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {MUSIC_SALES.map((m) => (
                          <label key={m.value} className="choice justify-center text-center">
                            <input
                              type="radio"
                              name={`music-${d.key}`}
                              checked={a.musicVariety[d.key] === m.value}
                              onChange={() => set("musicVariety", { ...a.musicVariety, [d.key]: m.value })}
                            />
                            {m.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </Card>
            )}
            <Card>
              <Question label="MUSIC VOLUME: How were your sales influenced by music / sound?" />
              <div className="mt-3 grid gap-2">
                {VOLUME.map((v) => (
                  <Check key={v.value} label={v.label} checked={a.volume.includes(v.value)} onChange={() => toggle("volume", v.value)} />
                ))}
              </div>
              <OtherText value={a.volumeOther} onChange={(v) => set("volumeOther", v)} />
            </Card>
            <Card>
              <Field label="Please share any additional comments about music / sound.">
                <TextArea value={a.musicComments} onChange={(v) => set("musicComments", v)} />
              </Field>
            </Card>
          </>
        )}

        {step === 3 && (
          <>
            <Section title="Location" />
            <Card>
              <div className="space-y-3 text-sm leading-relaxed text-cream sm:text-base">
                <p>
                  The La Marqueta complex runs from 111th–119th streets under the Park Avenue Viaduct. It is owned and operated by the
                  City of New York & NYC Economic Development Corporation.
                </p>
                <p>
                  Each year the market has changed its footprint due to various factors, including the Park Avenue Viaduct Replacement
                  Project, a construction project that is replacing the 130-year-old Metro-North train tracks. This construction has
                  included tearing down La Placita, the structure between 115th–116th streets where the Harlem Night Market previously
                  took place. After the MTA tore down La Placita, the EDC relocated Urban Garden Center to 111th Street, and the market
                  space to 112th Street, where they installed the yellow and orange storage containers in Lot 2.
                </p>
                <p>
                  This year the market ran in Lot 2 at 112th Street, the Urban Garden Center on 111th Street, and La Marqueta&rsquo;s
                  year-round market at 115th Street. We have done our best as market organizers to meet the challenges of this space.
                  Please share your ideas below.
                </p>
              </div>
            </Card>
            <Card>
              <Question label="In order of importance, which of these strategies most helped your sales at this year's market? (1 is most important)" />
              <div className="mt-4 space-y-4">
                {STRATEGIES.map((s) => (
                  <fieldset key={s.key}>
                    <legend className="text-sm font-semibold text-cream">{s.label}</legend>
                    <div className="mt-2 grid grid-cols-5 gap-1.5">
                      {RANKS.map((r) => (
                        <label key={r.value} title={r.label} className="choice justify-center px-1 text-center">
                          <input
                            type="radio"
                            name={`rank-${s.key}`}
                            checked={a.strategies[s.key] === r.value}
                            onChange={() => set("strategies", { ...a.strategies, [s.key]: r.value })}
                            className="sr-only"
                          />
                          <span className="font-bold">{r.value}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
                <p className="text-xs text-muted">1 = most important · 3 = moderately important · 5 = least important</p>
              </div>
            </Card>
            <Card>
              <Field label={'If you selected "Other" or have additional ideas to share, please add them here.'}>
                <TextArea value={a.strategyIdeas} onChange={(v) => set("strategyIdeas", v)} />
              </Field>
            </Card>
            <Card>
              <Field label="LOCATION BEST THINGS: What did you like best about the location of this year's winter market?">
                <TextArea value={a.locationBest} onChange={(v) => set("locationBest", v)} />
              </Field>
            </Card>
            <Card>
              <Field label="LOCATION CHALLENGES: What could be improved to make this location & layout better for vendors?">
                <TextArea value={a.locationChallenges} onChange={(v) => set("locationChallenges", v)} />
              </Field>
            </Card>
          </>
        )}

        {step === 4 && (
          <>
            <Section title="Takeaways" />
            <Card>
              <p className="text-sm leading-relaxed text-cream sm:text-base">
                The Harlem Night Market is organized by TBo Harlem and Uptown Grand Central, neither of which profit from the event.
                (You know we are doing the best we can!) If you have suggestions to improve for the future, please share them here
                constructively.
              </p>
            </Card>
            <Card>
              <Field label="COMMUNICATION / ORGANIZATION: What did you like about the communication and logistics shared with vendors prior to the event? What would you improve in future years?">
                <TextArea value={a.communication} onChange={(v) => set("communication", v)} />
              </Field>
            </Card>
            <Card>
              <Field label="MARKETING / PROMOTION: What did you like about the marketing and promotion of vendors and the event? What would you improve in future years?">
                <TextArea value={a.marketing} onChange={(v) => set("marketing", v)} />
              </Field>
            </Card>
            <Card>
              <Field label="OVERALL BEST THINGS: What did you like the best about vending at the Harlem Night Market at La Marqueta?" required error={errors.overallBest}>
                <TextArea value={a.overallBest} onChange={(v) => set("overallBest", v)} />
              </Field>
            </Card>
            <Card>
              <Field label="OVERALL CHALLENGES: What are your toughest challenges in vending at the Harlem Night Market at La Marqueta?" required error={errors.overallChallenges}>
                <TextArea value={a.overallChallenges} onChange={(v) => set("overallChallenges", v)} />
              </Field>
            </Card>
            <Card>
              <Question label="Would you like to participate in another Harlem Night Market event?" />
              <div className="mt-3 grid gap-2">
                {AGAIN.map((v) => (
                  <Check key={v.value} label={v.label} checked={a.again.includes(v.value)} onChange={() => toggle("again", v.value)} />
                ))}
              </div>
              <OtherText value={a.againOther} onChange={(v) => set("againOther", v)} />
            </Card>
            {(a.again.includes("other-location") || a.againOther.trim() !== "") && (
              <Card>
                <Field label="OTHER LOCATIONS: Please suggest your ideas for additional locations." required error={errors.otherLocations}>
                  <TextArea value={a.otherLocations} onChange={(v) => set("otherLocations", v)} />
                </Field>
              </Card>
            )}
            <Card>
              <Question label="Uptown Grand Central and TBo Harlem work to keep this market free or at low cost to vendors. However, future funding is always uncertain. Should we be unable to raise funding for future events at this location or other locations, would you be willing to chip in a vendor fee? Please select all that apply." />
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {FEES.map((v) => (
                  <Check key={v.value} label={v.label} checked={a.fees.includes(v.value)} onChange={() => toggle("fees", v.value)} />
                ))}
              </div>
            </Card>
            <Card>
              <Field label="Please share any additional thoughts." required error={errors.thoughts}>
                <TextArea value={a.thoughts} onChange={(v) => set("thoughts", v)} />
              </Field>
            </Card>
          </>
        )}

        {Object.keys(errors).length > 0 && <p className="text-sm font-semibold text-danger">Please fix the answers marked above.</p>}
        {formError && <p className="text-sm font-semibold text-danger">{formError}</p>}

        <div className="flex items-center gap-3 pt-2">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="btn-secondary px-6 py-3 text-base">
              Back
            </button>
          )}
          <button type="submit" disabled={status === "sending"} className="btn-primary">
            {step < STEPS.length - 1 ? "Continue »" : status === "sending" ? "Sending..." : "Submit"}
          </button>
          <span className="ml-auto text-xs text-muted">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
      </form>
    </div>
  );
}

function Section({ title }: { title: string }) {
  return <h2 className="rounded-t-xl bg-orange px-5 py-3 font-display text-2xl uppercase tracking-wide text-navy-deep">{title}</h2>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-line bg-panel px-5 py-5">{children}</div>;
}

function Question({ label, required, error }: { label: string; required?: boolean; error?: string }) {
  return (
    <>
      <p className="font-semibold leading-snug text-cream">
        {label}
        {required && <span className="text-pink"> *</span>}
      </p>
      {error && <p className="field-error">{error}</p>}
    </>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block font-semibold leading-snug text-cream">
        {label}
        {required && <span className="text-pink"> *</span>}
      </span>
      {children}
      {error && <span className="field-error block">{error}</span>}
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="choice">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

function OtherText({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-2 flex items-center gap-3">
      <span className="shrink-0 text-sm text-cream">Other:</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={300} className="field-input py-2" />
    </label>
  );
}

function TextArea({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} maxLength={3000} className="field-input" />;
}

// 1-10 rating, wraps onto two rows of five on phones.
function Scale({ value, onChange, low, high }: { value: number | null; onChange: (v: number | null) => void; low: string; high: string }) {
  return (
    <div className="mt-3">
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <label key={n} className="choice justify-center px-1">
            <input type="radio" checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span className="font-bold">{n}</span>
          </label>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>1 = {low}</span>
        {value !== null && (
          <button type="button" onClick={() => onChange(null)} className="underline">
            Clear selection
          </button>
        )}
        <span>10 = {high}</span>
      </div>
    </div>
  );
}
