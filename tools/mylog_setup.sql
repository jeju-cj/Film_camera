/* 그해, 제주 · 마이로그 함께 쓰기용 클라우드 준비 */
/* Supabase 프로젝트의 SQL Editor에 이 파일 전체를 붙여 넣고 Run 을 한 번 누르면 돼요. 여러 번 눌러도 괜찮아요. */
/* 만드는 것: 로그(trips) · 함께 쓰는 사람(members) · 기록(posts) · 댓글(comments) 표, 사진 보관함(log), 접근 규칙. */
/* 규칙: 초대 코드로 들어온 사람만 그 로그의 글·사진·위치를 볼 수 있어요. */

/* ── 표 ── */
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  invite text not null unique default lower(encode(extensions.gen_random_bytes(5), 'hex')),
  invite_role text not null default 'write' check (invite_role in ('write','read')),
  created_at timestamptz not null default now()
);
create table if not exists public.members (
  trip uuid not null references public.trips on delete cascade,
  uid uuid not null references auth.users on delete cascade,
  name text not null default '친구' check (char_length(name) <= 20),
  role text not null default 'write' check (role in ('owner','write','read')),
  joined_at timestamptz not null default now(),
  primary key (trip, uid)
);
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  trip uuid not null references public.trips on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text check (char_length(author_name) <= 20),
  taken_at timestamptz not null default now(),
  place text, area text, addr text,
  lat double precision, lng double precision,
  loc_level text not null default 'area' check (loc_level in ('exact','area','hide')),
  memo text check (char_length(memo) <= 2000),
  filter text,
  photos text[] not null default '{}' check (cardinality(photos) <= 20),
  created_at timestamptz not null default now()
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post uuid not null references public.posts on delete cascade,
  trip uuid not null references public.trips on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text check (char_length(author_name) <= 20),
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists posts_trip on public.posts (trip);
create index if not exists comments_trip on public.comments (trip);
create index if not exists members_uid on public.members (uid);

/* ── 확인용 함수 ── */
create or replace function public.is_member(t uuid) returns boolean
  language sql security definer stable set search_path = public as
  $$ select exists (select 1 from members where trip = t and uid = auth.uid()) $$;
create or replace function public.can_write(t uuid) returns boolean
  language sql security definer stable set search_path = public as
  $$ select exists (select 1 from members where trip = t and uid = auth.uid() and role in ('owner','write')) $$;
create or replace function public.is_owner(t uuid) returns boolean
  language sql security definer stable set search_path = public as
  $$ select exists (select 1 from trips where id = t and owner = auth.uid()) $$;

/* ── 앱이 부르는 기능 ── */
create or replace function public.create_trip(t text, nick text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into trips (title, owner) values (left(trim(t), 60), auth.uid()) returning id into nid;
  insert into members (trip, uid, name, role) values (nid, auth.uid(), left(coalesce(nullif(trim(nick), ''), '나'), 20), 'owner');
  return nid;
end $$;
create or replace function public.join_trip(code text, nick text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare tr trips;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into tr from trips where invite = lower(trim(code));
  if not found then return null; end if;
  insert into members (trip, uid, name, role)
    values (tr.id, auth.uid(), left(coalesce(nullif(trim(nick), ''), '친구'), 20), tr.invite_role)
    on conflict (trip, uid) do update set name = excluded.name;
  return tr.id;
end $$;
create or replace function public.new_invite(t uuid) returns text
  language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not is_owner(t) then raise exception 'not owner'; end if;
  update trips set invite = lower(encode(extensions.gen_random_bytes(5), 'hex')) where id = t returning invite into v;
  return v;
end $$;
revoke all on function public.create_trip(text, text), public.join_trip(text, text), public.new_invite(uuid) from public, anon;
grant execute on function public.create_trip(text, text), public.join_trip(text, text), public.new_invite(uuid) to authenticated;

/* ── 접근 규칙 ── */
alter table public.trips enable row level security;
alter table public.members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;

/* 앱이 쓸 수 있는 것만 정확히 열어요 (프로젝트 만들 때 고른 자동 설정과 상관없이 같게) */
grant usage on schema public to authenticated;
revoke all on public.trips, public.members, public.posts, public.comments from anon, authenticated;
grant select, delete on public.trips to authenticated;
alter table public.trips add column if not exists cover text;
grant update (title, invite_role, cover) on public.trips to authenticated;
grant select, delete on public.members to authenticated;
grant update (name) on public.members to authenticated;
grant select, insert, delete on public.posts, public.comments to authenticated;
grant update (taken_at, place, area, addr, lat, lng, loc_level, memo, photos) on public.posts to authenticated;
grant execute on function public.is_member(uuid), public.can_write(uuid), public.is_owner(uuid) to authenticated;

drop policy if exists "trips read" on public.trips;
drop policy if exists "trips edit" on public.trips;
drop policy if exists "trips delete" on public.trips;
create policy "trips read" on public.trips for select to authenticated using (public.is_member(id));
create policy "trips edit" on public.trips for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "trips delete" on public.trips for delete to authenticated using (owner = auth.uid());

drop policy if exists "members read" on public.members;
drop policy if exists "members rename" on public.members;
drop policy if exists "members leave" on public.members;
create policy "members read" on public.members for select to authenticated using (public.is_member(trip));
create policy "members rename" on public.members for update to authenticated using (uid = auth.uid()) with check (uid = auth.uid());
create policy "members leave" on public.members for delete to authenticated
  using ((uid = auth.uid() and role <> 'owner') or (public.is_owner(trip) and uid <> auth.uid()));

drop policy if exists "posts read" on public.posts;
drop policy if exists "posts write" on public.posts;
drop policy if exists "posts delete" on public.posts;
drop policy if exists "posts edit" on public.posts;
create policy "posts read" on public.posts for select to authenticated using (public.is_member(trip));
create policy "posts write" on public.posts for insert to authenticated with check (author = auth.uid() and public.can_write(trip));
create policy "posts delete" on public.posts for delete to authenticated using (author = auth.uid() or public.is_owner(trip));
create policy "posts edit" on public.posts for update to authenticated using (author = auth.uid()) with check (author = auth.uid() and public.can_write(trip));

drop policy if exists "comments read" on public.comments;
drop policy if exists "comments write" on public.comments;
drop policy if exists "comments delete" on public.comments;
create policy "comments read" on public.comments for select to authenticated using (public.is_member(trip));
create policy "comments write" on public.comments for insert to authenticated
  with check (author = auth.uid() and public.is_member(trip) and exists (select 1 from public.posts p where p.id = post and p.trip = comments.trip));
create policy "comments delete" on public.comments for delete to authenticated using (author = auth.uid() or public.is_owner(trip));

/* ── 사진 보관함 (비공개) ── */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('log', 'log', false, 5242880, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];
drop policy if exists "log photos read" on storage.objects;
drop policy if exists "log photos add" on storage.objects;
drop policy if exists "log photos delete" on storage.objects;
create policy "log photos read" on storage.objects for select to authenticated
  using (bucket_id = 'log' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "log photos add" on storage.objects for insert to authenticated
  with check (bucket_id = 'log' and public.can_write(((storage.foldername(name))[1])::uuid));
create policy "log photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'log' and (owner_id = auth.uid()::text or public.is_owner(((storage.foldername(name))[1])::uuid)));

/* ── 같이 쓰는 사람이 올리면 바로 보이게 ── */
do $$ begin
  begin alter publication supabase_realtime add table public.posts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.comments; exception when duplicate_object then null; end;
end $$;

/* ── 스튜디오 클라우드 백업: 본인만 보고 쓰는 표와 비공개 보관함 ── */
create table if not exists public.studio_backup (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  kind text not null default 'img' check (kind in ('img','vid')),
  name text, t bigint, cfg jsonb, strip boolean not null default false,
  blob_path text, src_path text, mime text,
  created_at timestamptz not null default now(),
  primary key (owner, id)
);
alter table public.studio_backup enable row level security;
revoke all on public.studio_backup from anon, authenticated;
grant select, insert, delete on public.studio_backup to authenticated;
drop policy if exists "backup read" on public.studio_backup;
drop policy if exists "backup add" on public.studio_backup;
drop policy if exists "backup delete" on public.studio_backup;
create policy "backup read" on public.studio_backup for select to authenticated using (owner = auth.uid());
create policy "backup add" on public.studio_backup for insert to authenticated with check (owner = auth.uid());
create policy "backup delete" on public.studio_backup for delete to authenticated using (owner = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('studio', 'studio', false, 52428800, array['image/jpeg','image/png','image/webp','video/webm','video/mp4'])
  on conflict (id) do update set public = false, file_size_limit = 52428800, allowed_mime_types = array['image/jpeg','image/png','image/webp','video/webm','video/mp4'];
drop policy if exists "studio read" on storage.objects;
drop policy if exists "studio add" on storage.objects;
drop policy if exists "studio delete" on storage.objects;
create policy "studio read" on storage.objects for select to authenticated
  using (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "studio add" on storage.objects for insert to authenticated
  with check (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "studio delete" on storage.objects for delete to authenticated
  using (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text);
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
