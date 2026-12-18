-- Partite condivise con il gruppo (simulatore): incolla in Supabase → SQL Editor → New query → Run. Si può rieseguire.
-- Se c'è già supabase/gruppi.sql (più gruppi per persona), dopo aver rieseguito questo file riesegui anche quello.
-- A game of the simulator shared with the group: the whole game (moves, lines tried, notes of the author) in "game", read
-- by the members of the group it was shared with; comments on its moves in shared_game_comments.

create table if not exists public.shared_games (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  group_code  text not null default public.my_group(),
  title       text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 500),
  decks       text[] not null default '{}',          -- the two decks, in the order of the players
  result      text not null default '',             -- e.g. "Vince Dragapult ex (6 premi)", or "" for a game not over
  notes       int  not null default 0,               -- how many notes of the author it has (for the list)
  game        jsonb not null,                        -- { game: Game.toJSON(), meta } as in the simulator's saved game
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists shared_games_group_idx on public.shared_games (group_code, created_at desc);

create table if not exists public.shared_game_comments (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.shared_games(id) on delete cascade,
  node       int  not null,                          -- the move (id of the node in the game tree)
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  text       text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists shared_game_comments_game_idx on public.shared_game_comments (game_id, created_at);

alter table public.shared_games         enable row level security;
alter table public.shared_game_comments enable row level security;

-- games: the author and the members of the group it was shared with read it; only the author writes it,
-- and only into their own group
drop policy if exists "shared_games read"   on public.shared_games;
drop policy if exists "shared_games insert" on public.shared_games;
drop policy if exists "shared_games update" on public.shared_games;
drop policy if exists "shared_games delete" on public.shared_games;
create policy "shared_games read" on public.shared_games for select to authenticated
  using (user_id = auth.uid() or (group_code is not null and group_code = public.my_group()));
create policy "shared_games insert" on public.shared_games for insert to authenticated
  with check (user_id = auth.uid() and group_code = public.my_group());
create policy "shared_games update" on public.shared_games for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and group_code = public.my_group());
create policy "shared_games delete" on public.shared_games for delete to authenticated
  using (user_id = auth.uid());

-- comments: whoever can read the game reads and writes them; each one deletes only their own
drop policy if exists "shared_game_comments read"   on public.shared_game_comments;
drop policy if exists "shared_game_comments insert" on public.shared_game_comments;
drop policy if exists "shared_game_comments delete" on public.shared_game_comments;
create policy "shared_game_comments read" on public.shared_game_comments for select to authenticated
  using (exists (select 1 from public.shared_games g where g.id = game_id));
create policy "shared_game_comments insert" on public.shared_game_comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.shared_games g where g.id = game_id));
create policy "shared_game_comments delete" on public.shared_game_comments for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.shared_games, public.shared_game_comments from anon;
grant select, insert, update, delete on public.shared_games to authenticated;
grant select, insert, delete on public.shared_game_comments to authenticated;
