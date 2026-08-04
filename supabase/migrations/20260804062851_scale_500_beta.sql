-- Capacity and authorization foundation for the 500-account private beta.
-- Message bodies remain absent: chat uses client Broadcast and encrypted local history.

create table if not exists private.network_capacity_settings (
  singleton boolean primary key default true check (singleton),
  trusted_contacts_per_profile integer not null check (trusted_contacts_per_profile between 1 and 250),
  clubs_owned_per_profile integer not null check (clubs_owned_per_profile between 1 and 50),
  members_per_club integer not null check (members_per_club between 2 and 100),
  rtc_tokens_per_minute integer not null check (rtc_tokens_per_minute between 1 and 120),
  updated_at timestamptz not null default now()
);

insert into private.network_capacity_settings(
  singleton,
  trusted_contacts_per_profile,
  clubs_owned_per_profile,
  members_per_club,
  rtc_tokens_per_minute
)
values (true, 100, 20, 50, 30)
on conflict (singleton) do update set
  trusted_contacts_per_profile = excluded.trusted_contacts_per_profile,
  clubs_owned_per_profile = excluded.clubs_owned_per_profile,
  members_per_club = excluded.members_per_club,
  rtc_tokens_per_minute = excluded.rtc_tokens_per_minute,
  updated_at = now();

create or replace function private.enforce_relationship_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  capacity integer;
  requester_count integer;
  recipient_count integer;
begin
  if new.status not in ('pending', 'approved') then return new; end if;
  select trusted_contacts_per_profile into capacity
  from private.network_capacity_settings where singleton;
  select count(*) into requester_count
  from public.relationships r
  where r.id <> new.id and r.status in ('pending', 'approved')
    and new.requester_id in (r.requester_id, r.recipient_id);
  select count(*) into recipient_count
  from public.relationships r
  where r.id <> new.id and r.status in ('pending', 'approved')
    and new.recipient_id in (r.requester_id, r.recipient_id);
  if requester_count >= capacity or recipient_count >= capacity then
    raise exception 'trusted_circle_capacity_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_relationship_capacity on public.relationships;
create trigger enforce_relationship_capacity
before insert or update of status, requester_id, recipient_id on public.relationships
for each row execute function private.enforce_relationship_capacity();

create or replace function private.enforce_club_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  capacity integer;
  member_count integer;
begin
  select members_per_club into capacity
  from private.network_capacity_settings where singleton;
  select count(*) into member_count from public.club_members m where m.club_id = new.club_id;
  if member_count >= capacity then
    raise exception 'club_member_capacity_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_club_capacity on public.club_members;
create trigger enforce_club_capacity
before insert on public.club_members
for each row execute function private.enforce_club_capacity();

create or replace function private.enforce_owned_club_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  capacity integer;
  club_count integer;
begin
  select clubs_owned_per_profile into capacity
  from private.network_capacity_settings where singleton;
  select count(*) into club_count
  from public.clubs c
  where c.owner_id = new.owner_id and c.approval_state <> 'archived';
  if club_count >= capacity then
    raise exception 'club_owner_capacity_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_owned_club_capacity on public.clubs;
create trigger enforce_owned_club_capacity
before insert on public.clubs
for each row execute function private.enforce_owned_club_capacity();

create table if not exists private.rtc_token_windows (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_started_at timestamptz not null,
  token_count integer not null check (token_count >= 0)
);

create or replace function private.reserve_my_rtc_token()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  capacity integer;
  reserved_count integer;
begin
  if caller is null then return false; end if;
  if not exists (select 1 from public.profiles p where p.id = caller and p.account_state = 'active') then
    return false;
  end if;
  select rtc_tokens_per_minute into capacity
  from private.network_capacity_settings where singleton;
  insert into private.rtc_token_windows(user_id, window_started_at, token_count)
  values (caller, now(), 1)
  on conflict (user_id) do update set
    window_started_at = case
      when private.rtc_token_windows.window_started_at <= now() - interval '1 minute' then now()
      else private.rtc_token_windows.window_started_at
    end,
    token_count = case
      when private.rtc_token_windows.window_started_at <= now() - interval '1 minute' then 1
      else private.rtc_token_windows.token_count + 1
    end
  returning token_count into reserved_count;
  return reserved_count <= capacity;
end;
$$;

create or replace function public.reserve_rtc_token()
returns boolean
language sql
volatile
security invoker
set search_path = ''
as $$ select private.reserve_my_rtc_token() $$;

create or replace function private.can_read_realtime_topic(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  target_id uuid;
  channel_name text;
begin
  if caller is null then return false; end if;
  if not exists (select 1 from public.profiles p where p.id = caller and p.account_state = 'active') then return false; end if;
  if p_topic ~ '^sp:user:[0-9a-f-]{36}$' then
    target_id := substring(p_topic from 9)::uuid;
    return target_id = caller;
  end if;
  if p_topic ~ '^sp:direct:[0-9a-f-]{36}(:(chat|call))?$' then
    target_id := split_part(p_topic, ':', 3)::uuid;
    return exists (
      select 1 from public.relationships r
      where r.id = target_id and r.status = 'approved'
        and caller in (r.requester_id, r.recipient_id)
    );
  end if;
  if p_topic ~ '^sp:club:[0-9a-f-]{36}:[a-z0-9][a-z0-9-]{0,39}(:(chat|call))?$' then
    target_id := split_part(p_topic, ':', 3)::uuid;
    channel_name := split_part(p_topic, ':', 4);
    return exists (
      select 1
      from public.club_members m
      join public.clubs c on c.id = m.club_id and c.approval_state = 'approved'
      join public.club_channels ch on ch.club_id = c.id and ch.name = channel_name
      where m.club_id = target_id and m.user_id = caller
    );
  end if;
  return false;
end;
$$;

create or replace function private.can_write_realtime_topic(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  target_id uuid;
begin
  if caller is null then return false; end if;
  if not exists (select 1 from public.profiles p where p.id = caller and p.account_state = 'active') then return false; end if;
  if p_topic ~ '^sp:user:[0-9a-f-]{36}$' then
    target_id := substring(p_topic from 9)::uuid;
    if not exists (select 1 from public.profiles p where p.id = target_id and p.account_state = 'active') then return false; end if;
    return target_id = caller
      or exists (
        select 1 from public.relationships r
        where r.status = 'approved' and caller in (r.requester_id, r.recipient_id)
          and target_id in (r.requester_id, r.recipient_id)
      )
      or private.shares_club(caller, target_id);
  end if;
  return private.can_read_realtime_topic(p_topic);
end;
$$;

drop policy if exists sparkypals_private_realtime_read on realtime.messages;
drop policy if exists sparkypals_private_realtime_write on realtime.messages;
create policy sparkypals_private_realtime_read on realtime.messages
for select to authenticated
using (
  extension in ('broadcast', 'presence')
  and private.can_read_realtime_topic((select realtime.topic()))
);
create policy sparkypals_private_realtime_write on realtime.messages
for insert to authenticated
with check (
  extension in ('broadcast', 'presence')
  and private.can_write_realtime_topic((select realtime.topic()))
);

revoke all on function public.reserve_rtc_token() from public, anon;
revoke all on function private.reserve_my_rtc_token() from public, anon;
revoke all on function private.can_read_realtime_topic(text) from public, anon;
revoke all on function private.can_write_realtime_topic(text) from public, anon;
grant execute on function public.reserve_rtc_token() to authenticated;
grant execute on function private.reserve_my_rtc_token() to authenticated;
grant execute on function private.can_read_realtime_topic(text) to authenticated;
grant execute on function private.can_write_realtime_topic(text) to authenticated;
