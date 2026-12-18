-- Preserve existing prices and content; add independent placement switches.
alter table public.portfolio add column if not exists on_vinyl boolean not null default false;
alter table public.portfolio add column if not exists in_portfolio boolean not null default true;
update public.portfolio set on_vinyl = true where featured = true and category <> 'sketch';
alter table public.site_settings drop constraint if exists site_settings_rpm_check;
update public.site_settings set rpm = least(2.5, greatest(0.25, rpm));
alter table public.site_settings alter column rpm set default 0.9;
alter table public.site_settings add constraint site_settings_rpm_check check (rpm >= 0.25 and rpm <= 2.5);
update public.site_settings set prices = jsonb_set(prices, '{piercing}',
  '{"tongue":3500,"septum":3000,"nostril":2500,"helix":2000,"eyebrow":2500,"ear":2000,"tragus":3000,"industrial":4000}'::jsonb ||
  jsonb_build_object('lobes', coalesce(prices->'piercing'->'lobes', prices->'piercing'->'ear', '2000'::jsonb)) ||
  coalesce(prices->'piercing', '{}'::jsonb));
insert into public.ring_items (text, kind, sort_order)
select v.text, 'sticker', v.sort_order from (values ('67',0), ('ДИНАСТИЯ',1), ('ПРОРВЁМСЯ ✦',2)) as v(text,sort_order)
where not exists (select 1 from public.ring_items where kind = 'sticker');
