-- D1061: awards given at the prize counter (Best Dressed). An award list is a draw whose config has
-- award = true; it never goes on stage. An award is not a win: draw_spin's one-standing-win-per-person
-- rule now ignores award rows, so award winners stay in the lucky draws and the other way round.

create or replace function public.draw_spin(p_event_id uuid, p_expected integer, p_run_id uuid, p_game_id uuid, p_prize_no integer, p_count integer, p_checkpoint_id uuid, p_exclude text[], p_spin_ends_at timestamp with time zone, p_keep uuid[] DEFAULT '{}'::uuid[], p_phase text DEFAULT 'draw_spinning'::text, p_extra jsonb DEFAULT '{}'::jsonb)
 returns uuid[]
 language plpgsql
as $function$
declare
  v int;
  picked uuid[];
  kept uuid[];
begin
  if p_phase is null or p_phase not in ('draw_spinning', 'draw_rounds') then
    return null;
  end if;
  if not exists (
    select 1 from game_runs r join games g on g.id = r.game_id
     where r.id = p_run_id and r.event_id = p_event_id
       and g.id = p_game_id and g.event_id = p_event_id and g.kind = 'draw'
       and (p_prize_no is not null or g.config->>'format' = 'cards')) then
    return null;
  end if;
  update game_stage set version = version + 1, updated_at = now()
   where event_id = p_event_id and version = p_expected
  returning version into v;
  if v is null then return null; end if;

  select coalesce(array_agg(s.id), '{}'::uuid[]) into picked from (
    select a.id from attendees a
     where a.event_id = p_event_id
       and exists (select 1 from checkins c where c.attendee_id = a.id and c.checkpoint_id = p_checkpoint_id)
       -- category_matches treats an empty list as "everyone", so an empty exclude list is guarded.
       and not (coalesce(array_length(p_exclude, 1), 0) > 0 and category_matches(p_exclude, a.category))
       and not exists (
         select 1 from draw_winners w join games wg on wg.id = w.game_id
          where w.event_id = p_event_id and w.attendee_id = a.id and not w.void
            and coalesce(wg.config->>'award', 'false') <> 'true')
       and not exists (
         select 1 from draw_winners w
          where w.game_id = p_game_id and w.prize_no is not distinct from p_prize_no
            and (p_prize_no is not null or w.run_id = p_run_id)
            and w.attendee_id = a.id and w.void)
     order by gen_random_uuid()
     limit greatest(p_count, 0)
  ) s;

  insert into draw_winners (event_id, game_id, run_id, prize_no, attendee_id)
  select p_event_id, p_game_id, p_run_id, p_prize_no, unnest(picked);

  select coalesce(array_agg(k.id order by k.n), '{}'::uuid[]) into kept
    from unnest(coalesce(p_keep, '{}'::uuid[])) with ordinality k(id, n)
   where exists (
     select 1 from draw_winners w
      where w.game_id = p_game_id and w.prize_no is not distinct from p_prize_no
        and (p_prize_no is not null or w.run_id = p_run_id)
        and w.attendee_id = k.id and not w.void)
     and not k.id = any(picked);

  update game_stage
     set run_id = p_run_id, game_id = p_game_id, phase = p_phase,
         phase_ends_at = case when p_phase = 'draw_spinning' then p_spin_ends_at end,
         phase_data = coalesce(p_extra, '{}'::jsonb)
                      || jsonb_build_object('prize_no', p_prize_no, 'winner_ids', to_jsonb(kept || picked),
                                            'new_ids', to_jsonb(picked), 'pool_at', now())
   where event_id = p_event_id;
  return picked;
end;
$function$;

-- Gives one unit of an award prize to an attendee: null when it is not an award list of this event,
-- the prize is unknown, the attendee is not an active attendee of this event, or every unit of the
-- prize is already given. Locks the award list, so two counters cannot give the same last unit.
create or replace function public.award_prize(p_event_id uuid, p_game_id uuid, p_prize_no integer, p_attendee_id uuid)
 returns uuid
 language plpgsql
as $function$
declare
  cfg jsonb;
  qty int;
  new_id uuid;
begin
  select g.config into cfg from games g
   where g.id = p_game_id and g.event_id = p_event_id and g.kind = 'draw'
     and coalesce(g.config->>'award', 'false') = 'true'
   for update;
  if cfg is null or p_prize_no is null or p_prize_no < 0 then return null; end if;
  qty := (cfg->'prizes'->p_prize_no->>'quantity')::int;
  if qty is null then return null; end if;
  if not exists (select 1 from attendees where id = p_attendee_id and event_id = p_event_id and cancelled_at is null) then
    return null;
  end if;
  if (select count(*) from draw_winners where game_id = p_game_id and prize_no = p_prize_no and not void) >= qty then
    return null;
  end if;
  insert into draw_winners (event_id, game_id, prize_no, attendee_id)
  values (p_event_id, p_game_id, p_prize_no, p_attendee_id)
  returning draw_winners.id into new_id;
  return new_id;
end;
$function$;

revoke execute on function award_prize(uuid, uuid, int, uuid) from public, anon, authenticated;
grant execute on function award_prize(uuid, uuid, int, uuid) to service_role;
