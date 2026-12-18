-- Più gruppi per persona: incolla in Supabase → SQL Editor → New query → Run (dopo schema.sql e partite.sql). Si può rieseguire.
-- Each person can be in up to 5 groups (each with a code to join and a name everybody sees). You see the profiles, the
-- tournaments and the lab answers of whoever shares at least one group with you; the shared games of the groups you are in.
-- profiles.group_code stays: it is the group shown now (the one chosen in the menu of the Gruppo page), always one of yours.

create table if not exists public.groups (
  code       text primary key check (char_length(code) between 3 and 40),
  name       text not null check (char_length(name) between 1 and 40),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  user_id   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  code      text not null references public.groups(code) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (user_id, code)
);
create index if not exists group_members_code_idx on public.group_members (code);
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;

-- the groups of the caller, and whether someone shares at least one of them (read without re-entering the policies)
create or replace function public.my_groups() returns setof text
language sql stable security definer set search_path = public as $$
  select code from public.group_members where user_id = auth.uid()
$$;
create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members a join public.group_members b on a.code = b.code
                 where a.user_id = auth.uid() and b.user_id = other)
$$;
revoke all on function public.my_groups() from public, anon;
revoke all on function public.shares_group(uuid) from public, anon;
grant execute on function public.my_groups() to authenticated;
grant execute on function public.shares_group(uuid) to authenticated;

-- at most 5 groups each
create or replace function public.group_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.group_members where user_id = new.user_id) >= 5 then
    raise exception 'Sei già in 5 gruppi: esci da uno per entrare in un altro' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists group_limit on public.group_members;
create trigger group_limit before insert on public.group_members for each row execute function public.group_limit();

-- join a group by its code (made if nobody has it yet, with the name given or the code); it becomes the group shown
create or replace function public.join_group(p_code text, p_name text default null) returns table (code text, name text, created boolean)
language plpgsql security definer set search_path = public as $$
declare c text := lower(regexp_replace(trim(coalesce(p_code, '')), '\s+', '-', 'g')); n text := nullif(trim(coalesce(p_name, '')), ''); made boolean := false;
begin
  if auth.uid() is null then raise exception 'Accedi per entrare in un gruppo'; end if;
  if char_length(c) < 3 or char_length(c) > 40 then raise exception 'Il codice deve avere da 3 a 40 caratteri'; end if;
  if not exists (select 1 from public.groups g where g.code = c) then
    insert into public.groups (code, name, created_by) values (c, left(coalesce(n, c), 40), auth.uid()); made := true;
  end if;
  insert into public.group_members (user_id, code) values (auth.uid(), c) on conflict do nothing;
  update public.profiles set group_code = c, updated_at = now() where id = auth.uid();
  return query select g.code, g.name, made from public.groups g where g.code = c;
end $$;
revoke all on function public.join_group(text, text) from public, anon;
grant execute on function public.join_group(text, text) to authenticated;

-- the group shown is always one of yours: writing a new code in the profile (as the site did before) joins that group too
create or replace function public.profile_group() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.group_code is not null and (tg_op = 'INSERT' or new.group_code is distinct from old.group_code)
     and not exists (select 1 from public.group_members m where m.user_id = new.id and m.code = new.group_code) then
    insert into public.groups (code, name, created_by) values (new.group_code, left(new.group_code, 40), new.id) on conflict do nothing;
    insert into public.group_members (user_id, code) values (new.id, new.group_code) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists profile_group on public.profiles;
create trigger profile_group before insert or update of group_code on public.profiles for each row execute function public.profile_group();

-- leaving the group shown: another of yours is shown (or none)
create or replace function public.group_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles p set group_code = (select m.code from public.group_members m where m.user_id = old.user_id order by m.joined_at limit 1)
   where p.id = old.user_id and p.group_code = old.code;
  return old;
end $$;
drop trigger if exists group_left on public.group_members;
create trigger group_left after delete on public.group_members for each row execute function public.group_left();

-- who is already in a group today: it becomes their first group
insert into public.groups (code, name, created_by)
  select distinct on (group_code) group_code, left(group_code, 40), id from public.profiles
   where group_code is not null and char_length(group_code) between 3 and 40 order by group_code, updated_at
  on conflict do nothing;
insert into public.group_members (user_id, code)
  select id, group_code from public.profiles where group_code in (select g.code from public.groups g)
  on conflict do nothing;

-- groups: you read yours and can rename them; group_members: you see the members of your groups, you leave yours
drop policy if exists "groups read"   on public.groups;
drop policy if exists "groups rename" on public.groups;
create policy "groups read"   on public.groups for select to authenticated using (code in (select public.my_groups()));
create policy "groups rename" on public.groups for update to authenticated
  using (code in (select public.my_groups())) with check (code in (select public.my_groups()));
drop policy if exists "group_members read"  on public.group_members;
drop policy if exists "group_members leave" on public.group_members;
create policy "group_members read"  on public.group_members for select to authenticated
  using (user_id = auth.uid() or code in (select public.my_groups()));
create policy "group_members leave" on public.group_members for delete to authenticated using (user_id = auth.uid());
revoke all on public.groups, public.group_members from anon, authenticated;
grant select on public.groups, public.group_members to authenticated;
grant update (name) on public.groups to authenticated;
grant delete on public.group_members to authenticated;

-- what you see: whoever shares at least one group with you (instead of: whoever has your same code)
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group(id));
drop policy if exists "tournaments read" on public.tournaments;
create policy "tournaments read" on public.tournaments for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = tournaments.user_id and p.share_stats and public.shares_group(p.id)));
drop policy if exists "lab_feedback read" on public.lab_feedback;
create policy "lab_feedback read" on public.lab_feedback for select to authenticated
  using (user_id = auth.uid() or public.shares_group(user_id));

-- shared games: read in all your groups, shared into one of yours
drop policy if exists "shared_games read"   on public.shared_games;
drop policy if exists "shared_games insert" on public.shared_games;
drop policy if exists "shared_games update" on public.shared_games;
create policy "shared_games read" on public.shared_games for select to authenticated
  using (user_id = auth.uid() or group_code in (select public.my_groups()));
create policy "shared_games insert" on public.shared_games for insert to authenticated
  with check (user_id = auth.uid() and group_code in (select public.my_groups()));
create policy "shared_games update" on public.shared_games for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and group_code in (select public.my_groups()));
