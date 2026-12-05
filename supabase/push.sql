-- =====================================================================
-- Lembrete diário (notificação push). Não precisa de conta.
-- Pode rodar de novo sem problema.
-- A função "lembrete" (supabase/functions/lembrete) é chamada de hora em hora
-- e manda a notificação pra quem marcou aquele horário.
-- As chaves VAPID são criadas pela própria função e ficam em push_keys
-- (ninguém de fora lê a chave privada).
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_subs (
  endpoint    text primary key check (char_length(endpoint) < 600),
  p256dh      text not null check (char_length(p256dh) between 80 and 100),
  auth        text not null check (char_length(auth) between 16 and 30),
  hour        smallint not null check (hour between 0 and 23),
  tz          text not null check (char_length(tz) < 60),
  lang        text not null default 'pt' check (lang in ('pt', 'en', 'es')),
  last_sent   date,
  created_at  timestamptz not null default now()
);
create table if not exists public.push_keys (
  id           int primary key default 1 check (id = 1),
  public_key   text not null,
  private_jwk  jsonb not null
);
alter table public.push_subs enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.push_subs, public.push_keys from anon, authenticated;

-- Chave pública (o app precisa dela pra se inscrever)
create or replace function public.push_public_key()
returns text language sql stable security definer set search_path = public as $$
  select public_key from public.push_keys where id = 1;
$$;

-- Inscrever / atualizar horário
create or replace function public.push_subscribe(ep text, key text, sec text, hr int, zone text, lng text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if ep !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com)/' then
    raise exception 'Serviço de notificação não suportado' using errcode = 'P0001';
  end if;
  if hr is null or hr not between 0 and 23 then raise exception 'Horário inválido' using errcode = 'P0001'; end if;
  begin perform now() at time zone zone; exception when others then zone := 'America/Sao_Paulo'; end;
  if (select count(*) from public.push_subs) >= 200000 then
    raise exception 'Muitas inscrições agora, tente mais tarde' using errcode = 'P0001';
  end if;
  insert into public.push_subs as s (endpoint, p256dh, auth, hour, tz, lang)
    values (ep, key, sec, hr, zone, case when lng in ('pt', 'en', 'es') then lng else 'pt' end)
  on conflict on constraint push_subs_pkey do update set p256dh = excluded.p256dh, auth = excluded.auth, hour = excluded.hour,
    tz = excluded.tz, lang = excluded.lang;
end $$;

create or replace function public.push_unsubscribe(ep text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subs s where s.endpoint = ep;
$$;

-- Usadas só pela função do servidor (chave de serviço)
create or replace function public.push_due()
returns table (endpoint text, p256dh text, auth text, lang text)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, s.lang from public.push_subs s
  where extract(hour from now() at time zone s.tz) = s.hour
    and (s.last_sent is null or s.last_sent < (now() at time zone s.tz)::date)
  limit 5000;
$$;
create or replace function public.push_mark(eps text[])
returns void language sql security definer set search_path = public as $$
  update public.push_subs s set last_sent = (now() at time zone s.tz)::date where s.endpoint = any(eps);
$$;
create or replace function public.push_drop(eps text[])
returns void language sql security definer set search_path = public as $$
  delete from public.push_subs s where s.endpoint = any(eps);
$$;

revoke execute on function public.push_public_key()                                  from public;
revoke execute on function public.push_subscribe(text, text, text, int, text, text)  from public;
revoke execute on function public.push_unsubscribe(text)                             from public;
revoke execute on function public.push_due()                                         from public, anon, authenticated;
revoke execute on function public.push_mark(text[])                                  from public, anon, authenticated;
revoke execute on function public.push_drop(text[])                                  from public, anon, authenticated;
grant execute on function public.push_public_key()                                  to anon, authenticated;
grant execute on function public.push_subscribe(text, text, text, int, text, text)  to anon, authenticated;
grant execute on function public.push_unsubscribe(text)                             to anon, authenticated;
grant execute on function public.push_due()                                         to service_role;
grant execute on function public.push_mark(text[])                                  to service_role;
grant execute on function public.push_drop(text[])                                  to service_role;
grant select, insert on public.push_keys to service_role;

-- Chama a função de hora em hora (minuto 0)
select cron.unschedule('lembrete-diario') where exists (select 1 from cron.job where jobname = 'lembrete-diario');
select cron.schedule('lembrete-diario', '0 * * * *', $cron$
  select net.http_post(
    url := 'https://ggotsysublvlfuhkjjgs.supabase.co/functions/v1/lembrete',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
$cron$);
