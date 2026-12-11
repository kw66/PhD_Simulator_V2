-- Difficulty is optional telemetry: unknown historical runs stay unassigned.
begin;
alter table public.phd_simulator_v2_activity_runs add column if not exists curse_difficulty smallint;
do $constraint$
begin
  if not exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.phd_simulator_v2_activity_runs'::regclass and conname = 'phd_simulator_v2_curse_difficulty') then
    alter table public.phd_simulator_v2_activity_runs add constraint phd_simulator_v2_curse_difficulty check (
      curse_difficulty is null or (curse_difficulty between 1 and 4 and role_id in ('cursed-frail','cursed-debt','special-finite-life','special-fading-genius')));
  end if;
end;
$constraint$;
comment on column public.phd_simulator_v2_activity_runs.curse_difficulty is 'Actual run difficulty, 1-4. NULL means unknown; never inferred from role or current lobby choice.';

do $rename$
begin
  if pg_catalog.to_regprocedure('public.record_phd_simulator_v2_stats_batch_before_curse(jsonb,text)') is null then
    alter function public.record_phd_simulator_v2_stats_batch(jsonb,text) rename to record_phd_simulator_v2_stats_batch_before_curse;
  end if;
  if pg_catalog.to_regprocedure('public.get_phd_simulator_v2_activity_stats_before_curse(date)') is null then
    alter function public.get_phd_simulator_v2_activity_stats(date) rename to get_phd_simulator_v2_activity_stats_before_curse;
  end if;
end;
$rename$;
revoke all on function public.record_phd_simulator_v2_stats_batch_before_curse(jsonb,text) from public,anon,authenticated;
revoke all on function public.get_phd_simulator_v2_activity_stats_before_curse(date) from public,anon,authenticated;

create or replace function public.record_phd_simulator_v2_stats_batch(p_records jsonb,p_epoch text default null)
returns jsonb language plpgsql security definer set search_path = '' as $batch$
declare
  item jsonb;
  payload jsonb;
  cleaned jsonb := '[]'::jsonb;
  accepted jsonb;
  canonical_run text;
  run_row public.phd_simulator_v2_activity_runs%rowtype;
  previous_rows jsonb := '{}'::jsonb;
  previous_row jsonb;
  metrics text[] := array['games','finished','clears','phd'];
  previous_counts integer[];
  next_counts integer[];
  delta integer;
  i integer;
begin
  if pg_catalog.jsonb_typeof(p_records) is distinct from 'array' or pg_catalog.jsonb_array_length(p_records) not between 1 and 50 then
    raise exception 'Statistics batch must contain 1 to 50 records' using errcode = '22023';
  end if;
  for item in select value from pg_catalog.jsonb_array_elements(p_records) loop
    payload := item -> 'payload';
    if payload ? 'p_curse_difficulty' then
      if item ->> 'kind' is distinct from 'activity' or payload ->> 'p_event' is null or payload ->> 'p_event' not in ('start','finish')
        or payload ->> 'p_role_id' is null or payload ->> 'p_role_id' not in ('cursed-frail','cursed-debt','special-finite-life','special-fading-genius')
        or pg_catalog.jsonb_typeof(payload -> 'p_curse_difficulty') is distinct from 'number'
        or payload ->> 'p_curse_difficulty' !~ '^[1-4]$' then
        raise exception 'Invalid curse difficulty' using errcode = '22023';
      end if;
      item := pg_catalog.jsonb_set(item,'{payload}',payload - 'p_curse_difficulty');
    end if;
    cleaned := cleaned || pg_catalog.jsonb_build_array(item);
  end loop;
  -- Serialize each run before taking a snapshot, including first insertion.
  -- All callers acquire these locks in the same order. The original RPC locks
  -- its role counters first; difficulty counters are updated only afterwards.
  for canonical_run in
    select distinct ((value -> 'payload' ->> 'p_run_key')::jsonb)::text
    from pg_catalog.jsonb_array_elements(p_records)
    where value ->> 'kind' = 'activity' and value -> 'payload' ->> 'p_event' in ('start','finish')
    order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('phd-v2-curse:' || canonical_run,0));
    select * into run_row from public.phd_simulator_v2_activity_runs where run_key=canonical_run and data_epoch=p_epoch;
    previous_rows := previous_rows || pg_catalog.jsonb_build_object(canonical_run,case when found then pg_catalog.to_jsonb(run_row) else 'null'::jsonb end);
  end loop;
  -- Exclude the new optional field from historical receipt hashes. Metadata is
  -- independently immutable below, so old clients and retries remain compatible.
  accepted := public.record_phd_simulator_v2_stats_batch_before_curse(cleaned,p_epoch);
  for item in select value from pg_catalog.jsonb_array_elements(p_records) loop
    payload := item -> 'payload';
    if not (payload ? 'p_curse_difficulty') then continue; end if;
    canonical_run := ((payload ->> 'p_run_key')::jsonb)::text;
    select * into run_row from public.phd_simulator_v2_activity_runs where run_key=canonical_run and data_epoch=p_epoch for update;
    -- Expired activity is intentionally acknowledged without creating a run.
    if not found then continue; end if;
    if run_row.role_id is distinct from payload ->> 'p_role_id'
      or (payload ->> 'p_event' = 'finish' and run_row.ending is distinct from payload ->> 'p_ending')
      or (run_row.curse_difficulty is not null and run_row.curse_difficulty <> (payload ->> 'p_curse_difficulty')::integer) then
      raise exception 'Run curse difficulty or outcome mismatch' using errcode = '22023';
    end if;
    if run_row.curse_difficulty is null then
      update public.phd_simulator_v2_activity_runs set curse_difficulty=(payload ->> 'p_curse_difficulty')::smallint
        where run_key=canonical_run and data_epoch=p_epoch;
    end if;
  end loop;
  for canonical_run in select key from pg_catalog.jsonb_each(previous_rows) order by key loop
    select * into run_row from public.phd_simulator_v2_activity_runs where run_key=canonical_run and data_epoch=p_epoch;
    if not found or run_row.curse_difficulty is null then continue; end if;
    previous_row := previous_rows -> canonical_run;
    previous_counts := array[0,0,0,0];
    if previous_row ->> 'curse_difficulty' is not null then
      previous_counts := array[(previous_row ->> 'started_day' is not null or previous_row ->> 'finished_day' is not null)::integer,
        (previous_row ->> 'finished_day' is not null)::integer,coalesce((previous_row ->> 'ending' in ('master','phd'))::integer,0),
        coalesce((previous_row ->> 'ending' = 'phd')::integer,0)];
    end if;
    next_counts := array[(run_row.started_day is not null or run_row.finished_day is not null)::integer,
      (run_row.finished_day is not null)::integer,coalesce((run_row.ending in ('master','phd'))::integer,0),coalesce((run_row.ending = 'phd')::integer,0)];
    for i in 1..4 loop
      delta := next_counts[i] - previous_counts[i];
      if delta <> 0 then
        insert into public.phd_simulator_v2_activity_counters as counters(counter_id,count)
          values ('phd_simulator_v2_epoch20261016_curse_' || run_row.role_id || '_' || run_row.curse_difficulty || '_' || metrics[i],delta)
          on conflict(counter_id) do update set count = counters.count + excluded.count;
      end if;
    end loop;
  end loop;
  return accepted;
end;
$batch$;

create or replace function public.get_phd_simulator_v2_activity_stats(p_day date)
returns jsonb language plpgsql stable security definer set search_path = '' as $stats$
declare
  base jsonb := public.get_phd_simulator_v2_activity_stats_before_curse(p_day);
  result jsonb;
begin
  with values_by_difficulty as (
    select role_id,difficulty,pg_catalog.jsonb_object_agg(metric,coalesce(c.count,0)) as counters
    from pg_catalog.unnest(array['cursed-frail','cursed-debt','special-finite-life','special-fading-genius']) r(role_id)
    cross join pg_catalog.generate_series(1,4) d(difficulty)
    cross join pg_catalog.unnest(array['games','finished','clears','phd']) m(metric)
    left join public.phd_simulator_v2_activity_counters c on c.counter_id =
      'phd_simulator_v2_epoch20261016_curse_' || role_id || '_' || difficulty || '_' || metric
    group by role_id,difficulty
  ), values_by_role as (
    select role_id,pg_catalog.jsonb_object_agg(difficulty::text,counters) as difficulties from values_by_difficulty group by role_id
  ) select pg_catalog.jsonb_object_agg(role_id,difficulties) into result from values_by_role;
  return base || pg_catalog.jsonb_build_object('curseRoles',result);
end;
$stats$;
revoke all on function public.record_phd_simulator_v2_stats_batch(jsonb,text) from public,anon,authenticated;
revoke all on function public.get_phd_simulator_v2_activity_stats(date) from public,anon,authenticated;
grant execute on function public.record_phd_simulator_v2_stats_batch(jsonb,text) to anon,authenticated;
grant execute on function public.get_phd_simulator_v2_activity_stats(date) to anon,authenticated;
notify pgrst,'reload schema';
commit;
