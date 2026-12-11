-- Run after the migration; all fixtures and counter changes are rolled back.
begin;
do $test$
declare
  epoch text := '20261016-monthly-replay-v1';
  today date := (now() at time zone 'Asia/Shanghai')::date;
  run_key text := jsonb_build_array(-floor(random()*9000000000000000),'cursed-debt')::text;
  second_key text := jsonb_build_array(-floor(random()*9000000000000000),'cursed-debt')::text;
  payload jsonb;
  finish_payload jsonb;
  variant jsonb;
  baseline jsonb;
  after_start jsonb;
  after_finish jsonb;
  current_stats jsonb;
  invalid jsonb;
  rejected boolean;
  original_role text := current_user;
begin
  if has_function_privilege('anon','public.record_phd_simulator_v2_stats_batch_before_curse(jsonb,text)','EXECUTE')
    or has_function_privilege('anon','public.get_phd_simulator_v2_activity_stats_before_curse(date)','EXECUTE')
    or has_table_privilege('anon','public.phd_simulator_v2_activity_runs','SELECT') then
    raise exception 'Private difficulty data or helper exposed';
  end if;
  baseline := public.get_phd_simulator_v2_activity_stats(today)->'curseRoles';
  if (select count(*) from jsonb_object_keys(baseline)) <> 4 then raise exception 'Missing curse roles'; end if;
  payload := jsonb_build_object('p_id',gen_random_uuid(),'p_event','start','p_day',today,
    'p_run_key',run_key,'p_role_id','cursed-debt','p_curse_difficulty',3);
  perform set_config('role','anon',true);
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',payload)),epoch);
  after_start := public.get_phd_simulator_v2_activity_stats(today)->'curseRoles';
  perform set_config('role',original_role,true);
  if (after_start#>>'{cursed-debt,3,games}')::bigint <> (baseline#>>'{cursed-debt,3,games}')::bigint+1
    or after_start#>'{cursed-debt,1}' <> baseline#>'{cursed-debt,1}'
    or after_start#>'{cursed-frail}' <> baseline#>'{cursed-frail}' then
    raise exception 'Start not isolated by role and difficulty';
  end if;
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',payload)),epoch);
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',payload-'p_curse_difficulty')),epoch);
  if public.get_phd_simulator_v2_activity_stats(today)->'curseRoles' <> after_start then raise exception 'Start retry counted twice'; end if;

  finish_payload := payload || jsonb_build_object('p_id',gen_random_uuid(),'p_event','finish','p_ending','phd',
    'p_total_months',70,'p_degree','phd','p_finalized_run_id',gen_random_uuid(),'p_fingerprint','finish');
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',finish_payload)),epoch);
  after_finish := public.get_phd_simulator_v2_activity_stats(today)->'curseRoles';
  if (after_finish#>>'{cursed-debt,3,games}')::bigint <> (baseline#>>'{cursed-debt,3,games}')::bigint+1
    or (after_finish#>>'{cursed-debt,3,finished}')::bigint <> (baseline#>>'{cursed-debt,3,finished}')::bigint+1
    or (after_finish#>>'{cursed-debt,3,clears}')::bigint <> (baseline#>>'{cursed-debt,3,clears}')::bigint+1
    or (after_finish#>>'{cursed-debt,3,phd}')::bigint <> (baseline#>>'{cursed-debt,3,phd}')::bigint+1 then
    raise exception 'Finish counters incorrect';
  end if;
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',finish_payload)),epoch);
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',finish_payload-'p_curse_difficulty')),epoch);
  if public.get_phd_simulator_v2_activity_stats(today)->'curseRoles' <> after_finish then raise exception 'Finish retry counted twice'; end if;

  -- A finish without a known difficulty remains unassigned. A later trustworthy
  -- retry can enrich it and prove exactly one start without changing old hashes.
  variant := finish_payload-'p_curse_difficulty' || jsonb_build_object('p_id',gen_random_uuid(),'p_run_key',second_key,
    'p_finalized_run_id',gen_random_uuid(),'p_ending','quit','p_total_months',7,'p_degree','master');
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',variant)),epoch);
  if public.get_phd_simulator_v2_activity_stats(today)->'curseRoles' <> after_finish then raise exception 'Unknown difficulty incorrectly attributed'; end if;
  variant := variant || jsonb_build_object('p_curse_difficulty',2);
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',variant)),epoch);
  current_stats := public.get_phd_simulator_v2_activity_stats(today)->'curseRoles';
  if (current_stats#>>'{cursed-debt,2,games}')::bigint <> (baseline#>>'{cursed-debt,2,games}')::bigint+1
    or (current_stats#>>'{cursed-debt,2,finished}')::bigint <> (baseline#>>'{cursed-debt,2,finished}')::bigint+1
    or current_stats#>'{cursed-debt,2,clears}' <> baseline#>'{cursed-debt,2,clears}' then raise exception 'Historical enrichment incorrect'; end if;
  perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',
    jsonb_build_object('p_id',gen_random_uuid(),'p_event','start','p_day',today,'p_run_key',second_key,'p_role_id','cursed-debt'))),epoch);
  if public.get_phd_simulator_v2_activity_stats(today)->'curseRoles' <> current_stats then raise exception 'Late legacy start counted twice'; end if;

  foreach invalid in array array['0'::jsonb,'5'::jsonb,'1.5'::jsonb,'"2"'::jsonb,'null'::jsonb,'true'::jsonb,'4'::jsonb] loop
    rejected := false;
    begin
      perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',
        finish_payload || jsonb_build_object('p_curse_difficulty',invalid))),epoch);
    exception when sqlstate '22023' then rejected := true;
    end;
    if not rejected then raise exception 'Accepted invalid or conflicting difficulty %',invalid; end if;
  end loop;
  rejected := false;
  begin
    perform public.record_phd_simulator_v2_stats_batch(jsonb_build_array(jsonb_build_object('kind','activity','payload',
      payload || jsonb_build_object('p_role_id','normal'))),epoch);
  exception when sqlstate '22023' then rejected := true;
  end;
  if not rejected then raise exception 'Accepted difficulty on non-curse role'; end if;
  if public.get_phd_simulator_v2_activity_stats(today)->'curseRoles' <> current_stats then raise exception 'Rejected batch changed counters'; end if;
end;
$test$;
rollback;

