import { z } from "zod";
import { events } from "./events";
import { CATEGORIES, isFoodVendor } from "./schema";

export { CATEGORIES as VENDOR_TYPES, isFoodVendor };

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
  { value: "ugc-plaza", label: "Yes, I'd be interested in exploring smaller pop-up opportunities in the community by Uptown Grand Central and/or TBo Harlem." },
  { value: "other-location", label: "Yes, and I have a suggestion for another location (please list it below)." },
  { value: "no", label: "No." },
] as const;

// Takeaways: each rated 1-10, the same scale as the other pages.
export const TAKEAWAY_RATINGS = [
  { key: "organization", label: "Organization" },
  { key: "communication", label: "Communication" },
  { key: "execution", label: "Execution" },
  { key: "marketing", label: "Marketing & Promotion" },
] as const;

export const FEE_COMPARE = [
  { value: "much-lower", label: "Much lower than other markets" },
  { value: "lower", label: "Somewhat lower" },
  { value: "same", label: "About the same" },
  { value: "higher", label: "Somewhat higher" },
  { value: "much-higher", label: "Much higher than other markets" },
  { value: "none", label: "I don't vend at other markets" },
] as const;

export const FEE_SALES = [
  { value: "small", label: "The fee was small compared to my sales" },
  { value: "fair", label: "The fee was fair for my sales" },
  { value: "high", label: "The fee was high compared to my sales" },
  { value: "not-covered", label: "My sales didn't cover the fee" },
] as const;

export const FEE_WILLING = [
  { value: "35-50", label: "$35–50" },
  { value: "50-75", label: "$50–75" },
  { value: "75-100", label: "$75–100" },
] as const;

export const PRICE_POINT = [
  { value: "yes", label: "Yes, I could do that" },
  { value: "maybe", label: "Maybe, I'd like to learn more" },
  { value: "no", label: "No" },
] as const;

export const FOODIE_PASS = [
  { value: "yes", label: "Yes, I could create a $5 offering" },
  { value: "maybe", label: "Maybe, I'd like to learn more" },
  { value: "no", label: "No" },
] as const;

export const PREPARATION = [
  { value: "over", label: "Over prepared (brought too much)" },
  { value: "under", label: "Under prepared (didn't bring enough)" },
  { value: "right", label: "Got it just right" },
] as const;

export const CUSTOMERS = [
  { value: "50-100", label: "50–100" },
  { value: "100-200", label: "100–200" },
  { value: "200-300", label: "200–300" },
  { value: "300+", label: "300+" },
] as const;

export const SOLD_OUT = [
  { value: "1", label: "1st hour" },
  { value: "2", label: "2nd hour" },
  { value: "3", label: "3rd hour" },
  { value: "4", label: "4th hour" },
  { value: "no", label: "I didn't sell out" },
] as const;

// Old fee question (asked before Dec 22, 2026). Kept so earlier answers still show in admin and exports.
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
const pick = <T extends readonly { value: string }[]>(list: T) =>
  z.enum(list.map((v) => v.value) as [string, ...string[]]).nullable().optional().default(null);
const dateIds = SURVEY_DATES.map((d) => d.id) as [string, ...string[]];

export const surveySchema = z
  .object({
    email: z.email("Enter a valid email address").max(254),
    name: required("Enter your name or business name", 200),
    vendorTypes: z.array(z.enum(CATEGORIES)).min(1, "Choose at least one"),
    vendorTypeOther: text(200),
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
    communication: text(), // old free-text question, replaced by ratings
    marketing: text(), // old free-text question, replaced by ratings
    ratings: z.record(z.string(), z.number().int().min(1).max(10)).optional().default({}),
    ratingsComments: text(),
    overallBest: required("Please answer this question"),
    overallChallenges: required("Please answer this question"),
    again: z.array(z.enum(AGAIN.map((v) => v.value) as [string, ...string[]])).optional().default([]),
    againOther: text(300),
    otherLocations: text(),
    fees: z.array(z.enum(FEES.map((v) => v.value) as [string, ...string[]])).optional().default([]),
    feeCompare: pick(FEE_COMPARE),
    feeSales: pick(FEE_SALES),
    feeImportance: rating,
    feeWilling: pick(FEE_WILLING),
    valueRating: rating,
    supportIdeas: text(),
    pricePoint: pick(PRICE_POINT),
    menuItems: text(60),
    bestSeller: text(300),
    foodiePass: pick(FOODIE_PASS),
    preparation: pick(PREPARATION),
    customersPrepared: pick(CUSTOMERS),
    soldOut: z.array(z.enum(SOLD_OUT.map((v) => v.value) as [string, ...string[]])).optional().default([]), // old, before per-date
    soldOutByDate: z.record(z.string(), z.enum(SOLD_OUT.map((v) => v.value) as [string, ...string[]])).optional().default({}),
    pricingComments: text(),
    likelyAgain: rating,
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

// Answers saved before a question was added don't have it; fill in blanks so admin and exports can read them.
export const NEW_ANSWER_DEFAULTS: Partial<SurveyAnswers> = {
  vendorTypes: [],
  vendorTypeOther: "",
  ratings: {},
  ratingsComments: "",
  feeCompare: null,
  feeSales: null,
  feeImportance: null,
  feeWilling: null,
  valueRating: null,
  supportIdeas: "",
  pricePoint: null,
  menuItems: "",
  bestSeller: "",
  foodiePass: null,
  preparation: null,
  customersPrepared: null,
  soldOut: [],
  soldOutByDate: {},
  pricingComments: "",
  likelyAgain: null,
  fees: [],
  communication: "",
  marketing: "",
};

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
