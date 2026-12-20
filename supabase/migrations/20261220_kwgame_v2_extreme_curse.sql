-- Preserve 1–4 historical counters, unknown difficulties and receipt identity.
begin;
alter table public.phd_simulator_v2_activity_runs
  drop constraint phd_simulator_v2_curse_difficulty,
  add constraint phd_simulator_v2_curse_difficulty check (
    curse_difficulty is null or (curse_difficulty between 1 and 5 and role_id in
      ('cursed-frail','cursed-debt','special-finite-life','special-fading-genius')));
comment on column public.phd_simulator_v2_activity_runs.curse_difficulty is
  'Actual run difficulty, 1-5. NULL means unknown; never inferred from role or current lobby choice.';

insert into public.phd_simulator_v2_achievement_catalog (id, eligible_role_ids, active) values
  ('cursed-frail:curse-extreme-phd', array['cursed-frail'], true),
  ('special-fading-genius:curse-extreme-phd', array['special-fading-genius'], true),
  ('special-finite-life:curse-extreme-phd', array['special-finite-life'], true),
  ('cursed-debt:curse-extreme-phd', array['cursed-debt'], true)
on conflict (id) do update set eligible_role_ids = excluded.eligible_role_ids, active = true;

-- Keep the existing role checks, grants, deduplication and four-metric counter loop.
-- Abort if the RPCs differ from the expected 20261211 definitions.
do $migration$
declare
  definition text;
begin
  definition := pg_get_functiondef('public.record_phd_simulator_v2_stats_batch(jsonb,text)'::regprocedure);
  if position($old$payload ->> 'p_curse_difficulty' !~ '^[1-4]$'$old$ in definition) > 0 then
    execute replace(definition, $old$payload ->> 'p_curse_difficulty' !~ '^[1-4]$'$old$,
      $new$payload ->> 'p_curse_difficulty' !~ '^[1-5]$'$new$);
  elsif position($new$payload ->> 'p_curse_difficulty' !~ '^[1-5]$'$new$ in definition) = 0 then
    raise exception 'Unrecognized curse difficulty validator';
  end if;

  definition := pg_get_functiondef('public.get_phd_simulator_v2_activity_stats(date)'::regprocedure);
  if position('generate_series(1,4) d(difficulty)' in definition) > 0 then
    execute replace(definition, 'generate_series(1,4) d(difficulty)', 'generate_series(1,5) d(difficulty)');
  elsif position('generate_series(1,5) d(difficulty)' in definition) = 0 then
    raise exception 'Unrecognized curse difficulty aggregate';
  end if;

  definition := pg_get_functiondef('public.get_phd_simulator_v2_activity_stats_before_curse(date)'::regprocedure);
  if position(':curse-extreme-phd' in definition) = 0 then
    if position('role_id || '':curse-hell-phd''' in definition) = 0 then
      raise exception 'Unrecognized curse graduation evidence';
    end if;
    execute replace(definition, 'role_id || '':curse-hell-phd''',
      'role_id || '':curse-hell-phd'', role_id || '':curse-extreme-phd''');
  end if;
end;
$migration$;
notify pgrst,'reload schema';
commit;
