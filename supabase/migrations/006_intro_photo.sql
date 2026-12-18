-- Preserve existing settings. The owner must grant column-level UPDATE after
-- confirming that restrictive site_settings policies permit only their UID.
alter table public.site_settings add column if not exists intro_image_url text;
notify pgrst, 'reload schema';
