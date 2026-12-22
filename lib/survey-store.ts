import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AdminTablesMissing, findOne, upsert } from "./admin-db";
import { NEW_ANSWER_DEFAULTS, type SurveyAnswers, type SurveyResponse } from "./survey";

// Vendor survey storage: the vendor_survey_responses table (supabase/add-vendor-survey.sql), or
// ./data/survey-responses.json without Supabase. One response per email per survey: sending
// the survey again replaces the earlier answers. Whether the survey is open is kept in
// admin_settings (closed until an admin opens it).

const OPEN_KEY = "vendor_survey_open";

export class SurveyTableMissing extends Error {}

export async function isSurveyOpen(): Promise<boolean> {
  try {
    return (await findOne("admin_settings", { key: OPEN_KEY }))?.value === true;
  } catch (err) {
    if (err instanceof AdminTablesMissing) return false;
    throw err;
  }
}

export async function setSurveyOpen(open: boolean): Promise<void> {
  await upsert("admin_settings", { key: OPEN_KEY, value: open, updated_at: new Date().toISOString() }, "key");
}

const supabaseOn = () => !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SECRET_KEY;
let client: SupabaseClient | undefined;
const db = () =>
  (client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
const tableMissing = (e: { code?: string; message: string }) =>
  ["42P01", "PGRST205"].includes(e.code ?? "") || /vendor_survey_responses/.test(e.message);

type Row = {
  id: string;
  survey_key: string;
  email: string;
  name: string;
  application_id: string | null;
  answers: SurveyAnswers;
  submitted_at: string;
};
const fromRow = (r: Row): SurveyResponse => ({
  id: r.id,
  surveyKey: r.survey_key,
  email: r.email,
  name: r.name,
  applicationId: r.application_id,
  answers: { ...NEW_ANSWER_DEFAULTS, ...r.answers } as SurveyAnswers,
  submittedAt: r.submitted_at,
});

const FILE = path.join(process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "survey-responses.json");
async function readLocal(): Promise<Row[]> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as Row[];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}
let queue: Promise<unknown> = Promise.resolve();

export async function saveSurveyResponse(
  r: Pick<SurveyResponse, "surveyKey" | "email" | "name" | "applicationId" | "answers">,
): Promise<void> {
  const row = {
    survey_key: r.surveyKey,
    email: r.email.toLowerCase(),
    name: r.name,
    application_id: r.applicationId,
    answers: r.answers,
    submitted_at: new Date().toISOString(),
  };
  if (supabaseOn()) {
    const { error } = await db().from("vendor_survey_responses").upsert(row, { onConflict: "survey_key,email" });
    if (error) {
      if (tableMissing(error)) throw new SurveyTableMissing(error.message);
      throw new Error(`Saving survey response failed: ${error.message}`);
    }
    return;
  }
  const job = queue.then(async () => {
    const rows = (await readLocal()).filter((x) => !(x.survey_key === row.survey_key && x.email === row.email));
    rows.push({ id: randomUUID(), ...row });
    await mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(rows, null, 2));
    await rename(tmp, FILE);
  });
  queue = job.catch(() => undefined);
  await job;
}

// Newest first. null: the table hasn't been created yet.
export async function listSurveyResponses(surveyKey: string): Promise<SurveyResponse[] | null> {
  if (supabaseOn()) {
    const { data, error } = await db()
      .from("vendor_survey_responses")
      .select("*")
      .eq("survey_key", surveyKey)
      .order("submitted_at", { ascending: false });
    if (error) {
      if (tableMissing(error)) return null;
      throw new Error(`Loading survey responses failed: ${error.message}`);
    }
    return (data as Row[]).map(fromRow);
  }
  return (await readLocal())
    .filter((r) => r.survey_key === surveyKey)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    .map(fromRow);
}
