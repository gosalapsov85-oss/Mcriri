-- МС РИРИ — ремонт живой базы одним запуском.
-- Для проекта, который создавался не по миграциям 005/007/009.
--
-- ЧТО СДЕЛАТЬ:
-- 1. Замените ВАША_ПОЧТА@example.com ниже на почту, под которой входите в /admin.
-- 2. Supabase → SQL Editor → вставьте весь файл → Run.
-- 3. Отключите Authentication → Allow new users to sign up.
-- 4. Войдите на сайт и проверьте: select public.site_is_owner(); должно вернуть true.
--
-- Скрипт повторяемый, работает с частично созданной базой и не удаляет
-- работы, цены, анкеты и сообщения. Он не требует ON CONFLICT и не меняет
-- структуру старых таблиц.

begin;

-- 1. Список владельцев в отдельной схеме.
create schema if not exists chat_private;
create table if not exists chat_private.admins (
  user_id uuid references auth.users(id) on delete cascade
);
do $$ begin
  create unique index if not exists chat_private_admins_user_id_key on chat_private.admins(user_id);
exception when others then
  raise notice 'Индекс уникальности не создан: %', sqlerrm;
end $$;
revoke all on schema chat_private from anon, authenticated;
revoke all on chat_private.admins from anon, authenticated;

-- Старая admin_users в живых проектах бывает другой структуры, поэтому её
-- только закрываем от клиентов, но не переделываем.
do $$ begin
  if to_regclass('public.admin_users') is not null then
    execute 'alter table public.admin_users enable row level security';
    execute 'revoke all on public.admin_users from anon, authenticated';
  end if;
end $$;

-- 2. Функции проверки владельца.
-- Основной источник — chat_private.admins. Старая admin_users учитывается,
-- только если в ней действительно есть столбец user_id.
create or replace function public.is_admin() returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  if exists(select 1 from chat_private.admins where user_id = auth.uid()) then
    return true;
  end if;
  if exists(
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_users' and column_name = 'user_id'
  ) then
    return exists(select 1 from public.admin_users where user_id = auth.uid());
  end if;
  return false;
end $$;
create or replace function public.site_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin();
$$;
revoke all on function public.is_admin() from public;
revoke all on function public.site_is_owner() from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.site_is_owner() to anon, authenticated;

-- 3. Владелец по почте. Без ON CONFLICT: в старых таблицах может не быть ключа.
do $$
declare uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower('ВАША_ПОЧТА@example.com') limit 1;
  if uid is null then
    raise exception 'Аккаунт с этой почтой не найден в Authentication → Users';
  end if;
  if not exists(select 1 from chat_private.admins where user_id = uid) then
    insert into chat_private.admins(user_id) values (uid);
  end if;
end $$;

-- 4. Только владелец меняет публичные данные.
do $$
declare t text; op text;
begin
  foreach t in array array['portfolio','site_settings','ring_items'] loop
    if to_regclass('public.'||t) is null then
      continue;
    end if;
    execute format('alter table public.%I enable row level security', t);
    foreach op in array array['insert','update','delete'] loop
      execute format('drop policy if exists %I on public.%I', 'owner_guard_'||op, t);
      if op = 'insert' then
        execute format('create policy %I on public.%I as restrictive for insert to public with check (public.site_is_owner())', 'owner_guard_'||op, t);
      elsif op = 'update' then
        execute format('create policy %I on public.%I as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner())', 'owner_guard_'||op, t);
      else
        execute format('create policy %I on public.%I as restrictive for delete to public using (public.site_is_owner())', 'owner_guard_'||op, t);
      end if;
    end loop;
  end loop;
end $$;

-- 5. Анкеты читает только владелец.
do $$ begin
  if to_regclass('public.intake_forms') is not null then
    execute 'alter table public.intake_forms enable row level security';
    execute 'drop policy if exists owner_guard_read on public.intake_forms';
    execute 'create policy owner_guard_read on public.intake_forms as restrictive for select to public using (public.site_is_owner())';
    execute 'drop policy if exists owner_guard_update on public.intake_forms';
    execute 'create policy owner_guard_update on public.intake_forms as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner())';
    execute 'drop policy if exists owner_guard_delete on public.intake_forms';
    execute 'create policy owner_guard_delete on public.intake_forms as restrictive for delete to public using (public.site_is_owner())';
  end if;
end $$;

-- 6. Файлы: портфолио и анкеты только для владельца, остальное — как было.
do $$
begin
  drop policy if exists owner_guard_storage_insert on storage.objects;
  create policy owner_guard_storage_insert on storage.objects as restrictive for insert to public with check (bucket_id <> 'portfolio' or public.site_is_owner());
  drop policy if exists owner_guard_storage_update on storage.objects;
  create policy owner_guard_storage_update on storage.objects as restrictive for update to public using (bucket_id <> 'portfolio' or public.site_is_owner()) with check (bucket_id <> 'portfolio' or public.site_is_owner());
  drop policy if exists owner_guard_storage_delete on storage.objects;
  create policy owner_guard_storage_delete on storage.objects as restrictive for delete to public using (bucket_id not in ('portfolio','intake') or public.site_is_owner());
  drop policy if exists owner_guard_storage_read on storage.objects;
  create policy owner_guard_storage_read on storage.objects as restrictive for select to public using (bucket_id <> 'intake' or public.site_is_owner());
exception when others then
  raise notice 'Правила Storage не применены: %', sqlerrm;
end $$;

-- 7. Оформление главной: тексты и порядок разделов для редактора.
do $$ begin
  if to_regclass('public.site_settings') is not null then
    execute 'alter table public.site_settings add column if not exists visual_content jsonb not null default ''{}''::jsonb';
    execute 'alter table public.site_settings enable row level security';
    execute 'grant select (visual_content) on public.site_settings to anon, authenticated';
    execute 'grant update (visual_content) on public.site_settings to authenticated';
    execute 'drop policy if exists visual_owner_allow on public.site_settings';
    execute 'create policy visual_owner_allow on public.site_settings for update to authenticated using (public.site_is_owner()) with check (public.site_is_owner())';
    execute 'drop policy if exists visual_owner_guard on public.site_settings';
    execute 'create policy visual_owner_guard on public.site_settings as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner())';
  end if;
end $$;

-- 8. Итог: если владелец не найден, транзакция откатится и покажет причину.
do $$ begin
  if not exists(select 1 from chat_private.admins) then
    raise exception 'Владелец не добавлен: проверьте почту в скрипте и что аккаунт уже создан в Authentication → Users';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
