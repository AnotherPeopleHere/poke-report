-- Notifiche con l'app chiusa: incolla in Supabase → SQL Editor → New query → Run. Si può rieseguire.
-- Each phone that allows notifications stores here its push "address" (endpoint and keys). Only its owner can read or change it;
-- the Edge Function "push" reads them with the service role to send the notifications.
-- The Android app saves here its Firebase token as endpoint "fcm:<token>" (p256dh and auth are just "fcm"): no change needed.
create table if not exists public.push_subscriptions (
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
