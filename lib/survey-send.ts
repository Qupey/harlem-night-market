import "server-only";
import { CATEGORIES } from "./schema";
import type { StoredApplication } from "./store";
import type { SurveyResponse } from "./survey";

// Who the survey email on /admin/survey/send goes to. Kept in the page's URL and worked out again
// on the server when sending, so the browser can only pick from this list.

export const SURVEY_GROUPS = {
  paid: "Paid vendors (worked the market)",
  accepted: "All accepted vendors",
  all: "Everyone who applied (not declined)",
} as const;

export type SurveyAudience = { group: keyof typeof SURVEY_GROUPS; type: string; skipAnswered: boolean };

export const SURVEY_DEFAULT_SUBJECT = "How was your Harlem Night Market? Take our vendor survey";
export const SURVEY_DEFAULT_BODY = `Thank you for being part of the 2026 Harlem Night Market! We'd love to hear how this season went for {business_name}.

The survey takes about 10 minutes. Your answers help us raise funds to keep vendor costs low, and help us plan future markets, including the Uptown Shakespeare Pop Up Market in July.`;

export function parseSurveyAudience(get: (key: string) => string | null | undefined): SurveyAudience {
  const group = get("group") ?? "";
  const type = get("type") ?? "";
  return {
    group: group in SURVEY_GROUPS ? (group as SurveyAudience["group"]) : "paid",
    type: (CATEGORIES as readonly string[]).includes(type) ? type : "",
    // On unless the page sent "0", so a fresh page leaves out vendors who already answered.
    skipAnswered: get("skip") !== "0",
  };
}

export function describeSurveyAudience(a: SurveyAudience): string {
  return [SURVEY_GROUPS[a.group], a.type, a.skipAnswered && "not yet answered"].filter(Boolean).join(" · ");
}

function matches(app: StoredApplication, a: SurveyAudience): boolean {
  if (app.status === "rejected") return false;
  if (a.group === "paid" && !app.paid) return false;
  if (a.group === "accepted" && app.status !== "accepted") return false;
  if (a.type && !(app.categories ?? []).includes(a.type as (typeof CATEGORIES)[number])) return false;
  return true;
}

// One email per address, in business-name order.
export function surveyRecipients(apps: StoredApplication[], responses: SurveyResponse[] | null, a: SurveyAudience): StoredApplication[] {
  const answered = new Set((responses ?? []).map((r) => r.email.trim().toLowerCase()));
  const seen = new Set<string>();
  return apps
    .filter((app) => matches(app, a))
    .filter((app) => {
      const email = app.email.trim().toLowerCase();
      if (!email || seen.has(email)) return false;
      if (a.skipAnswered && answered.has(email)) return false;
      seen.add(email);
      return true;
    })
    .sort((x, y) => x.businessName.localeCompare(y.businessName, "en", { sensitivity: "base" }));
}
