-- Private first-party chat. After running this migration, add the artist's
-- Supabase Auth user ID to chat_private.admins using the README instructions.
-- Never expose this schema or grant table access to anon/authenticated users.
create schema if not exists chat_private;
revoke all on schema chat_private from public, anon, authenticated;
create table if not exists chat_private.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists chat_private.conversations (
  id uuid primary key default gen_random_uuid(),
  secret_hash text not null,
  client_name text not null check (char_length(client_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists chat_private.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references chat_private.conversations(id) on delete cascade,
  sender text not null check (sender in ('client','artist')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_conversation_created on chat_private.messages (conversation_id, created_at, id);
revoke all on all tables in schema chat_private from public, anon, authenticated;

create or replace function public.chat_create(p_name text, p_secret text)
returns uuid language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare new_id uuid;
begin
  if p_name is null or length(trim(p_name)) not between 1 and 80 or p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'Некорректные данные'; end if;
  insert into chat_private.conversations(client_name,secret_hash)
  values (trim(p_name), encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')) returning id into new_id;
  return new_id;
end $$;

create or replace function public.chat_read(p_id uuid, p_secret text default '')
returns jsonb language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare c chat_private.conversations%rowtype; is_owner boolean;
begin
  select exists(select 1 from chat_private.admins where user_id=auth.uid()) into is_owner;
  select * into c from chat_private.conversations where id=p_id and (is_owner or (p_secret ~ '^[0-9a-f]{64}$' and secret_hash=encode(sha256(convert_to(p_secret,'UTF8')),'hex')));
  if not found then raise exception 'Диалог не найден или неверный секретный код'; end if;
  return jsonb_build_object('id',c.id,'client_name',c.client_name,'created_at',c.created_at,
    'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'sender',m.sender,'body',m.body,'created_at',m.created_at) order by m.created_at,m.id) from chat_private.messages m where m.conversation_id=c.id),'[]'::jsonb));
end $$;

create or replace function public.chat_send(p_id uuid, p_secret text, p_body text)
returns uuid language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare is_owner boolean; message_id uuid;
begin
  if p_body is null or length(trim(p_body)) not between 1 and 2000 then raise exception 'Сообщение должно содержать от 1 до 2000 символов'; end if;
  select exists(select 1 from chat_private.admins where user_id=auth.uid()) into is_owner;
  if not exists(select 1 from chat_private.conversations where id=p_id and (is_owner or (p_secret ~ '^[0-9a-f]{64}$' and secret_hash=encode(sha256(convert_to(p_secret,'UTF8')),'hex')))) then raise exception 'Диалог не найден или неверный секретный код'; end if;
  insert into chat_private.messages(conversation_id,sender,body) values(p_id,case when is_owner then 'artist' else 'client' end,trim(p_body)) returning id into message_id;
  update chat_private.conversations set updated_at=now() where id=p_id;
  return message_id;
end $$;

create or replace function public.chat_admin_list()
returns jsonb language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if not exists(select 1 from chat_private.admins where user_id=auth.uid()) then raise exception 'Нет доступа к переписке'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'client_name',c.client_name,'updated_at',c.updated_at) order by c.updated_at desc)
    from (select * from chat_private.conversations order by updated_at desc limit 200) c),'[]'::jsonb);
end $$;
revoke all on function public.chat_create(text,text) from public;
revoke all on function public.chat_read(uuid,text) from public;
revoke all on function public.chat_send(uuid,text,text) from public;
revoke all on function public.chat_admin_list() from public;
grant execute on function public.chat_create(text,text) to anon, authenticated;
grant execute on function public.chat_read(uuid,text) to anon, authenticated;
grant execute on function public.chat_send(uuid,text,text) to anon, authenticated;
grant execute on function public.chat_admin_list() to authenticated;
notify pgrst, 'reload schema';
