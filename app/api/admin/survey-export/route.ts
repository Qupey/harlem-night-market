import { requireAdmin, unauthorized } from "@/lib/admin-auth";
import { SURVEY_KEY } from "@/lib/survey";
import { surveyCsv, surveyXlsx } from "@/lib/survey-export";
import { listSurveyResponses } from "@/lib/survey-store";

// Download the vendor survey responses. ?format=xlsx (default) or ?format=csv. Admins only.
export async function GET(request: Request) {
  if (!(await requireAdmin(request))) return unauthorized();
  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const rows = (await listSurveyResponses(SURVEY_KEY)) ?? [];
  const headers = {
    "Content-Disposition": `attachment; filename="vendor-survey-${SURVEY_KEY}.${format}"`,
    "Cache-Control": "no-store",
  };
  if (format === "csv") return new Response(surveyCsv(rows), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  return new Response(new Uint8Array(await surveyXlsx(rows)), {
    headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  });
}
