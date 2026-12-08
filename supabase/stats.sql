-- Contatore di utilizzo anonimo di Poke Report.
-- Salva solo totali per giorno: "2026-12-08 · pagina · lab · 23". Nessun account, indirizzo, telefono o orario preciso.
-- Il sito chiama count_usage() (anche senza account); i conteggi li legge solo chi è in stats_admins.
--
-- Come si usa: in Supabase apri SQL Editor → New query, incolla questo file, sostituisci LA-TUA-EMAIL (in fondo) con
-- l'email del tuo account Poke Report e premi Run. L'email resta nel tuo database: non scriverla in questo file su GitHub.

create table if not exists public.usage_daily (
  day  date not null,
  kind text not null check (kind in ('open', 'page', 'act')),
  name text not null,
  n    integer not null default 0,
  primary key (day, kind, name)
);
alter table public.usage_daily enable row level security;

create table if not exists public.stats_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.stats_admins enable row level security;
drop policy if exists "chi è admin lo sa" on public.stats_admins;
create policy "chi è admin lo sa" on public.stats_admins for select using (user_id = auth.uid());

drop policy if exists "solo gli admin leggono i conteggi" on public.usage_daily;
create policy "solo gli admin leggono i conteggi" on public.usage_daily for select
  using (exists (select 1 from public.stats_admins a where a.user_id = auth.uid()));

-- the site sends a small batch: [{"k":"page","n":"lab","c":2}, ...]; names are short words, at most 20 per item and 30 items
create or replace function public.count_usage(items jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare it jsonb; d date := (now() at time zone 'Europe/Rome')::date;
begin
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 30 then return; end if;
  for it in select * from jsonb_array_elements(items) loop
    if (it->>'k') in ('open', 'page', 'act') and coalesce(it->>'n', '') ~ '^[a-z0-9_-]{1,32}$' then
      insert into public.usage_daily (day, kind, name, n)
      values (d, it->>'k', it->>'n', least(greatest(coalesce((it->>'c')::int, 1), 1), 20))
      on conflict (day, kind, name) do update set n = public.usage_daily.n + excluded.n;
    end if;
  end loop;
end $$;
revoke all on function public.count_usage(jsonb) from public;
grant execute on function public.count_usage(jsonb) to anon, authenticated;

-- chi vede la sezione "Statistiche" nel profilo
insert into public.stats_admins (user_id)
select id from auth.users where lower(email) = lower('LA-TUA-EMAIL')
on conflict do nothing;
