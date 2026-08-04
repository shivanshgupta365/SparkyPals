-- SparkyPals online social foundation.
-- Social identity, relationship, club, presence and call coordination live online.
-- Chat bodies, journals and personal goals are intentionally absent from this schema.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  avatar_initials text not null check (char_length(avatar_initials) between 1 and 4),
  avatar_color text not null default '#6c63ff' check (avatar_color ~ '^#[0-9a-fA-F]{6}$'),
  account_role text not null default 'child' check (account_role in ('child', 'guardian', 'moderator', 'support', 'admin')),
  account_state text not null default 'active' check (account_state in ('active', 'restricted', 'suspended', 'deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_invite_codes (
  code text primary key check (code ~ '^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index profile_invite_codes_expiry_idx on public.profile_invite_codes(expires_at);

create table public.relationships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'blocked')),
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> recipient_id)
);
create unique index relationships_pair_uidx on public.relationships(
  least(requester_id, recipient_id),
  greatest(requester_id, recipient_id)
);
create index relationships_requester_idx on public.relationships(requester_id, status);
create index relationships_recipient_idx on public.relationships(recipient_id, status);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '' check (char_length(description) <= 280),
  approval_state text not null default 'approved' check (approval_state in ('pending', 'approved', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.club_channels (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  name text not null check (name ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  created_at timestamptz not null default now(),
  unique (club_id, name)
);

create table public.club_members (
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index club_members_user_idx on public.club_members(user_id, club_id);

create table public.leaderboard_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  opted_in boolean not null default false,
  guardian_approval text not null default 'not_required' check (guardian_approval in ('not_required', 'pending', 'approved', 'denied')),
  approved_alias text not null check (char_length(approved_alias) between 1 and 32),
  seasonal_sparks integer not null default 0 check (seasonal_sparks between 0 and 100000),
  updated_at timestamptz not null default now()
);

create table public.encrypted_relay_envelopes (
  id uuid primary key default gen_random_uuid(),
  conversation_topic text not null check (char_length(conversation_topic) between 10 and 220),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  intended_recipient_id uuid not null references public.profiles(id) on delete cascade,
  ciphertext text not null check (octet_length(ciphertext) between 1 and 1048576),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  acknowledged_at timestamptz,
  check (sender_id <> intended_recipient_id)
);
create index encrypted_relay_recipient_idx on public.encrypted_relay_envelopes(intended_recipient_id, expires_at);

create table public.safety_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete set null,
  category text not null check (category in ('bullying', 'personal_info', 'sexual_content', 'threat', 'spam', 'other')),
  moderation_ciphertext text not null check (octet_length(moderation_ciphertext) between 32 and 4194304),
  child_confirmed_at timestamptz not null,
  created_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'actioned', 'closed', 'appealed'))
);

create or replace function private.safe_handle(raw_handle text, user_id uuid)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  cleaned text;
begin
  cleaned := lower(regexp_replace(coalesce(raw_handle, ''), '[^a-zA-Z0-9_]+', '', 'g'));
  if char_length(cleaned) < 3 then
    cleaned := 'pal_' || substring(replace(user_id::text, '-', '') from 1 for 8);
  end if;
  return substring(cleaned from 1 for 24);
end;
$$;

create or replace function private.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text;
  requested_handle text;
  initials text;
begin
  requested_name := left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1), 'New Pal')), 80);
  if requested_name = '' then requested_name := 'New Pal'; end if;
  requested_handle := private.safe_handle(coalesce(new.raw_user_meta_data ->> 'handle', split_part(coalesce(new.email, ''), '@', 1)), new.id);
  if exists (select 1 from public.profiles where handle = requested_handle) then
    requested_handle := left(requested_handle, 15) || '_' || substring(replace(new.id::text, '-', '') from 1 for 8);
  end if;
  initials := upper(left(regexp_replace(requested_name, '[^[:alnum:]]+', '', 'g'), 2));
  if initials = '' then initials := 'SP'; end if;
  insert into public.profiles(id, display_name, handle, avatar_initials, avatar_color)
  values (new.id, requested_name, requested_handle, initials, '#6c63ff')
  on conflict (id) do nothing;
  insert into public.leaderboard_profiles(user_id, approved_alias)
  values (new.id, requested_handle)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.create_profile_for_auth_user();

create or replace function private.random_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  generated text := '';
  i integer;
begin
  for i in 1..8 loop
    generated := generated || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
  end loop;
  return 'SP-' || substr(generated, 1, 4) || '-' || substr(generated, 5, 4);
end;
$$;

create or replace function private.ensure_my_invite_code()
returns table(code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  next_code text;
begin
  if caller is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  return query
    select c.code, c.expires_at from public.profile_invite_codes c
    where c.user_id = caller and c.revoked_at is null and c.expires_at > now();
  if found then return; end if;
  loop
    next_code := private.random_invite_code();
    exit when not exists (select 1 from public.profile_invite_codes c where c.code = next_code);
  end loop;
  insert into public.profile_invite_codes(code, user_id, expires_at)
  values (next_code, caller, now() + interval '30 days')
  on conflict (user_id) do update set
    code = excluded.code,
    created_at = now(),
    expires_at = excluded.expires_at,
    revoked_at = null;
  return query select c.code, c.expires_at from public.profile_invite_codes c where c.user_id = caller;
end;
$$;

create or replace function public.get_my_invite_code()
returns table(code text, expires_at timestamptz)
language sql
security invoker
set search_path = ''
as $$ select * from private.ensure_my_invite_code() $$;

create or replace function private.create_relationship_by_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  recipient uuid;
  relationship_id uuid;
begin
  if caller is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  select c.user_id into recipient
  from public.profile_invite_codes c
  join public.profiles p on p.id = c.user_id and p.account_state = 'active'
  where c.code = upper(trim(p_code)) and c.revoked_at is null and c.expires_at > now();
  if recipient is null then raise exception 'invite_not_found' using errcode = 'P0002'; end if;
  if recipient = caller then raise exception 'cannot_invite_self' using errcode = '22023'; end if;
  select r.id into relationship_id
  from public.relationships r
  where least(r.requester_id, r.recipient_id) = least(caller, recipient)
    and greatest(r.requester_id, r.recipient_id) = greatest(caller, recipient)
  for update;
  if relationship_id is null then
    insert into public.relationships(requester_id, recipient_id, status, invite_code)
    values (caller, recipient, 'pending', upper(trim(p_code)))
    returning id into relationship_id;
  else
    update public.relationships
    set requester_id = caller,
        recipient_id = recipient,
        status = case when status = 'blocked' then 'blocked' else 'pending' end,
        invite_code = upper(trim(p_code)),
        updated_at = now()
    where id = relationship_id;
  end if;
  return relationship_id;
end;
$$;

create or replace function public.send_friend_invite(p_code text)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.create_relationship_by_code(p_code) $$;

create or replace function private.change_relationship(p_relationship_id uuid, p_action text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  item public.relationships%rowtype;
  next_status text;
begin
  if caller is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  select * into item from public.relationships where id = p_relationship_id for update;
  if item.id is null or caller not in (item.requester_id, item.recipient_id) then
    raise exception 'relationship_not_found' using errcode = 'P0002';
  end if;
  if p_action = 'approve' then
    if caller <> item.recipient_id or item.status <> 'pending' then raise exception 'approval_not_allowed' using errcode = '42501'; end if;
    next_status := 'approved';
  elsif p_action = 'reject' then
    if caller <> item.recipient_id or item.status <> 'pending' then raise exception 'rejection_not_allowed' using errcode = '42501'; end if;
    next_status := 'rejected';
  elsif p_action = 'block' then
    next_status := 'blocked';
  elsif p_action = 'unlink' then
    next_status := 'rejected';
  else
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  update public.relationships set status = next_status, updated_at = now() where id = p_relationship_id;
  return next_status;
end;
$$;

create or replace function public.update_relationship(p_relationship_id uuid, p_action text)
returns text
language sql
security invoker
set search_path = ''
as $$ select private.change_relationship(p_relationship_id, p_action) $$;

create or replace function private.create_club(
  p_name text,
  p_description text,
  p_channel_names text[],
  p_member_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  club_id uuid;
  member_id uuid;
  channel_name text;
begin
  if caller is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  if char_length(trim(p_name)) not between 2 and 60 then raise exception 'invalid_club_name' using errcode = '22023'; end if;
  if coalesce(array_length(p_channel_names, 1), 0) not between 1 and 12 then raise exception 'invalid_channels' using errcode = '22023'; end if;
  insert into public.clubs(owner_id, name, description)
  values (caller, left(trim(p_name), 60), left(coalesce(trim(p_description), ''), 280))
  returning id into club_id;
  insert into public.club_members(club_id, user_id, role) values (club_id, caller, 'owner');
  foreach channel_name in array p_channel_names loop
    channel_name := lower(trim(channel_name));
    if channel_name !~ '^[a-z0-9][a-z0-9-]{0,39}$' then raise exception 'invalid_channel_name' using errcode = '22023'; end if;
    insert into public.club_channels(club_id, name) values (club_id, channel_name) on conflict do nothing;
  end loop;
  foreach member_id in array coalesce(p_member_ids, '{}'::uuid[]) loop
    if not exists (
      select 1 from public.relationships r
      where r.status = 'approved'
      and least(r.requester_id, r.recipient_id) = least(caller, member_id)
      and greatest(r.requester_id, r.recipient_id) = greatest(caller, member_id)
    ) then raise exception 'member_not_approved_friend' using errcode = '42501'; end if;
    insert into public.club_members(club_id, user_id, role) values (club_id, member_id, 'member') on conflict do nothing;
  end loop;
  return club_id;
end;
$$;

create or replace function public.create_private_club(
  p_name text,
  p_description text,
  p_channel_names text[],
  p_member_ids uuid[] default '{}'::uuid[]
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.create_club(p_name, p_description, p_channel_names, p_member_ids) $$;

create or replace function private.can_access_realtime_topic(p_topic text, p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  channel_name text;
begin
  if p_user_id is null then return false; end if;
  if p_topic ~ '^sp:user:[0-9a-f-]{36}$' then
    target_id := substring(p_topic from 9)::uuid;
    return target_id = p_user_id;
  end if;
  if p_topic ~ '^sp:direct:[0-9a-f-]{36}$' then
    target_id := substring(p_topic from 11)::uuid;
    return exists (
      select 1 from public.relationships r
      where r.id = target_id and r.status = 'approved'
      and p_user_id in (r.requester_id, r.recipient_id)
    );
  end if;
  if p_topic ~ '^sp:club:[0-9a-f-]{36}:[a-z0-9][a-z0-9-]{0,39}$' then
    target_id := split_part(p_topic, ':', 3)::uuid;
    channel_name := split_part(p_topic, ':', 4);
    return exists (
      select 1
      from public.club_members m
      join public.clubs c on c.id = m.club_id and c.approval_state = 'approved'
      join public.club_channels ch on ch.club_id = c.id and ch.name = channel_name
      where m.club_id = target_id and m.user_id = p_user_id
    );
  end if;
  return false;
end;
$$;

create or replace function private.is_club_member(p_club_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = p_club_id and m.user_id = p_user_id
  )
$$;

create or replace function private.shares_club(p_first_user_id uuid, p_second_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.club_members first_member
    join public.club_members second_member on second_member.club_id = first_member.club_id
    join public.clubs c on c.id = first_member.club_id and c.approval_state = 'approved'
    where first_member.user_id = p_first_user_id and second_member.user_id = p_second_user_id
  )
$$;

alter table public.profiles enable row level security;
alter table public.profile_invite_codes enable row level security;
alter table public.relationships enable row level security;
alter table public.clubs enable row level security;
alter table public.club_channels enable row level security;
alter table public.club_members enable row level security;
alter table public.leaderboard_profiles enable row level security;
alter table public.encrypted_relay_envelopes enable row level security;
alter table public.safety_reports enable row level security;

create policy profiles_read_trusted on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or exists (
    select 1 from public.relationships r
    where (select auth.uid()) in (r.requester_id, r.recipient_id)
      and id in (r.requester_id, r.recipient_id)
  )
  or exists (
    select 1 where private.shares_club((select auth.uid()), id)
  )
);
create policy profiles_update_self on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy invite_codes_read_self on public.profile_invite_codes for select to authenticated using (user_id = (select auth.uid()));
create policy relationships_read_participant on public.relationships for select to authenticated using ((select auth.uid()) in (requester_id, recipient_id));
create policy clubs_read_member on public.clubs for select to authenticated using (
  private.is_club_member(id, (select auth.uid()))
);
create policy club_channels_read_member on public.club_channels for select to authenticated using (
  private.is_club_member(club_id, (select auth.uid()))
);
create policy club_members_read_shared on public.club_members for select to authenticated using (
  private.is_club_member(club_id, (select auth.uid()))
);
create policy leaderboard_profiles_read_eligible on public.leaderboard_profiles for select to authenticated using (
  user_id = (select auth.uid()) or (opted_in and guardian_approval in ('not_required', 'approved'))
);
create policy leaderboard_profiles_update_self on public.leaderboard_profiles for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
create policy relay_insert_sender on public.encrypted_relay_envelopes for insert to authenticated
with check (sender_id = (select auth.uid()) and private.can_access_realtime_topic(conversation_topic, (select auth.uid())));
create policy relay_read_recipient on public.encrypted_relay_envelopes for select to authenticated
using (intended_recipient_id = (select auth.uid()) and expires_at > now());
create policy relay_ack_recipient on public.encrypted_relay_envelopes for update to authenticated
using (intended_recipient_id = (select auth.uid()))
with check (intended_recipient_id = (select auth.uid()) and sender_id <> (select auth.uid()));
create policy reports_insert_self on public.safety_reports for insert to authenticated
with check (reporter_id = (select auth.uid()));
create policy reports_read_self on public.safety_reports for select to authenticated using (reporter_id = (select auth.uid()));

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, handle, avatar_initials, avatar_color, updated_at) on public.profiles to authenticated;
grant select on public.profile_invite_codes, public.relationships, public.clubs, public.club_channels, public.club_members to authenticated;
grant select on public.leaderboard_profiles to authenticated;
grant update (opted_in, approved_alias, updated_at) on public.leaderboard_profiles to authenticated;
grant select, insert on public.encrypted_relay_envelopes to authenticated;
grant update (acknowledged_at) on public.encrypted_relay_envelopes to authenticated;
grant select, insert on public.safety_reports to authenticated;

revoke all on function public.get_my_invite_code() from public, anon;
revoke all on function public.send_friend_invite(text) from public, anon;
revoke all on function public.update_relationship(uuid, text) from public, anon;
revoke all on function public.create_private_club(text, text, text[], uuid[]) from public, anon;
grant execute on function public.get_my_invite_code() to authenticated;
grant execute on function public.send_friend_invite(text) to authenticated;
grant execute on function public.update_relationship(uuid, text) to authenticated;
grant execute on function public.create_private_club(text, text, text[], uuid[]) to authenticated;
grant usage on schema private to authenticated;
grant execute on function private.ensure_my_invite_code() to authenticated;
grant execute on function private.create_relationship_by_code(text) to authenticated;
grant execute on function private.change_relationship(uuid, text) to authenticated;
grant execute on function private.create_club(text, text, text[], uuid[]) to authenticated;
grant execute on function private.can_access_realtime_topic(text, uuid) to authenticated;
grant execute on function private.is_club_member(uuid, uuid) to authenticated;
grant execute on function private.shares_club(uuid, uuid) to authenticated;

drop policy if exists sparkypals_private_realtime_read on realtime.messages;
drop policy if exists sparkypals_private_realtime_write on realtime.messages;
create policy sparkypals_private_realtime_read on realtime.messages
for select to authenticated
using (
  extension in ('broadcast', 'presence')
  and private.can_access_realtime_topic((select realtime.topic()), (select auth.uid()))
);
create policy sparkypals_private_realtime_write on realtime.messages
for insert to authenticated
with check (
  extension in ('broadcast', 'presence')
  and private.can_access_realtime_topic((select realtime.topic()), (select auth.uid()))
);
