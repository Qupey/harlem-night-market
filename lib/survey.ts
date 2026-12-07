import { z } from "zod";
import { events } from "./events";

// The post-market vendor survey (/survey): questions, choices and validation. Shared by the
// public form, the submit API and the admin results page. Edit the lists here to change the survey.

export const SURVEY_KEY = "holiday-2026";
export const SURVEY_TITLE = "2026 Harlem Night Market Vendor Survey";

const EVENT = events[0];
export const SURVEY_DATES = EVENT.dates.map((d) => ({ id: d.id, label: d.label.replace(/,\s*\d{4}$/, "") })); // "Saturday, December 5"

export const TRANSACTIONS = ["Cash", "Stripe", "Square", "CashApp", "Zelle", "PayPal"] as const;

// Lot 2 DJs, one row per market date (only the dates a vendor was there are shown).
export const DJS = [
  { key: "dec5", date: "2026-12-05", label: "DJs Delaceiba & Buddy of Uptown Vinyl Supreme (December 5th)" },
  { key: "dec12", date: "2026-12-12", label: "Ted Smooth (December 12th)" },
  { key: "dec19", date: "2026-12-19", label: "Stormin' Norman (December 19th)" },
] as const;
export const MUSIC_SALES = [
  { value: "best", label: "Best sales" },
  { value: "moderate", label: "Moderate sales" },
  { value: "low", label: "Low sales" },
] as const;

export const VOLUME = [
  { value: "too-loud", label: "The volume was too loud." },
  { value: "too-quiet", label: "The volume was too quiet." },
  { value: "just-right", label: "The volume was just right." },
  { value: "variable", label: "The volume was variable depending on day, performer and/or my distance from DJs / performers." },
] as const;

export const STRATEGIES = [
  { key: "handwarmers", label: "Handwarmers that were free for all customers" },
  { key: "bucks", label: "La Marqueta Bucks punchcard, for customers that visited all parts of the market" },
  { key: "buses", label: "Busta Bounce party buses, to help customers circulate" },
  { key: "activities", label: "The diversity of activities, across all parts of the market" },
  { key: "signage", label: "Signage & maps, in all parts of the market" },
  { key: "other", label: "Other" },
] as const;
export const RANKS = [
  { value: 1, label: "1 – Most important" },
  { value: 2, label: "2" },
  { value: 3, label: "3 – Moderately important" },
  { value: 4, label: "4" },
  { value: 5, label: "5 – Least important" },
] as const;

export const AGAIN = [
  { value: "winter", label: "Yes, I like the format as a winter holiday market." },
  { value: "warmer", label: "Yes, I'd like to see the same format at Lot 2 and Urban Garden Center, except in warmer weather." },
  {
    value: "shakespeare",
    label:
      "Yes, I'd be interested in the Uptown Shakespeare Pop Up Market at Marcus Garvey Park (July) that the Harlem Night Market produces in partnership with the Classical Theatre of Harlem.",
  },
  { value: "ugc-plaza", label: "Yes, I'd be interested in exploring smaller pop-ups at Uptown Grand Central's community plaza at 124th Street & Park Avenue." },
  { value: "other-location", label: "Yes, and I have a suggestion for another location (please list it below)." },
  { value: "no", label: "No." },
] as const;

export const FEES = [
  { value: "25-50", label: "Yes, $25–50." },
  { value: "50-100", label: "Yes, $50–100." },
  { value: "100-250", label: "Yes, $100–250." },
  { value: "250-500", label: "Yes, $250–500." },
  { value: "no", label: "No." },
] as const;

const text = (max = 3000) => z.string().trim().max(max).optional().default("");
const required = (msg: string, max = 3000) => z.string().trim().min(1, msg).max(max);
const rating = z.number().int().min(1).max(10).nullable().optional().default(null);
const dateIds = SURVEY_DATES.map((d) => d.id) as [string, ...string[]];

export const surveySchema = z
  .object({
    email: z.email("Enter a valid email address").max(254),
    name: required("Enter your name or business name", 200),
    dates: z.array(z.enum(dateIds)).min(1, "Choose at least one date"),
    sales: z.record(z.string(), z.object({ amount: text(60), rating })).optional().default({}),
    transactions: z.array(z.enum(TRANSACTIONS)).optional().default([]),
    transactionsOther: text(200),
    preferredMethod: text(300),
    entertainment: rating,
    moreOrLess: text(),
    musicVariety: z.record(z.string(), z.enum(["best", "moderate", "low"])).optional().default({}),
    volume: z.array(z.enum(VOLUME.map((v) => v.value) as [string, ...string[]])).optional().default([]),
    volumeOther: text(300),
    musicComments: text(),
    strategies: z.record(z.string(), z.number().int().min(1).max(5)).optional().default({}),
    strategyIdeas: text(),
    locationBest: text(),
    locationChallenges: text(),
    communication: text(),
    marketing: text(),
    overallBest: required("Please answer this question"),
    overallChallenges: required("Please answer this question"),
    again: z.array(z.enum(AGAIN.map((v) => v.value) as [string, ...string[]])).optional().default([]),
    againOther: text(300),
    otherLocations: text(),
    fees: z.array(z.enum(FEES.map((v) => v.value) as [string, ...string[]])).optional().default([]),
    thoughts: required("Please answer this question"),
  })
  .superRefine((a, ctx) => {
    for (const d of a.dates) {
      if (!a.sales[d]?.amount) {
        ctx.addIssue({ code: "custom", path: ["sales", d, "amount"], message: "Enter your sales for this date (or N/A)" });
      }
    }
    if ((a.again.includes("other-location") || a.againOther) && !a.otherLocations) {
      ctx.addIssue({ code: "custom", path: ["otherLocations"], message: "Please tell us the location you have in mind" });
    }
  });

export type SurveyAnswers = z.infer<typeof surveySchema>;

export type SurveyResponse = {
  id: string;
  surveyKey: string;
  email: string;
  name: string;
  applicationId: string | null;
  answers: SurveyAnswers;
  submittedAt: string;
};

// "$1,250" / "1250" / "about 900" -> 1250 / 900; "N/A" -> null.
export function salesNumber(amount: string | undefined): number | null {
  const m = (amount ?? "").replace(/,/g, "").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}
