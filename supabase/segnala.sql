-- Segnalazioni ("Segnala un problema"): incolla in Supabase → SQL Editor → New query → Run. Si può rieseguire.
-- Only the Edge Function "segnala" writes and reads here (with the service role): no visitor can read the reports,
-- not even their own. Each report also becomes an issue in the private GitHub repository; if GitHub cannot be reached,
-- the whole report (screenshot and game included) stays in "payload".
create table if not exists public.bug_reports (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  app          text not null,
  page         text,
  message      text not null,
  user_id      uuid references auth.users(id) on delete set null,
  ip_hash      text,
  status       text not null default 'nuova',
  issue_number int,
  issue_url    text,
  error        text,
  payload      jsonb
);
create index if not exists bug_reports_ip on public.bug_reports (ip_hash, created_at);
alter table public.bug_reports enable row level security;
revoke all on public.bug_reports from anon, authenticated;
