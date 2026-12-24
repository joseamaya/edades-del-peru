-- Anonymous play statistics. Paste the whole file into the Supabase SQL editor and run it; it is safe to re-run.
--
-- The game holds only the public (publishable) key, so everything reachable with it is `record_play`: the table
-- and the reports live in a schema the API does not expose and can be read only from the Supabase dashboard.

create schema if not exists stats;
revoke all on schema stats from public;

create table if not exists stats.plays (
  id uuid primary key,
  player uuid not null,
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  mission text not null,
  continued boolean not null default false,
  status text not null default 'playing' check (status in ('playing', 'won', 'lost')),
  seconds integer not null default 0,
  objective text,
  objectives_done integer not null default 0,
  objectives_total integer not null default 0,
  army integer not null default 0,
  workers integer not null default 0,
  buildings integer not null default 0,
  kills integer not null default 0,
  lost integer not null default 0,
  food integer not null default 0,
  wood integer not null default 0,
  silver integer not null default 0,
  stone integer not null default 0,
  version text not null default '',
  device text not null default 'desktop' check (device in ('desktop', 'mobile')),
  source text
);
create index if not exists plays_started_at on stats.plays (started_at);
create index if not exists plays_mission on stats.plays (mission);
alter table stats.plays enable row level security;

create or replace function stats.count_of(p jsonb, key text, top integer) returns integer
language sql immutable set search_path = '' as $$
  select greatest(0, least(top, coalesce(round((p ->> key)::numeric), 0)))::integer
$$;

-- Creates the play on its first report and refreshes it afterwards. A finished play is never rewritten.
create or replace function public.record_play(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  play uuid := (p ->> 'id')::uuid;
begin
  if play is null or p ->> 'player' is null or length(p::text) > 2000 then
    raise exception 'invalid play';
  end if;
  if coalesce(p ->> 'mission', '') !~ '^[a-z0-9_]{1,40}$' then
    raise exception 'invalid mission';
  end if;
  -- The endpoint is public: cap what a script can insert in an hour.
  if not exists (select 1 from stats.plays where id = play)
    and (select count(*) from stats.plays where started_at > now() - interval '1 hour') >= 3000 then
    raise exception 'too many plays';
  end if;

  insert into stats.plays as old (
    id, player, mission, continued, status, seconds, objective, objectives_done, objectives_total,
    army, workers, buildings, kills, lost, food, wood, silver, stone, version, device, source
  ) values (
    play,
    (p ->> 'player')::uuid,
    p ->> 'mission',
    coalesce((p ->> 'continued')::boolean, false),
    coalesce(p ->> 'status', 'playing'),
    stats.count_of(p, 'seconds', 86400),
    left(p ->> 'objective', 60),
    stats.count_of(p, 'objectives_done', 100),
    stats.count_of(p, 'objectives_total', 100),
    stats.count_of(p, 'army', 10000),
    stats.count_of(p, 'workers', 10000),
    stats.count_of(p, 'buildings', 10000),
    stats.count_of(p, 'kills', 100000),
    stats.count_of(p, 'lost', 100000),
    stats.count_of(p, 'food', 10000000),
    stats.count_of(p, 'wood', 10000000),
    stats.count_of(p, 'silver', 10000000),
    stats.count_of(p, 'stone', 10000000),
    left(coalesce(p ->> 'version', ''), 20),
    coalesce(p ->> 'device', 'desktop'),
    left(p ->> 'source', 60)
  )
  on conflict (id) do update set
    last_seen = now(),
    status = excluded.status,
    seconds = excluded.seconds,
    objective = excluded.objective,
    objectives_done = excluded.objectives_done,
    objectives_total = excluded.objectives_total,
    army = excluded.army,
    workers = excluded.workers,
    buildings = excluded.buildings,
    kills = excluded.kills,
    lost = excluded.lost,
    food = excluded.food,
    wood = excluded.wood,
    silver = excluded.silver,
    stone = excluded.stone
  where old.player = excluded.player
    and old.status = 'playing'
    and old.seconds <= excluded.seconds
    and old.started_at > now() - interval '24 hours';
end
$$;
revoke all on function public.record_play(jsonb) from public;
grant execute on function public.record_play(jsonb) to anon;

-- Reports. A play that stopped reporting ten minutes ago without an ending counts as abandoned.
create or replace view stats.results as
  select *,
    case when status = 'playing' and last_seen < now() - interval '10 minutes' then 'abandoned' else status end as result
  from stats.plays;

create or replace view stats.by_mission as
  select mission,
    count(*) as plays,
    count(distinct player) as players,
    count(*) filter (where result = 'won') as won,
    count(*) filter (where result = 'lost') as lost,
    count(*) filter (where result = 'abandoned') as abandoned,
    count(*) filter (where result = 'playing') as playing_now,
    round((percentile_cont(0.5) within group (order by seconds) / 60)::numeric, 1) as median_minutes
  from stats.results
  group by mission
  order by plays desc;

-- Where people give up: the goal that was open when a play was lost or abandoned.
create or replace view stats.stuck_at as
  select mission, objective, result, count(*) as plays,
    round((avg(seconds) / 60)::numeric, 1) as average_minutes
  from stats.results
  where result in ('lost', 'abandoned')
  group by mission, objective, result
  order by plays desc;

create or replace view stats.by_day as
  select (started_at at time zone 'America/Lima')::date as day,
    count(*) as plays,
    count(distinct player) as players,
    count(distinct player) filter (where first_play = started_at) as new_players,
    round((sum(seconds) / 3600.0)::numeric, 1) as hours_played
  from (select *, min(started_at) over (partition by player) as first_play from stats.plays) p
  group by day
  order by day desc;

create or replace view stats.by_source as
  select coalesce(source, 'direct') as source, count(distinct player) as players, count(*) as plays,
    count(*) filter (where status = 'won') as won
  from stats.plays
  group by 1
  order by players desc;
