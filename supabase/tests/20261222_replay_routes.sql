begin;
set local role anon;
do $$
declare
  snapshot jsonb := public.get_phd_simulator_v2_replay_plays();
  replay_id text;
  count_after bigint;
begin
  if (select count(*) from jsonb_object_keys(snapshot)) <> 65 then raise exception 'Unexpected route count'; end if;
  foreach replay_id in array array[
    'official-normal-astra-phd-60',
    'official-fading-genius-extreme-phd-43',
    'official-frail-extreme-phd-7',
    'official-finite-life-extreme-phd-10',
    'official-debt-extreme-phd-7'
  ] loop
    if not (snapshot ? replay_id) then raise exception 'Missing replay %', replay_id; end if;
    count_after := public.record_phd_simulator_v2_replay_play(replay_id);
    if count_after <> (snapshot->>replay_id)::bigint + 1 then raise exception 'Increment failed'; end if;
    snapshot := jsonb_set(snapshot, array[replay_id], to_jsonb(count_after));
  end loop;
  if public.get_phd_simulator_v2_replay_plays() is distinct from snapshot then raise exception 'Counters crossed'; end if;
  begin
    perform public.record_phd_simulator_v2_replay_play('official-debt-extreme-phd-8');
    raise exception 'Unknown route accepted';
  exception when invalid_parameter_value then null;
  end;
end;
$$;
rollback;
