import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentAdmin } from "@/lib/admin-auth";
import { emailConfigured } from "@/lib/payments";
import { CATEGORIES } from "@/lib/schema";
import { listApplications } from "@/lib/store";
import { SURVEY_KEY } from "@/lib/survey";
import {
  describeSurveyAudience,
  parseSurveyAudience,
  SURVEY_DEFAULT_BODY,
  SURVEY_DEFAULT_SUBJECT,
  SURVEY_GROUPS,
  surveyRecipients,
} from "@/lib/survey-send";
import { isSurveyOpen, listSurveyResponses } from "@/lib/survey-store";
import { AudienceForm } from "./AudienceForm";
import { SurveySender } from "./SurveySender";

export const metadata = { title: "Email the vendor survey | Harlem Night Market admin" };

// Emails the vendor survey link to vendors: a whole group, one vendor type, or vendors picked by name.
export default function SurveySendPage({ searchParams }: PageProps<"/admin/survey/send">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-gold">Harlem Night Market admin</p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="display text-4xl text-orange">Email the survey</h1>
        <Link href="/admin/survey" className="text-sm text-muted underline">
          ← Back to the vendor survey
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-muted">Loading vendors...</p>}>
        <Sender searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Sender({ searchParams }: Pick<PageProps<"/admin/survey/send">, "searchParams">) {
  await connection();
  const params = await searchParams;
  const audience = parseSurveyAudience((key) => {
    const v = params[key];
    return typeof v === "string" ? v : null;
  });
  const [apps, responses, open, admin] = await Promise.all([
    listApplications(),
    listSurveyResponses(SURVEY_KEY),
    isSurveyOpen(),
    currentAdmin(),
  ]);
  const recipients = surveyRecipients(apps, responses, audience);

  return (
    <>
      {!open && (
        <p className="mt-6 rounded-lg border border-pink bg-pink/10 px-4 py-3 text-sm text-cream">
          The survey is hidden right now, so vendors who click the link will see &ldquo;The vendor survey isn&apos;t open right
          now.&rdquo; Open it on the <Link href="/admin/survey" className="underline">vendor survey page</Link> before sending.
        </p>
      )}
      {!emailConfigured() && (
        <p className="mt-6 rounded-lg border border-gold bg-gold/10 px-4 py-3 text-sm text-cream">
          Email isn&apos;t set up yet (RESEND_API_KEY), so nothing can be sent.
        </p>
      )}
      <AudienceForm>
        <label className="block">
          <span className="field-label">Send to</span>
          <select name="group" defaultValue={audience.group} className="field-input">
            {Object.entries(SURVEY_GROUPS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="field-label">Vendor type</span>
          <select name="type" defaultValue={audience.type} className="field-input">
            <option value="">Any</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="field-label">Already answered</span>
          <select name="skip" defaultValue={audience.skipAnswered ? "1" : "0"} className="field-input">
            <option value="1">Leave them out</option>
            <option value="0">Include them</option>
          </select>
        </label>
        <noscript>
          <button type="submit" className="btn-secondary">
            Update
          </button>
        </noscript>
      </AudienceForm>
      <p className="mt-2 text-xs text-muted">
        Vendor type is what the vendor picked on their application. Declined vendors are never included. A vendor who applied twice
        gets one email.
      </p>
      <SurveySender
        // A new audience starts a fresh form, so the list and count always match.
        key={JSON.stringify(audience)}
        recipients={recipients.map((a) => ({
          id: a.id,
          name: a.businessName,
          contact: a.contactName,
          types: (a.categories ?? []).join(", "),
        }))}
        audience={{ group: audience.group, type: audience.type, skip: audience.skipAnswered ? "1" : "0" }}
        audienceLabel={describeSurveyAudience(audience)}
        testTo={admin?.via === "session" ? admin.email : ""}
        defaultSubject={SURVEY_DEFAULT_SUBJECT}
        defaultBody={SURVEY_DEFAULT_BODY}
      />
    </>
  );
}
