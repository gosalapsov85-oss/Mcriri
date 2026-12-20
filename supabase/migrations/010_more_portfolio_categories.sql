-- Extra public filters: colour tattoos and lettering.
-- Safe to re-run; existing works keep their category.
alter table public.portfolio drop constraint if exists portfolio_category_check;
alter table public.portfolio add constraint portfolio_category_check
  check (category in ('bw','color','lettering','piercing','healed','sketch'));
notify pgrst, 'reload schema';
