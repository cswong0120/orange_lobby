-- D1068: one event-level vote link that shows whichever vote activity the host put live, like
-- Slido. One column, so one category is live at a time; null means no vote is live. Deleting
-- the live activity clears it. Adds one nullable column; no existing row changes.

alter table public.events
  add column if not exists live_vote_activity_id uuid references public.activities (id) on delete set null;
