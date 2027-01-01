/* 그해, 제주 · 마이로그: 사진 20장 + 좋아요 (2027-01-01)
   Supabase SQL Editor에 통째로 붙여 넣고 Run 한 번. 여러 번 실행해도 괜찮아요. */

/* 1. 한 기록에 사진 20장까지 */
alter table public.posts drop constraint if exists posts_photos_check;
alter table public.posts add constraint posts_photos_check check (cardinality(photos) <= 20);

/* 2. 좋아요: 한 사람이 한 기록에 하나, 로그 멤버만 보고 누름, 취소는 본인만 */
create table if not exists public.likes (
  post uuid not null references public.posts on delete cascade,
  trip uuid not null references public.trips on delete cascade,
  uid uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post, uid)
);
create index if not exists likes_trip on public.likes (trip);
alter table public.likes enable row level security;
revoke all on public.likes from anon, authenticated;
grant select, insert, delete on public.likes to authenticated;
drop policy if exists "likes read" on public.likes;
drop policy if exists "likes add" on public.likes;
drop policy if exists "likes remove" on public.likes;
create policy "likes read" on public.likes for select to authenticated using (public.is_member(trip));
create policy "likes add" on public.likes for insert to authenticated
  with check (uid = auth.uid() and public.is_member(trip) and exists (select 1 from public.posts p where p.id = post and p.trip = likes.trip));
create policy "likes remove" on public.likes for delete to authenticated using (uid = auth.uid());
do $$ begin
  begin alter publication supabase_realtime add table public.likes; exception when duplicate_object then null; end;
end $$;
