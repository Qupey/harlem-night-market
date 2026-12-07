import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandLockup, SiteFooter } from "@/components/Brand";
import { defaultEventSlug, getEvent } from "@/lib/events";
import { SURVEY_TITLE } from "@/lib/survey";
import { isSurveyOpen } from "@/lib/survey-store";
import { SurveyForm } from "./SurveyForm";

export const metadata: Metadata = {
  title: `${SURVEY_TITLE} | Harlem Night Market`,
  description: "Tell us how the 2026 Harlem Night Market went for you.",
  robots: { index: false, follow: false },
};

export default function SurveyPage() {
  const event = getEvent(defaultEventSlug)!;
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-6 pt-8 sm:px-6 sm:pt-12">
        <div className="flex justify-center">
          <BrandLockup event={event} size="sm" href="/" />
        </div>
        <h1 className="display mt-8 text-center text-5xl text-orange sm:text-6xl">{SURVEY_TITLE}</h1>
        <Suspense fallback={<p className="mt-8 text-center text-muted">Loading...</p>}>
          <SurveyGate />
        </Suspense>
      </main>
      <SiteFooter event={event} />
    </>
  );
}

async function SurveyGate() {
  await connection();
  if (!(await isSurveyOpen())) {
    return (
      <p className="mx-auto mt-10 max-w-xl rounded-xl border border-line bg-panel px-5 py-8 text-center text-lg text-cream">
        The vendor survey isn&rsquo;t open right now.
      </p>
    );
  }
  return <SurveyForm />;
}
