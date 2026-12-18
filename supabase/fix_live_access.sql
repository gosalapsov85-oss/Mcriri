-- МС РИРИ — ремонт живой базы одним запуском.
-- Для проекта, который создавался не по миграциям 005/007/009.
--
-- ЧТО СДЕЛАТЬ:
-- 1. Замените ВАША_ПОЧТА@example.com ниже на почту, под которой входите в /admin.
-- 2. Supabase → SQL Editor → вставьте весь файл → Run.
-- 3. Отключите Authentication → Allow new users to sign up.
-- 4. Проверьте: select public.site_is_owner(); должно вернуть true, когда вы вошли.
--
-- Скрипт можно запускать повторно: он ничего не удаляет из работ, цен и сообщений.

begin;

-- 1. Служебная схема руководителя и совместимое имя старой таблицы.
create schema if not exists chat_private;
create table if not exists chat_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on schema chat_private from anon, authenticated;
revoke all on chat_private.admins from anon, authenticated;
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

-- 2. Функции проверки владельца.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.admin_users where user_id = auth.uid())
      or exists(select 1 from chat_private.admins where user_id = auth.uid());
$$;
create or replace function public.site_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin();
$$;
revoke all on function public.is_admin() from public;
revoke all on function public.site_is_owner() from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.site_is_owner() to anon, authenticated;

-- 3. Владелец по почте. Ничего не делает, если аккаунт ещё не создан.
insert into chat_private.admins(user_id)
select id from auth.users where lower(email) = lower('ВАША_ПОЧТА@example.com')
on conflict (user_id) do nothing;
insert into public.admin_users(user_id)
select id from auth.users where lower(email) = lower('ВАША_ПОЧТА@example.com')
on conflict (user_id) do nothing;

-- 4. Только владелец меняет публичные данные и читает анкеты.
do $$
declare t text; op text;
begin
  foreach t in array array['portfolio','site_settings','ring_items'] loop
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

alter table public.intake_forms enable row level security;
drop policy if exists owner_guard_read on public.intake_forms;
create policy owner_guard_read on public.intake_forms as restrictive for select to public using (public.site_is_owner());
drop policy if exists owner_guard_update on public.intake_forms;
create policy owner_guard_update on public.intake_forms as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner());
drop policy if exists owner_guard_delete on public.intake_forms;
create policy owner_guard_delete on public.intake_forms as restrictive for delete to public using (public.site_is_owner());

-- 5. Файлы: портфолио и анкеты только для владельца, остальное — как было.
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

-- 6. Хранилище оформления главной: тексты и порядок разделов.
alter table public.site_settings add column if not exists visual_content jsonb not null default '{}'::jsonb;
alter table public.site_settings enable row level security;
grant select (visual_content) on public.site_settings to anon, authenticated;
grant update (visual_content) on public.site_settings to authenticated;
drop policy if exists visual_owner_allow on public.site_settings;
create policy visual_owner_allow on public.site_settings for update to authenticated using (public.site_is_owner()) with check (public.site_is_owner());
drop policy if exists visual_owner_guard on public.site_settings;
create policy visual_owner_guard on public.site_settings as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner());

-- 7. Итог: если владелец не найден, транзакция откатится и покажет причину.
do $$ begin
  if not exists(select 1 from chat_private.admins) then
    raise exception 'Владелец не добавлен: проверьте почту в скрипте и что аккаунт уже создан в Authentication → Users';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
