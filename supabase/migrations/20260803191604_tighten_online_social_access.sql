create index if not exists clubs_owner_idx on public.clubs(owner_id);
create index if not exists encrypted_relay_sender_idx on public.encrypted_relay_envelopes(sender_id, expires_at);
create index if not exists safety_reports_reporter_idx on public.safety_reports(reporter_id, created_at desc);
create index if not exists safety_reports_target_idx on public.safety_reports(target_user_id, created_at desc) where target_user_id is not null;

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
    return target_id = p_user_id
      or exists (
        select 1 from public.relationships r
        where r.status = 'approved'
          and least(r.requester_id, r.recipient_id) = least(p_user_id, target_id)
          and greatest(r.requester_id, r.recipient_id) = greatest(p_user_id, target_id)
      )
      or private.shares_club(p_user_id, target_id);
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
