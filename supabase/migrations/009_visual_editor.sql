-- Requires 007 and a configured owner in chat_private.admins.
-- This column holds only public-page text, group order and portfolio IDs.
begin;
do $$ begin
  if to_regprocedure('public.site_is_owner()') is null then raise exception 'Apply migration 007 and configure the owner first'; end if;
  if not exists(select 1 from chat_private.admins) then raise exception 'Configure the owner first'; end if;
end $$;
alter table public.site_settings add column if not exists visual_content jsonb not null default '{}'::jsonb;
alter table public.site_settings enable row level security;
grant select (visual_content) on public.site_settings to anon, authenticated;
grant update (visual_content) on public.site_settings to authenticated;
drop policy if exists visual_owner_allow on public.site_settings;
create policy visual_owner_allow on public.site_settings for update to authenticated using (public.site_is_owner()) with check (public.site_is_owner());
drop policy if exists visual_owner_guard on public.site_settings;
create policy visual_owner_guard on public.site_settings as restrictive for update to public using (public.site_is_owner()) with check (public.site_is_owner());
notify pgrst, 'reload schema';
commit;
