-- Existing site_settings tables may predate the rpm setting.
-- No other settings or permissions are changed.
alter table public.site_settings
  add column if not exists rpm numeric not null default 0.9;
notify pgrst, 'reload schema';
