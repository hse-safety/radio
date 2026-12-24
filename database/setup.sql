-- Dedicated MEIRUM WORLD RADIO project only. Never run in Safety Walk.
create table public.radio_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text not null unique, display_name text not null default '',
 role text not null default 'user' check(role in ('user','admin')),
 active boolean not null default true, active_session uuid,
 last_login_at timestamptz, last_seen_at timestamptz,
 invalidated_at timestamptz not null default '-infinity',
 login_count bigint not null default 0, device text not null default ''
);
alter table public.radio_profiles enable row level security;
revoke all on public.radio_profiles from anon, authenticated;
grant all on public.radio_profiles to service_role;
-- No direct client table access. This narrow RPC validates the live Auth session.
create function public.radio_session(claim boolean default false, device_name text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid := (auth.jwt()->>'session_id')::uuid;
 p public.radio_profiles; latest uuid;
begin
 if uid is null or sid is null or not exists(select 1 from auth.sessions s where s.id=sid and s.user_id=uid) then raise exception 'Login required'; end if;
 -- Only the verified owner can bootstrap an administrator. Metadata is never trusted.
 insert into public.radio_profiles(id,email,display_name,role)
 select id,email,'Torben Meirum','admin' from auth.users
 where id=uid and lower(email)='torben@meirum.eu' and email_confirmed_at is not null
 on conflict(id) do nothing;
 select * into p from public.radio_profiles where id=uid for update;
 if p.id is null or not p.active then raise exception 'Account is not active'; end if;
 if claim then
  select id into latest from auth.sessions where user_id=uid order by created_at desc,id desc limit 1;
  if exists(select 1 from auth.sessions where id=sid and created_at<=p.invalidated_at) then raise exception 'Session revoked'; end if;
  if latest is distinct from sid then raise exception 'A newer login exists'; end if;
  if p.active_session is distinct from sid then
   update public.radio_profiles set active_session=sid,last_login_at=now(),login_count=login_count+1,device=left(device_name,300) where id=uid;
  end if;
 elsif p.active_session is distinct from sid then raise exception 'Signed in on another device';
 end if;
 update public.radio_profiles set last_seen_at=now() where id=uid returning * into p;
 return jsonb_build_object('id',p.id,'email',p.email,'display_name',p.display_name,'role',p.role);
end $$;
revoke all on function public.radio_session(boolean,text) from public,anon;
grant execute on function public.radio_session(boolean,text) to authenticated;
create function public.radio_presence() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform public.radio_session(false,'');
 return jsonb_build_object('online',(select count(*) from public.radio_profiles where active and last_seen_at>now()-interval '45 seconds'),'unique',(select count(*) from public.radio_profiles where login_count>0),'countries','[]'::jsonb);
end $$;
revoke all on function public.radio_presence() from public,anon;
grant execute on function public.radio_presence() to authenticated;
