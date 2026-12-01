-- Blocco D (gruppo in diretta e segnalazioni condivise): incolla in Supabase → SQL Editor → New query → Run. Si può rieseguire.
-- ---------- group live (blocco D) ----------

-- Live updates: the site listens to changes of the tournaments it can read (the read policy above still applies).
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tournaments') then
    alter publication supabase_realtime add table public.tournaments;
  end if;
end $$;

-- Lab feedback ("Funziona" / "Non pertinente"): yours to write, readable by your group.
create table if not exists public.lab_feedback (
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  key        text not null,
  value      smallint not null check (value in (-1, 1)),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.lab_feedback enable row level security;
drop policy if exists "lab_feedback read"  on public.lab_feedback;
drop policy if exists "lab_feedback write" on public.lab_feedback;
create policy "lab_feedback read" on public.lab_feedback for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = lab_feedback.user_id and p.group_code is not null and p.group_code = public.my_group()));
create policy "lab_feedback write" on public.lab_feedback for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.lab_feedback from anon;
grant select, insert, update, delete on public.lab_feedback to authenticated;
