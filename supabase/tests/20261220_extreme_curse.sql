-- Run after the fifth difficulty migration. All writes are rolled back.
begin;
do $test$
declare
  epoch text := '20261016-monthly-replay-v1';
  today date := (now() at time zone 'Asia/Shanghai')::date;
  run_key text := jsonb_build_array(-floor(random()*9000000000000000),'cursed-debt')::text;
  payload jsonb := jsonb_build_object('p_id',gen_random_uuid(),'p_event','start','p_day',today,
    'p_run_key',run_key,'p_role_id','cursed-debt','p_curse_difficulty',5);
  baseline jsonb := public.get_phd_simulator_v2_activity_stats(today)->'curseRoles';
  final_stats jsonb;
  metric text;
begin
  if (select count(*) from public.phd_simulator_v2_achievement_catalog
      where active and id in ('cursed-frail:curse-extreme-phd','special-fading-genius:curse-extreme-phd',
        'special-finite-life:curse-extreme-phd','cursed-debt:curse-extreme-phd')) <> 4 then
    raise exception 'Missing extreme achievements';
  end if;
  if exists (select 1 from jsonb_each(baseline) where not (value ? '5')) then
    raise exception 'Incomplete extreme difficulty stats';
  end if;
  begin
    perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity',
      'payload',payload || jsonb_build_object('p_curse_difficulty',6))),epoch);
    raise exception 'Accepted difficulty 6';
  exception when sqlstate '22023' then null;
  end;
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(
    jsonb_build_object('kind','activity','payload',payload),
    jsonb_build_object('kind','activity','payload',payload || jsonb_build_object('p_id',gen_random_uuid(),
      'p_event','finish','p_ending','phd','p_total_months',70,'p_degree','phd',
      'p_finalized_run_id',gen_random_uuid(),'p_fingerprint','finish'))),epoch);
  final_stats := public.get_phd_simulator_v2_activity_stats(today)->'curseRoles';
  foreach metric in array array['games','finished','clears','phd'] loop
    if (final_stats#>>array['cursed-debt','5',metric])::bigint is distinct from
      (baseline#>>array['cursed-debt','5',metric])::bigint+1 then raise exception 'Extreme % incorrect',metric; end if;
  end loop;
  if (final_stats #- '{cursed-debt,5}') is distinct from (baseline #- '{cursed-debt,5}') then
    raise exception 'Extreme run affected another role or difficulty';
  end if;
end;
$test$;
rollback;
