alter table public.leaderboard_profiles
  add column avatar_initials text not null default 'SP' check (char_length(avatar_initials) between 1 and 2),
  add column avatar_color text not null default '#6c63ff' check (avatar_color ~ '^#[0-9a-fA-F]{6}$');

create or replace function private.sync_leaderboard_public_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.leaderboard_profiles(user_id, approved_alias, avatar_initials, avatar_color)
  values (new.id, new.handle, left(new.avatar_initials, 2), new.avatar_color)
  on conflict (user_id) do update set
    avatar_initials = excluded.avatar_initials,
    avatar_color = excluded.avatar_color,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists sync_leaderboard_public_avatar on public.profiles;
create trigger sync_leaderboard_public_avatar
after insert or update of avatar_initials, avatar_color on public.profiles
for each row execute function private.sync_leaderboard_public_avatar();

update public.leaderboard_profiles lp
set avatar_initials = left(p.avatar_initials, 2), avatar_color = p.avatar_color
from public.profiles p
where p.id = lp.user_id;
