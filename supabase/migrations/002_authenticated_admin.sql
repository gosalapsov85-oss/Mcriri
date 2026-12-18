-- Every authenticated user is an administrator. Disable public sign-ups and
-- remove any untrusted users before applying these policies.
-- Existing admin_users data is retained but is no longer consulted.
alter policy "admin manage settings" on public.site_settings using (true) with check (true);
alter policy "admin manage portfolio" on public.portfolio using (true) with check (true);
alter policy "admin manage ring" on public.ring_items using (true) with check (true);
alter policy "admin read intake" on public.intake_forms using (true);
alter policy "admin delete intake" on public.intake_forms using (true);
alter policy "admin upload portfolio" on storage.objects with check (bucket_id = 'portfolio');
alter policy "admin delete portfolio images" on storage.objects using (bucket_id = 'portfolio');
alter policy "admin read references" on storage.objects using (bucket_id = 'intake');
alter policy "admin delete references" on storage.objects using (bucket_id = 'intake');
