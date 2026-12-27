-- Basic anti-spam without external services.
-- Limits anonymous form submissions and new chat conversations per client IP.
-- Volumetric DDoS is handled by the hosting edge, not by this file.
begin;

create table if not exists public.rate_events (
  id bigserial primary key,
  scope text not null,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup on public.rate_events (scope, bucket, created_at desc);
alter table public.rate_events enable row level security;
revoke all on public.rate_events from anon, authenticated;
revoke all on sequence public.rate_events_id_seq from anon, authenticated;

-- Client address as seen by PostgREST; empty when the request did not come through the API.
create or replace function public.request_ip() returns text
language sql stable as $$
  select coalesce(nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), ''), '');
$$;
revoke all on function public.request_ip() from public, anon, authenticated;

-- Sliding window counter. Only security-definer code may spend a token.
create or replace function public.rate_allow(p_scope text, p_bucket text, p_limit int, p_window interval)
returns boolean
language plpgsql security definer set search_path = public as $$
declare used int;
begin
  delete from public.rate_events where created_at < now() - interval '1 day';
  select count(*) into used from public.rate_events
    where scope = p_scope and bucket = p_bucket and created_at > now() - p_window;
  if used >= p_limit then
    return false;
  end if;
  insert into public.rate_events (scope, bucket) values (p_scope, p_bucket);
  return true;
end $$;
revoke all on function public.rate_allow(text, text, int, interval) from public, anon, authenticated;

-- Intake forms: three submissions per hour per address.
create or replace function public.intake_rate_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare ip text := public.request_ip();
begin
  if ip <> '' and not public.rate_allow('intake_ip', ip, 3, interval '1 hour') then
    raise exception 'Слишком много заявок с этого адреса. Попробуйте позже или напишите в Telegram.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.intake_rate_guard() from public, anon, authenticated;
drop trigger if exists intake_rate_guard on public.intake_forms;
create trigger intake_rate_guard before insert on public.intake_forms
  for each row execute function public.intake_rate_guard();

-- Chat: five new dialogs per hour and forty messages per ten minutes per address.
do $$ begin
  if to_regclass('chat_private.conversations') is not null then
    execute $f$
      create or replace function chat_private.conversation_rate_guard() returns trigger
      language plpgsql security definer set search_path = public, chat_private as $g$
      declare ip text := public.request_ip();
      begin
        if ip <> '' and not public.rate_allow('chat_create_ip', ip, 5, interval '1 hour') then
          raise exception 'Слишком много новых диалогов. Напишите в Telegram.' using errcode = 'P0001';
        end if;
        return new;
      end $g$;
    $f$;
    execute 'revoke all on function chat_private.conversation_rate_guard() from public, anon, authenticated';
    execute 'drop trigger if exists conversation_rate_guard on chat_private.conversations';
    execute 'create trigger conversation_rate_guard before insert on chat_private.conversations for each row execute function chat_private.conversation_rate_guard()';
  end if;
end $$;

do $$ begin
  if to_regclass('chat_private.messages') is not null then
    execute $f$
      create or replace function chat_private.message_rate_guard() returns trigger
      language plpgsql security definer set search_path = public, chat_private as $g$
      declare ip text := public.request_ip();
      begin
        if ip <> '' and not public.rate_allow('chat_send_ip', ip, 40, interval '10 minutes') then
          raise exception 'Слишком часто. Подождите немного и отправьте снова.' using errcode = 'P0001';
        end if;
        return new;
      end $g$;
    $f$;
    execute 'revoke all on function chat_private.message_rate_guard() from public, anon, authenticated';
    execute 'drop trigger if exists message_rate_guard on chat_private.messages';
    execute 'create trigger message_rate_guard before insert on chat_private.messages for each row execute function chat_private.message_rate_guard()';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
