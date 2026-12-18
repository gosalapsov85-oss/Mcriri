-- МС РИРИ 💿 — Supabase schema
create table if not exists public.site_settings (
  id int primary key default 1,
  banner_text text not null default 'WALK-IN СЕГОДНЯ ✦ ЗАПИСЬ ОТКРЫТА ✦ @ramenobaka',
  rpm numeric not null default 1.2 check (rpm >= 0.25 and rpm <= 4.0),
  prices jsonb not null default '{"tattoo":{"s":6000,"m":12000,"l":22000,"xl":40000},"piercing":{"tongue":3500,"septum":3000,"nostril":2500,"helix":2000,"eyebrow":2500,"ear":2000}}'::jsonb,
  updated_at timestamptz default now()
);
create table if not exists public.portfolio (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  title text not null default '',
  category text not null check (category in ('bw','sketch','piercing','healed')),
  featured boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists public.ring_items (
  id uuid primary key default gen_random_uuid(),
  text text not null default '',
  kind text not null default 'sticker' check (kind in ('sticker','preview')),
  image_url text,
  sort_order int not null default 0,
  created_at timestamptz default now()
);
create table if not exists public.intake_forms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  telegram text not null,
  age int not null check (age >= 18),
  service text not null,
  placement text not null default '',
  size_cm text not null default '',
  description text not null default '',
  photo_url text,
  health_ok boolean not null default false,
  health_notes text[] not null default '{}',
  created_at timestamptz default now()
);
alter table public.site_settings enable row level security;
alter table public.portfolio enable row level security;
alter table public.ring_items enable row level security;
alter table public.intake_forms enable row level security;
-- Only users explicitly added to admin_users may manage content or read leads.
create table if not exists public.admin_users (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admin_users enable row level security;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke all on public.admin_users from anon, authenticated;
create policy "public read" on public.site_settings for select using (true);
create policy "public read" on public.portfolio for select using (true);
create policy "public read" on public.ring_items for select using (true);
create policy "admin manage settings" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin manage portfolio" on public.portfolio for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin manage ring" on public.ring_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public submit intake" on public.intake_forms for insert to anon, authenticated with check (age >= 18 and health_ok = true);
create policy "admin read intake" on public.intake_forms for select to authenticated using (public.is_admin());
create policy "admin delete intake" on public.intake_forms for delete to authenticated using (public.is_admin());
insert into public.site_settings (id) values (1) on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('portfolio', 'portfolio', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']),
 ('intake', 'intake', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;
create policy "public portfolio images" on storage.objects for select using (bucket_id = 'portfolio');
create policy "admin upload portfolio" on storage.objects for insert to authenticated with check (bucket_id = 'portfolio' and public.is_admin());
create policy "admin delete portfolio images" on storage.objects for delete to authenticated using (bucket_id = 'portfolio' and public.is_admin());
create policy "public upload references" on storage.objects for insert to anon, authenticated with check (bucket_id = 'intake');
create policy "admin read references" on storage.objects for select to authenticated using (bucket_id = 'intake' and public.is_admin());
create policy "admin delete references" on storage.objects for delete to authenticated using (bucket_id = 'intake' and public.is_admin());
