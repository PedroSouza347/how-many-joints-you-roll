-- =====================================================================
-- Quantos becks você já enrolou? : banco de dados do ranking
-- Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo sem problema (o script recria o que precisa).
-- =====================================================================

-- ---------- Tabelas ----------
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  nickname            text not null,
  show_in_ranking     boolean not null default true,
  adult_confirmed_at  timestamptz not null,
  created_at          timestamptz not null default now()
);
create unique index if not exists profiles_nickname_lower_idx on public.profiles (lower(nickname));

create table if not exists public.entries (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists entries_user_created_idx on public.entries (user_id, created_at desc);
create index if not exists entries_created_idx on public.entries (created_at);

alter table public.profiles enable row level security;
alter table public.entries  enable row level security;

-- ---------- Validação do apelido ----------
create or replace function public.check_nickname(nick text)
returns void language plpgsql immutable set search_path = public as $$
declare
  bad text[] := array['porra','caralho','buceta','puta','viado','fdp','merda','cuzao','arrombad',
                      'piroca','nazi','hitler','retardad','estupr','pedofil'];
  w text;
begin
  if nick is null or nick !~ '^[A-Za-z0-9_.]{3,20}$' then
    raise exception 'Apelido precisa ter de 3 a 20 caracteres: letras, números, _ ou .' using errcode = 'P0001';
  end if;
  foreach w in array bad loop
    if position(w in lower(nick)) > 0 then
      raise exception 'Escolha outro apelido' using errcode = 'P0001';
    end if;
  end loop;
end $$;

-- ---------- Cadastro: cria o perfil e confere 18+ ----------
-- A data de nascimento só é usada pra conferir a idade; ela NÃO é guardada.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  nick  text := trim(new.raw_user_meta_data ->> 'nickname');
  birth date;
begin
  begin
    birth := (new.raw_user_meta_data ->> 'birthdate')::date;
  exception when others then
    birth := null;
  end;
  if birth is null or birth > (current_date - interval '18 years') then
    raise exception 'Precisa ter 18 anos ou mais' using errcode = 'P0001';
  end if;
  perform public.check_nickname(nick);
  -- login é por apelido: o e-mail interno tem que ser o do apelido
  if lower(new.email) <> replace(lower(nick), '.', '-') || '@quantosbecks.invalid' then
    raise exception 'Cadastro inválido' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles where lower(nickname) = lower(nick)) then
    raise exception 'Esse apelido já está em uso' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, nickname, adult_confirmed_at) values (new.id, nick, now());
  -- tira a data de nascimento dos dados guardados do usuário
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'birthdate' where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Ao trocar de apelido, valida de novo
create or replace function public.profiles_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.nickname is distinct from old.nickname then
    perform public.check_nickname(new.nickname);
  end if;
  new.id := old.id;
  new.adult_confirmed_at := old.adult_confirmed_at;
  new.created_at := old.created_at;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------- Registros: horário do servidor + anti-trapaça ----------
create or replace function public.entries_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  if new.user_id is null then
    raise exception 'Precisa estar logado' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.entries
             where user_id = new.user_id and created_at > now() - interval '60 seconds') then
    raise exception 'Calma! Espere 1 minuto entre um registro e outro' using errcode = 'P0001';
  end if;
  if (select count(*) from public.entries
      where user_id = new.user_id and created_at > now() - interval '24 hours') >= 40 then
    raise exception 'Limite de 40 registros em 24 horas' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists entries_guard on public.entries;
create trigger entries_guard before insert on public.entries
  for each row execute function public.entries_guard();

-- ---------- Regras de acesso (RLS) ----------
drop policy if exists "perfil: ver o meu"     on public.profiles;
drop policy if exists "perfil: editar o meu"  on public.profiles;
create policy "perfil: ver o meu"    on public.profiles for select to authenticated using (id = auth.uid());
create policy "perfil: editar o meu" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "registros: ver os meus"    on public.entries;
drop policy if exists "registros: criar os meus"  on public.entries;
drop policy if exists "registros: apagar os meus" on public.entries;
create policy "registros: ver os meus"    on public.entries for select to authenticated using (user_id = auth.uid());
create policy "registros: criar os meus"  on public.entries for insert to authenticated with check (user_id = auth.uid());
create policy "registros: apagar os meus" on public.entries for delete to authenticated
  using (user_id = auth.uid() and created_at > now() - interval '10 minutes');

-- ---------- Funções que o app chama ----------
-- Ranking público: só apelido e quantidade, de quem escolheu aparecer
create or replace function public.leaderboard(period text default 'week')
returns table (pos bigint, nickname text, total bigint)
language sql stable security definer set search_path = public as $$
  with since as (
    select case period
      when 'week'  then now() - interval '7 days'
      when 'month' then (date_trunc('month', now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo'
      else '-infinity'::timestamptz
    end as t
  )
  select rank() over (order by count(e.id) desc) as pos, p.nickname, count(e.id) as total
  from public.profiles p
  join public.entries e on e.user_id = p.id
  cross join since
  where p.show_in_ranking and e.created_at >= since.t
  group by p.id, p.nickname
  order by total desc, p.nickname
  limit 100;
$$;

-- Ver se um apelido está livre (antes do cadastro)
create or replace function public.nickname_available(nick text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where lower(nickname) = lower(trim(nick)));
$$;

-- Apagar a própria conta (e todos os registros dela)
create or replace function public.delete_my_account()
returns void language sql security definer set search_path = public as $$
  delete from auth.users where id = auth.uid();
$$;

-- ---------- Permissões ----------
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.entries from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (show_in_ranking) on public.profiles to authenticated; -- apelido é o login, não muda
grant select, insert, delete on public.entries to authenticated;

revoke execute on function public.check_nickname(text)    from public, anon, authenticated;
revoke execute on function public.handle_new_user()       from public, anon, authenticated;
revoke execute on function public.profiles_guard()        from public, anon, authenticated;
revoke execute on function public.entries_guard()         from public, anon, authenticated;
revoke execute on function public.leaderboard(text)       from public;
revoke execute on function public.nickname_available(text) from public;
revoke execute on function public.delete_my_account()     from public, anon;
grant execute on function public.leaderboard(text)        to anon, authenticated;
grant execute on function public.nickname_available(text) to anon, authenticated;
grant execute on function public.delete_my_account()      to authenticated;
