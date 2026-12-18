begin;
-- Owner-only browser subscriptions. Run after 005 and 007.
create table if not exists chat_private.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now()
);
revoke all on chat_private.push_subscriptions from public, anon, authenticated;
alter table chat_private.messages add column if not exists push_claimed_at timestamptz;

create or replace function public.push_subscribe(p_endpoint text,p_p256dh text,p_auth text)
returns void language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if not public.site_is_owner() then raise exception 'Нет доступа'; end if;
  -- Android Chrome uses FCM. Restrict destinations to avoid arbitrary server requests.
  if p_endpoint is null or length(p_endpoint)>2048 or p_endpoint !~ '^https://fcm[.]googleapis[.]com/fcm/send/[A-Za-z0-9_:%-]+$' or p_p256dh is null or length(p_p256dh) not between 20 and 256 or p_auth is null or length(p_auth) not between 10 and 256 then raise exception 'Неподдерживаемая подписка на уведомления'; end if;
  insert into chat_private.push_subscriptions(endpoint,p256dh,auth_key) values(p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key;
end $$;
create or replace function public.push_is_subscribed(p_endpoint text)
returns boolean language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if not public.site_is_owner() then raise exception 'Нет доступа'; end if;
  return exists(select 1 from chat_private.push_subscriptions where endpoint=p_endpoint);
end $$;
create or replace function public.push_unsubscribe(p_endpoint text)
returns void language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if not public.site_is_owner() then raise exception 'Нет доступа'; end if;
  delete from chat_private.push_subscriptions where endpoint=p_endpoint;
end $$;
-- Called only by the Vercel server with its service-role credential. The secret
-- verifies the sender actually controls the conversation; a message is claimed once.
create or replace function public.push_claim(p_chat uuid,p_message uuid,p_secret text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare claimed uuid;
begin
  if p_secret is null or p_secret !~ '^[0-9a-f]{64}$' or not exists(select 1 from chat_private.conversations where id=p_chat and secret_hash=encode(sha256(convert_to(p_secret,'UTF8')),'hex')) then return '[]'::jsonb; end if;
  update chat_private.messages set push_claimed_at=now() where id=p_message and conversation_id=p_chat and sender='client' and push_claimed_at is null returning id into claimed;
  if claimed is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('endpoint',endpoint,'keys',jsonb_build_object('p256dh',p256dh,'auth',auth_key))) from chat_private.push_subscriptions),'[]'::jsonb);
end $$;
create or replace function public.push_remove_expired(p_endpoint text)
returns void language sql security definer set search_path = pg_catalog, chat_private as $$
  delete from chat_private.push_subscriptions where endpoint=p_endpoint;
$$;
revoke all on function public.push_subscribe(text,text,text) from public;
revoke all on function public.push_unsubscribe(text) from public;
revoke all on function public.push_is_subscribed(text) from public;
revoke all on function public.push_claim(uuid,uuid,text) from public;
revoke all on function public.push_remove_expired(text) from public;
grant execute on function public.push_subscribe(text,text,text) to authenticated;
grant execute on function public.push_unsubscribe(text) to authenticated;
grant execute on function public.push_is_subscribed(text) to authenticated;
grant execute on function public.push_claim(uuid,uuid,text) to service_role;
grant execute on function public.push_remove_expired(text) to service_role;
notify pgrst, 'reload schema';
commit;
