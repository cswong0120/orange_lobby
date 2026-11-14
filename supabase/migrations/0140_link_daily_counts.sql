-- 0140: tracked links by day (D920). The Tracked links card shows each tag's days under its total;
-- a day is a Malaysian calendar day. Days with nothing are not returned. link_source_counts (0137)
-- still gives the totals.

create function link_daily_counts(p_event_id uuid)
returns table (source text, day date, visits bigint, registrations bigint)
language sql
stable
as $$
  select v.source,
         (v.created_at at time zone 'Asia/Kuala_Lumpur')::date as day,
         count(*) filter (where v.kind = 'visit'),
         count(*) filter (where v.kind = 'registration')
  from link_visits v
  where v.event_id = p_event_id
  group by 1, 2
  order by 1, 2 desc;
$$;

revoke execute on function link_daily_counts(uuid) from public, anon, authenticated;
