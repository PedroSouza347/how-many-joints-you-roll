-- =====================================================================
-- Grupos de amigos (ranking privado). Rodar depois do schema.sql.
-- Pode rodar de novo sem problema.
-- Ninguém acessa as tabelas direto: tudo passa pelas funções abaixo.
-- =====================================================================
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 30),
  code        text not null unique,
  owner       uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
revoke all on public.groups, public.group_members from anon, authenticated;

-- Criar grupo: devolve o código de convite
create or replace function public.create_group(gname text)
returns table (g_id uuid, g_name text, g_code text)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c   text;
  gid uuid;
begin
  if uid is null then raise exception 'Precisa estar logado' using errcode = 'P0001'; end if;
  gname := trim(gname);
  if gname is null or char_length(gname) not between 2 and 30 then
    raise exception 'O nome do grupo precisa ter de 2 a 30 caracteres' using errcode = 'P0001';
  end if;
  if (select count(*) from public.group_members where user_id = uid) >= 10 then
    raise exception 'Você já está em 10 grupos, que é o máximo' using errcode = 'P0001';
  end if;
  if (select count(*) from public.groups where owner = uid and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Muitos grupos criados hoje. Tente amanhã' using errcode = 'P0001';
  end if;
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      into c from generate_series(1, 6);
    exit when not exists (select 1 from public.groups where code = c);
  end loop;
  insert into public.groups (name, code, owner) values (gname, c, uid) returning id into gid;
  insert into public.group_members (group_id, user_id) values (gid, uid);
  return query select gid, gname, c;
end $$;

-- Entrar num grupo pelo código
create or replace function public.join_group(gcode text)
returns table (g_id uuid, g_name text)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  gid uuid;
  gn  text;
begin
  if uid is null then raise exception 'Precisa estar logado' using errcode = 'P0001'; end if;
  select id, name into gid, gn from public.groups where code = upper(trim(gcode));
  if gid is null then raise exception 'Código de grupo não encontrado' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.group_members where group_id = gid and user_id = uid) then
    if (select count(*) from public.group_members where user_id = uid) >= 10 then
      raise exception 'Você já está em 10 grupos, que é o máximo' using errcode = 'P0001';
    end if;
    if (select count(*) from public.group_members where group_id = gid) >= 50 then
      raise exception 'Esse grupo já está cheio (50 pessoas)' using errcode = 'P0001';
    end if;
    insert into public.group_members (group_id, user_id) values (gid, uid);
  end if;
  return query select gid, gn;
end $$;

-- Sair de um grupo (grupo vazio é apagado)
create or replace function public.leave_group(gid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.group_members where group_id = gid and user_id = auth.uid();
  delete from public.groups g where g.id = gid
    and not exists (select 1 from public.group_members m where m.group_id = gid);
end $$;

-- Meus grupos
create or replace function public.my_groups()
returns table (g_id uuid, g_name text, g_code text, members bigint, is_owner boolean)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.code,
         (select count(*) from public.group_members m2 where m2.group_id = g.id),
         g.owner = auth.uid()
  from public.groups g
  join public.group_members m on m.group_id = g.id and m.user_id = auth.uid()
  order by m.joined_at;
$$;

-- Ranking do grupo (só pra quem é membro; mostra todos os membros, até quem tem 0)
create or replace function public.group_leaderboard(gid uuid, period text default 'week')
returns table (pos bigint, nickname text, total bigint)
language sql stable security definer set search_path = public as $$
  with since as (
    select case period
      when 'week'  then now() - interval '7 days'
      when 'month' then (date_trunc('month', now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo'
      else '-infinity'::timestamptz
    end as t
  )
  select rank() over (order by count(e.id) desc), p.nickname, count(e.id)
  from since
  cross join public.group_members m
  join public.profiles p on p.id = m.user_id
  left join public.entries e on e.user_id = p.id and e.created_at >= since.t
  where m.group_id = gid
    and exists (select 1 from public.group_members x where x.group_id = gid and x.user_id = auth.uid())
  group by p.id, p.nickname
  order by 3 desc, p.nickname;
$$;

revoke execute on function public.create_group(text)            from public, anon;
revoke execute on function public.join_group(text)              from public, anon;
revoke execute on function public.leave_group(uuid)             from public, anon;
revoke execute on function public.my_groups()                   from public, anon;
revoke execute on function public.group_leaderboard(uuid, text) from public, anon;
grant execute on function public.create_group(text)            to authenticated;
grant execute on function public.join_group(text)              to authenticated;
grant execute on function public.leave_group(uuid)             to authenticated;
grant execute on function public.my_groups()                   to authenticated;
grant execute on function public.group_leaderboard(uuid, text) to authenticated;
