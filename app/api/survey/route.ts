import { listApplications } from "@/lib/store";
import { isFoodVendor, SURVEY_KEY, surveySchema } from "@/lib/survey";
import { isSurveyOpen, saveSurveyResponse, SurveyTableMissing } from "@/lib/survey-store";

// Receives the vendor survey: POST { answers, hnm_ref, startedAt }. Refused while the survey is closed.
export async function POST(request: Request) {
  if (!(await isSurveyOpen())) {
    return Response.json({ error: "The vendor survey isn't open right now." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid submission." }, { status: 400 });

  // Spam traps, like the vendor application: a hidden field, and a survey finished faster than a person could.
  // Bots get a normal-looking success; nothing is saved.
  const startedAt = Number(body.startedAt);
  if (String(body.hnm_ref ?? "") !== "" || (startedAt > 0 && Date.now() - startedAt < 15000)) {
    console.warn("Vendor survey dropped by the spam check");
    return Response.json({ ok: true }, { status: 201 });
  }

  const parsed = surveySchema.safeParse(body.answers);
  if (!parsed.success) {
    return Response.json(
      { error: "Some answers need attention.", issues: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
      { status: 422 },
    );
  }
  const answers = parsed.data;
  // Only keep sales and music answers for the dates they were there.
  answers.sales = Object.fromEntries(Object.entries(answers.sales).filter(([d]) => answers.dates.includes(d)));
  answers.soldOutByDate = Object.fromEntries(Object.entries(answers.soldOutByDate).filter(([d]) => answers.dates.includes(d)));
  // Food-only pricing questions are only shown to food vendors.
  if (!isFoodVendor(answers.vendorTypes)) {
    answers.pricePoint = null;
    answers.menuItems = "";
    answers.foodiePass = null;
    answers.preparation = null;
    answers.customersPrepared = null;
  }

  const email = answers.email.trim().toLowerCase();
  const app = (await listApplications()).find((a) => a.email.trim().toLowerCase() === email);
  try {
    await saveSurveyResponse({ surveyKey: SURVEY_KEY, email, name: answers.name, applicationId: app?.id ?? null, answers });
  } catch (err) {
    if (err instanceof SurveyTableMissing) {
      return Response.json({ error: "The survey isn't set up yet. Please try again later." }, { status: 503 });
    }
    throw err;
  }
  return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
