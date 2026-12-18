begin;
-- IMPORTANT: apply only after 005 and after adding the artist to chat_private.admins.
-- RLS below makes the artist the only writer to studio data even when clients sign up.
do $$ begin
  if not exists(select 1 from chat_private.admins) then raise exception 'Add the artist UID to chat_private.admins before this migration'; end if;
end $$;
create or replace function public.site_is_owner() returns boolean
language sql stable security definer set search_path = pg_catalog, chat_private as $$
  select exists(select 1 from chat_private.admins where user_id = auth.uid());
$$;
revoke all on function public.site_is_owner() from public;
grant execute on function public.site_is_owner() to anon, authenticated;

-- Restrictive policies apply in addition to all legacy permissive policies.
do $$
declare t text; op text;
begin
  foreach t in array array['portfolio','site_settings','ring_items'] loop
    execute format('alter table public.%I enable row level security',t);
    foreach op in array array['insert','update','delete'] loop
      execute format('drop policy if exists %I on public.%I', 'owner_guard_'||op, t);
      if op='insert' then
        execute format('create policy %I on public.%I as restrictive for insert to public with check (public.site_is_owner())','owner_guard_'||op,t);
      elsif op='update' then
        execute format('create policy %I on public.%I as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner())','owner_guard_'||op,t);
      else
        execute format('create policy %I on public.%I as restrictive for delete to public using (public.site_is_owner())','owner_guard_'||op,t);
      end if;
    end loop;
  end loop;
end $$;
alter table public.intake_forms enable row level security;
drop policy if exists owner_guard_read on public.intake_forms;
create policy owner_guard_read on public.intake_forms as restrictive for select to public using (public.site_is_owner());
drop policy if exists owner_guard_delete on public.intake_forms;
create policy owner_guard_delete on public.intake_forms as restrictive for delete to public using (public.site_is_owner());
drop policy if exists owner_guard_update on public.intake_forms;
create policy owner_guard_update on public.intake_forms as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner());
-- Visitors can still upload intake references; only the owner may read them.
drop policy if exists owner_guard_storage_insert on storage.objects;
create policy owner_guard_storage_insert on storage.objects as restrictive for insert to public with check (bucket_id <> 'portfolio' or public.site_is_owner());
drop policy if exists owner_guard_storage_update on storage.objects;
create policy owner_guard_storage_update on storage.objects as restrictive for update to public using (bucket_id <> 'portfolio' or public.site_is_owner()) with check (bucket_id <> 'portfolio' or public.site_is_owner());
drop policy if exists owner_guard_storage_delete on storage.objects;
create policy owner_guard_storage_delete on storage.objects as restrictive for delete to public using (bucket_id not in ('portfolio','intake') or public.site_is_owner());
drop policy if exists owner_guard_storage_read on storage.objects;
create policy owner_guard_storage_read on storage.objects as restrictive for select to public using (bucket_id <> 'intake' or public.site_is_owner());

alter table chat_private.conversations add column if not exists customer_id uuid references auth.users(id) on delete set null;
alter table chat_private.conversations add column if not exists paid_completed_at timestamptz;
create table if not exists chat_private.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references auth.users(id) on delete cascade,
  conversation_id uuid not null references chat_private.conversations(id),
  display_name text not null check(char_length(display_name) between 1 and 80),
  rating integer not null check(rating between 1 and 5),
  body text not null check(char_length(body) between 1 and 1500),
  created_at timestamptz not null default now()
);
revoke all on chat_private.reviews from public, anon, authenticated;

-- Existing anonymous conversations remain unlinked. New conversations created
-- while signed in are linked to that account, never by a client-supplied ID.
create or replace function public.chat_create(p_name text, p_secret text)
returns uuid language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare new_id uuid; customer uuid;
begin
  if p_name is null or length(trim(p_name)) not between 1 and 80 or p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'Некорректные данные'; end if;
  if auth.uid() is not null and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false and not public.site_is_owner() then customer := auth.uid(); end if;
  insert into chat_private.conversations(client_name,secret_hash,customer_id)
  values (trim(p_name), encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'), customer) returning id into new_id;
  return new_id;
end $$;
-- Report whether the conversation was started by the current account, without
-- disclosing the linked customer's ID to a holder of an old recovery code.
create or replace function public.chat_read(p_id uuid, p_secret text default '')
returns jsonb language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare c chat_private.conversations%rowtype; is_owner boolean;
begin
  select public.site_is_owner() into is_owner;
  select * into c from chat_private.conversations where id=p_id and (is_owner or (p_secret ~ '^[0-9a-f]{64}$' and secret_hash=encode(sha256(convert_to(p_secret,'UTF8')),'hex')));
  if not found then raise exception 'Диалог не найден или неверный секретный код'; end if;
  return jsonb_build_object('id',c.id,'client_name',c.client_name,'created_at',c.created_at,'customer_account_matches',coalesce(c.customer_id=auth.uid(),false),
    'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'sender',m.sender,'body',m.body,'created_at',m.created_at) order by m.created_at,m.id) from chat_private.messages m where m.conversation_id=c.id),'[]'::jsonb));
end $$;
create or replace function public.chat_admin_list()
returns jsonb language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if not public.site_is_owner() then raise exception 'Нет доступа к переписке'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'client_name',c.client_name,'updated_at',c.updated_at,'has_account',c.customer_id is not null,'paid_completed_at',c.paid_completed_at) order by c.updated_at desc)
    from (select * from chat_private.conversations order by updated_at desc limit 200) c),'[]'::jsonb);
end $$;
create or replace function public.chat_admin_complete(p_id uuid)
returns void language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if not public.site_is_owner() then raise exception 'Нет доступа'; end if;
  update chat_private.conversations set paid_completed_at=now(),updated_at=now() where id=p_id and customer_id is not null and paid_completed_at is null;
  if not found then raise exception 'Заказ не найден, уже закрыт или создан без аккаунта'; end if;
end $$;
create or replace function public.review_status()
returns jsonb language plpgsql security definer set search_path = pg_catalog, chat_private as $$
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Войдите в аккаунт'; end if;
  return jsonb_build_object('has_review',exists(select 1 from chat_private.reviews where customer_id=auth.uid()),'eligible',exists(select 1 from chat_private.conversations where customer_id=auth.uid() and paid_completed_at is not null));
end $$;
create or replace function public.review_submit(p_name text,p_rating integer,p_body text)
returns uuid language plpgsql security definer set search_path = pg_catalog, chat_private as $$
declare cid uuid; rid uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Войдите в аккаунт'; end if;
  if p_name is null or length(trim(p_name)) not between 1 and 80 or p_body is null or length(trim(p_body)) not between 1 and 1500 or p_rating is null or p_rating not between 1 and 5 then raise exception 'Проверьте имя, оценку и текст'; end if;
  select id into cid from chat_private.conversations where customer_id=auth.uid() and paid_completed_at is not null order by paid_completed_at desc limit 1;
  if cid is null then raise exception 'Отзыв доступен после подтверждённого и завершённого заказа'; end if;
  if exists(select 1 from chat_private.reviews where customer_id=auth.uid()) then raise exception 'Вы уже оставили отзыв'; end if;
  insert into chat_private.reviews(customer_id,conversation_id,display_name,rating,body) values(auth.uid(),cid,trim(p_name),p_rating,trim(p_body)) returning id into rid;
  return rid;
exception when unique_violation then raise exception 'Вы уже оставили отзыв';
end $$;
create or replace function public.review_list()
returns jsonb language sql stable security definer set search_path = pg_catalog, chat_private as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',r.display_name,'rating',r.rating,'body',r.body,'created_at',r.created_at) order by r.created_at desc),'[]'::jsonb)
  from (select * from chat_private.reviews order by created_at desc limit 100) r;
$$;
revoke all on function public.chat_admin_complete(uuid) from public;
revoke all on function public.review_status() from public;
revoke all on function public.review_submit(text,integer,text) from public;
revoke all on function public.review_list() from public;
grant execute on function public.chat_admin_complete(uuid) to authenticated;
grant execute on function public.review_status() to authenticated;
grant execute on function public.review_submit(text,integer,text) to authenticated;
grant execute on function public.review_list() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
