/* 그해, 제주 · 마이로그: 사진 20장 + 리액션 (2027-01-01)
   Supabase SQL Editor에 통째로 붙여 넣고 Run 한 번. 여러 번 실행해도 괜찮아요. */
alter table public.posts drop constraint if exists posts_photos_check;
alter table public.posts add constraint posts_photos_check check (cardinality(photos) <= 20);
create table if not exists public.reactions (
  post uuid not null references public.posts on delete cascade,
  trip uuid not null references public.trips on delete cascade,
  uid uuid not null default auth.uid() references auth.users on delete cascade,
  emoji text not null check (emoji in ('❤️','👍','😂','😮','🥹','🔥')),
  created_at timestamptz not null default now(),
  primary key (post, uid, emoji)
);
create index if not exists reactions_trip on public.reactions (trip);
alter table public.reactions enable row level security;
revoke all on public.reactions from anon, authenticated;
grant select, insert, delete on public.reactions to authenticated;
drop policy if exists "reactions read" on public.reactions;
drop policy if exists "reactions add" on public.reactions;
drop policy if exists "reactions remove" on public.reactions;
create policy "reactions read" on public.reactions for select to authenticated using (public.is_member(trip));
create policy "reactions add" on public.reactions for insert to authenticated
  with check (uid = auth.uid() and public.is_member(trip) and exists (select 1 from public.posts p where p.id = post and p.trip = reactions.trip));
create policy "reactions remove" on public.reactions for delete to authenticated using (uid = auth.uid());
do $$ begin
  begin alter publication supabase_realtime add table public.reactions; exception when duplicate_object then null; end;
end $$;
