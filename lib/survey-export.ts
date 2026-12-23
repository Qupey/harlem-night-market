import "server-only";
import ExcelJS from "exceljs";
import {
  AGAIN,
  CUSTOMERS,
  DJS,
  FEE_COMPARE,
  FEE_SALES,
  FEE_WILLING,
  FEES,
  FOODIE_PASS,
  MUSIC_SALES,
  PREPARATION,
  PRICE_POINT,
  SOLD_OUT,
  STRATEGIES,
  SURVEY_DATES,
  TAKEAWAY_RATINGS,
  VOLUME,
  type SurveyResponse,
} from "./survey";

// One row per response, one column per question, for the CSV and Excel downloads.
const label = (list: readonly { value: string; label: string }[], v: string) => list.find((x) => x.value === v)?.label ?? v;
const one = (list: readonly { value: string; label: string }[], v: string | null | undefined) => (v ? label(list, v) : "");
const short = (l: string) => l.replace(/^\w+,\s*/, "");

export function surveyColumns(): { header: string; value: (r: SurveyResponse) => string | number | null }[] {
  return [
    { header: "Submitted", value: (r) => new Date(r.submittedAt).toLocaleString("en-US", { timeZone: "America/New_York" }) },
    { header: "Name", value: (r) => r.name },
    { header: "Email", value: (r) => r.email },
    { header: "Vendor type", value: (r) => [...(r.answers.vendorTypes ?? []), r.answers.vendorTypeOther].filter(Boolean).join(", ") },
    { header: "Dates", value: (r) => SURVEY_DATES.filter((d) => r.answers.dates.includes(d.id)).map((d) => short(d.label)).join(", ") },
    ...SURVEY_DATES.flatMap((d) => [
      { header: `Sales ${short(d.label)}`, value: (r: SurveyResponse) => r.answers.sales[d.id]?.amount ?? "" },
      { header: `Sales rating ${short(d.label)} (1-10)`, value: (r: SurveyResponse) => r.answers.sales[d.id]?.rating ?? null },
    ]),
    { header: "Transactions accepted", value: (r) => [...r.answers.transactions, r.answers.transactionsOther].filter(Boolean).join(", ") },
    { header: "Preferred transaction", value: (r) => r.answers.preferredMethod },
    { header: "Entertainment (1-10)", value: (r) => r.answers.entertainment ?? null },
    { header: "More or less of", value: (r) => r.answers.moreOrLess },
    ...DJS.map((d) => ({ header: `Music: ${d.label}`, value: (r: SurveyResponse) => (r.answers.musicVariety[d.key] ? label(MUSIC_SALES, r.answers.musicVariety[d.key]) : "") })),
    { header: "Music volume", value: (r) => [...r.answers.volume.map((v) => label(VOLUME, v)), r.answers.volumeOther].filter(Boolean).join(" | ") },
    { header: "Music comments", value: (r) => r.answers.musicComments },
    ...STRATEGIES.map((s) => ({ header: `Rank: ${s.label} (1 = most)`, value: (r: SurveyResponse) => r.answers.strategies[s.key] ?? null })),
    { header: "Other ideas", value: (r) => r.answers.strategyIdeas },
    { header: "Location best", value: (r) => r.answers.locationBest },
    { header: "Location challenges", value: (r) => r.answers.locationChallenges },
    ...TAKEAWAY_RATINGS.map((t) => ({ header: `${t.label} (1-10)`, value: (r: SurveyResponse) => r.answers.ratings?.[t.key] ?? null })),
    { header: "Ratings comments", value: (r) => r.answers.ratingsComments },
    { header: "Communication / organization (old question)", value: (r) => r.answers.communication },
    { header: "Marketing / promotion (old question)", value: (r) => r.answers.marketing },
    { header: "Overall best", value: (r) => r.answers.overallBest },
    { header: "Overall challenges", value: (r) => r.answers.overallChallenges },
    { header: "Fees vs other markets", value: (r) => one(FEE_COMPARE, r.answers.feeCompare) },
    { header: "Fees vs sales", value: (r) => one(FEE_SALES, r.answers.feeSales) },
    { header: "Importance of fees (1-10)", value: (r) => r.answers.feeImportance ?? null },
    { header: "Would happily pay", value: (r) => one(FEE_WILLING, r.answers.feeWilling) },
    { header: "Value of HNM (1-10)", value: (r) => r.answers.valueRating ?? null },
    { header: "Other ways to support vendors", value: (r) => r.answers.supportIdeas },
    { header: "$8-$14 menu item", value: (r) => one(PRICE_POINT, r.answers.pricePoint) },
    { header: "Menu items", value: (r) => r.answers.menuItems },
    { header: "Best seller", value: (r) => r.answers.bestSeller },
    { header: "$5 Foodie Pass", value: (r) => one(FOODIE_PASS, r.answers.foodiePass) },
    { header: "Preparation", value: (r) => one(PREPARATION, r.answers.preparation) },
    { header: "Brought food to serve (customers)", value: (r) => one(CUSTOMERS, r.answers.customersPrepared) },
    ...SURVEY_DATES.map((d) => ({ header: `Sold out ${short(d.label)}`, value: (r: SurveyResponse) => one(SOLD_OUT, r.answers.soldOutByDate?.[d.id]) })),
    { header: "Sold out (old question, any date)", value: (r) => (r.answers.soldOut ?? []).map((v) => label(SOLD_OUT, v)).join(", ") },
    { header: "Pricing comments", value: (r) => r.answers.pricingComments },
    { header: "Likely to return (1-10)", value: (r) => r.answers.likelyAgain ?? null },
    { header: "Participate again", value: (r) => [...r.answers.again.map((v) => label(AGAIN, v)), r.answers.againOther].filter(Boolean).join(" | ") },
    { header: "Other locations", value: (r) => r.answers.otherLocations },
    { header: "Vendor fee willing (old question)", value: (r) => (r.answers.fees ?? []).map((v) => label(FEES, v)).join(" | ") },
    { header: "Additional thoughts", value: (r) => r.answers.thoughts },
  ];
}

const csvCell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  // Quote, and stop spreadsheet apps from treating answers as formulas.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function surveyCsv(rows: SurveyResponse[]): string {
  const cols = surveyColumns();
  return [cols.map((c) => csvCell(c.header)).join(","), ...rows.map((r) => cols.map((c) => csvCell(c.value(r))).join(","))].join("\r\n");
}

export async function surveyXlsx(rows: SurveyResponse[]): Promise<Buffer> {
  const cols = surveyColumns();
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Survey responses", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = cols.map((c) => ({ header: c.header, width: Math.min(60, Math.max(14, c.header.length + 2)) }));
  sheet.getRow(1).font = { bold: true };
  for (const r of rows) sheet.addRow(cols.map((c) => c.value(r)));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
