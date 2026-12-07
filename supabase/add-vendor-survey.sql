-- Post-market vendor survey (/survey, results at /admin/survey).
-- Paste into the Supabase SQL Editor and run. Safe to run more than once.
-- One row per vendor email per survey; sending the survey again replaces the earlier answers.
create table if not exists public.vendor_survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_key text not null,                    -- e.g. 'holiday-2026'
  email text not null,                         -- lowercase
  name text not null,
  application_id uuid references public.vendor_applications (id) on delete set null, -- matched by email
  answers jsonb not null default '{}',
  submitted_at timestamptz not null default now(),
  unique (survey_key, email)
);
create index if not exists vendor_survey_responses_key_idx on public.vendor_survey_responses (survey_key, submitted_at desc);

-- Row Level Security on, with no policies: only the website's server (secret key) can read or write.
alter table public.vendor_survey_responses enable row level security;
