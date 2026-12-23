"use client";

import { useActionState, useState } from "react";
import { sendSurveyAction, type SurveySendResult } from "./actions";

type Recipient = { id: string; name: string; contact: string; types: string };

// Picking vendors (all, or by name), writing the email, previewing, testing and sending the survey.
export function SurveySender({
  recipients,
  audience,
  audienceLabel,
  testTo,
  defaultSubject,
  defaultBody,
}: {
  recipients: Recipient[];
  audience: Record<string, string>;
  audienceLabel: string;
  testTo: string;
  defaultSubject: string;
  defaultBody: string;
}) {
  const [state, action, pending] = useActionState<SurveySendResult, FormData>(sendSurveyAction, { kind: "idle" });
  const [picked, setPicked] = useState<Set<string>>(() => new Set(recipients.map((r) => r.id)));
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [to, setTo] = useState(testTo);
  const [confirming, setConfirming] = useState(false);
  const count = picked.size;

  if (state.kind === "sent") {
    return (
      <section className="mt-6 rounded-2xl border border-teal bg-teal/10 p-5 text-cream">
        <h2 className="text-lg font-extrabold">
          Survey sent to {state.sent} vendor{state.sent === 1 ? "" : "s"}.
        </h2>
        {state.failed.length > 0 && (
          <p className="mt-2 text-pink">
            {state.failed.length} didn&apos;t send: {state.failed.join(", ")}. Check the Resend dashboard, then send to them again by
            ticking only those vendors.
          </p>
        )}
        <a href="/admin/survey/send" className="btn-secondary mt-4 inline-block">
          Send to more vendors
        </a>
      </section>
    );
  }

  const q = search.trim().toLowerCase();
  const shown = q ? recipients.filter((r) => `${r.name} ${r.contact}`.toLowerCase().includes(q)) : recipients;
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setAll = (on: boolean) =>
    setPicked((s) => {
      const next = new Set(s);
      for (const r of shown) {
        if (on) next.add(r.id);
        else next.delete(r.id);
      }
      return next;
    });

  return (
    <form action={action} className="mt-6 space-y-5">
      {Object.entries(audience).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="include" value={id} />
      ))}
      <input type="hidden" name="expected" value={count} />

      <section className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-extrabold text-cream">
          {count} of {recipients.length} vendor{recipients.length === 1 ? "" : "s"} ticked ({audienceLabel})
        </h2>
        {recipients.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No vendors match. Change the choices above.</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a vendor by name"
                className="field-input max-w-xs py-1.5"
              />
              <button type="button" onClick={() => setAll(true)} className="text-sm text-teal underline">
                Tick {q ? "these" : "all"}
              </button>
              <button type="button" onClick={() => setAll(false)} className="text-sm text-muted underline">
                Untick {q ? "these" : "all"}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">To send to one or a few vendors: Untick all, find each by name and tick them.</p>
            <ul className="mt-3 grid max-h-96 gap-1 overflow-y-auto text-sm sm:grid-cols-2">
              {shown.map((r) => (
                <li key={r.id}>
                  <label className="flex items-center gap-2 text-cream">
                    <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="accent-orange" />
                    <span>
                      {r.name} <span className="text-muted">· {r.contact}</span>
                      {r.types && <span className="block text-xs text-muted">{r.types}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {count > 100 && (
        <p className="rounded-lg border border-gold bg-gold/10 px-4 py-3 text-sm text-gold">
          Resend&apos;s free plan sends up to 100 emails a day, so some of these {count} may fail. Send to 100 or fewer today and the
          rest tomorrow (vendors who already answered are left out automatically).
        </p>
      )}

      <label className="block">
        <span className="field-label">Subject</span>
        <input className="field-input" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} required />
      </label>
      <label className="block">
        <span className="field-label">Message</span>
        <textarea className="field-input" name="body" rows={8} value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} required />
        <span className="mt-1 block text-xs text-muted">
          Starts with &quot;Hi [contact name],&quot;, then your message, a &quot;Take the vendor survey&quot; button, and the Harlem Night
          Market sign-off. Type {"{business_name}"} to put in each vendor&apos;s business name.
        </span>
      </label>

      <div className="flex flex-wrap items-end gap-3">
        <button type="submit" name="intent" value="preview" disabled={pending} className="btn-secondary disabled:opacity-40">
          Preview
        </button>
        <label className="block">
          <span className="field-label">Test address</span>
          <input className="field-input py-1.5" type="email" name="testTo" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="submit" name="intent" value="test" disabled={pending} className="btn-secondary disabled:opacity-40">
          Send me a test
        </button>
        {!confirming && (
          <button
            type="button"
            disabled={pending || count === 0 || !subject.trim() || !body.trim()}
            onClick={() => setConfirming(true)}
            className="btn-primary px-5 py-2 text-sm disabled:opacity-40"
          >
            Send to {count} vendor{count === 1 ? "" : "s"}
          </button>
        )}
      </div>

      {confirming && (
        <div className="rounded-lg border border-gold bg-gold/10 px-4 py-3 text-sm text-gold">
          <p>
            Email the survey to {count} vendor{count === 1 ? "" : "s"}? Each gets their own email. This can&apos;t be undone.
          </p>
          <div className="mt-2 flex gap-2">
            <button type="submit" name="intent" value="send" disabled={pending} className="btn-primary px-4 py-1.5 text-sm disabled:opacity-40">
              {pending ? "Sending..." : `Yes, send to ${count}`}
            </button>
            <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="px-3 py-1.5 text-sm text-muted hover:text-cream">
              Not now
            </button>
          </div>
        </div>
      )}

      {state.kind === "error" && (
        <p role="alert" className="text-sm font-semibold text-pink">
          {state.text}
        </p>
      )}
      {state.kind === "test" && (
        <p role="status" className={`text-sm font-semibold ${state.ok ? "text-teal" : "text-pink"}`}>
          {state.text}
        </p>
      )}
      {state.kind === "preview" && (
        <section className="rounded-2xl border border-line bg-panel p-4">
          <p className="text-sm text-muted">
            Preview for the first ticked vendor · Subject: <strong className="text-cream">{state.subject}</strong>
          </p>
          <iframe title="Email preview" sandbox="" srcDoc={state.html} className="mt-3 h-[480px] w-full rounded-lg bg-white" />
        </section>
      )}
    </form>
  );
}
