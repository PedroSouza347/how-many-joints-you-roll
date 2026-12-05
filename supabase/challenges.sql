-- =====================================================================
-- Desafios dentro dos grupos. Rodar depois do groups.sql.
-- Pode rodar de novo sem problema.
--   'menos': quem registrar MENOS no período ganha
--   'pausa': quem ficar mais tempo sem registrar desde o início ganha
-- =====================================================================
create table if not exists public.challenges (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  kind        text not null check (kind in ('menos', 'pausa')),
  days        int  not null check (days in (3, 7, 14, 30)),
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz not null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists challenges_group_idx on public.challenges (group_id, starts_at desc);
alter table public.challenges enable row level security;
revoke all on public.challenges from anon, authenticated;

create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid());
$$;

-- Criar desafio (um ativo por grupo)
create or replace function public.create_challenge(gid uuid, ckind text, cdays int)
returns table (c_id uuid, c_kind text, c_days int, c_starts timestamptz, c_ends timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid;
begin
  if uid is null then raise exception 'Precisa estar logado' using errcode = 'P0001'; end if;
  if not public.is_group_member(gid) then raise exception 'Você não está nesse grupo' using errcode = 'P0001'; end if;
  if ckind not in ('menos', 'pausa') or cdays not in (3, 7, 14, 30) then
    raise exception 'Desafio inválido' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.challenges where group_id = gid and ends_at > now()) then
    raise exception 'Já tem um desafio rolando nesse grupo' using errcode = 'P0001';
  end if;
  if (select count(*) from public.challenges where created_by = uid and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Muitos desafios criados hoje. Tente amanhã' using errcode = 'P0001';
  end if;
  insert into public.challenges (group_id, kind, days, ends_at, created_by)
    values (gid, ckind, cdays, now() + make_interval(days => cdays), uid)
    returning id into cid;
  return query select c.id, c.kind, c.days, c.starts_at, c.ends_at from public.challenges c where c.id = cid;
end $$;

-- Último desafio do grupo (rolando ou o que acabou por último)
create or replace function public.group_challenge(gid uuid)
returns table (c_id uuid, c_kind text, c_days int, c_starts timestamptz, c_ends timestamptz, c_by text, c_mine boolean, c_active boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.days, c.starts_at, c.ends_at, p.nickname, c.created_by = auth.uid(), c.ends_at > now()
  from public.challenges c
  left join public.profiles p on p.id = c.created_by
  where c.group_id = gid and public.is_group_member(gid)
  order by c.starts_at desc
  limit 1;
$$;

-- Placar do desafio. score: 'menos' = registros no período; 'pausa' = horas sem registrar desde o início.
create or replace function public.challenge_board(cid uuid)
returns table (pos bigint, nickname text, score numeric, clean boolean)
language sql stable security definer set search_path = public as $$
  with c as (
    select ch.*, least(now(), ch.ends_at) as until from public.challenges ch
    where ch.id = cid and public.is_group_member(ch.group_id)
  ),
  s as (
    select p.nickname,
      count(e.id) as n,
      min(e.created_at) as first_at,
      c.kind, c.starts_at, c.until
    from c
    join public.group_members m on m.group_id = c.group_id
    join public.profiles p on p.id = m.user_id
    left join public.entries e on e.user_id = p.id and e.created_at >= c.starts_at and e.created_at < c.until
    group by p.id, p.nickname, c.kind, c.starts_at, c.until
  ),
  sc as (
    select nickname,
      case when kind = 'menos' then n::numeric
           else round(extract(epoch from (coalesce(first_at, until) - starts_at)) / 3600.0, 1) end as score,
      n = 0 as clean, kind
    from s
  )
  select case when kind = 'menos' then rank() over (order by score asc) else rank() over (order by score desc) end,
         nickname, score, clean
  from sc
  order by 1, nickname;
$$;

-- Cancelar (só quem criou, e só enquanto está rolando)
create or replace function public.cancel_challenge(cid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.challenges where id = cid and created_by = auth.uid() and ends_at > now();
  if not found then raise exception 'Só quem criou pode cancelar um desafio que está rolando' using errcode = 'P0001'; end if;
end $$;

revoke execute on function public.is_group_member(uuid)               from public, anon;
revoke execute on function public.create_challenge(uuid, text, int)   from public, anon;
revoke execute on function public.group_challenge(uuid)               from public, anon;
revoke execute on function public.challenge_board(uuid)               from public, anon;
revoke execute on function public.cancel_challenge(uuid)              from public, anon;
grant execute on function public.is_group_member(uuid)               to authenticated;
grant execute on function public.create_challenge(uuid, text, int)   to authenticated;
grant execute on function public.group_challenge(uuid)               to authenticated;
grant execute on function public.challenge_board(uuid)               to authenticated;
grant execute on function public.cancel_challenge(uuid)              to authenticated;
