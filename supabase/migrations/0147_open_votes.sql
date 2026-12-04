-- D1059: an open vote link on a submission activity. One public link (activities.public_token,
-- the column the polaroid walk-in link already uses) that anyone can vote through without their
-- own page. The votes are anonymous and kept apart from activity_submissions, whose rows always
-- belong to an attendee. Adds one table; no existing row changes.

create table if not exists public.open_votes (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  activity_id uuid not null references public.activities (id) on delete cascade,
  -- sha-256 of a random id this device keeps in a cookie. Identifies a phone, not a person.
  voter_key   text not null,
  answers     jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  created_at  timestamptz not null default now(),
  -- One vote per phone per activity: a second insert from the same cookie is refused here.
  unique (activity_id, voter_key)
);

create index if not exists open_votes_activity on public.open_votes (activity_id, created_at);

-- Server only, through the service role: no policies, so no browser key reads or writes it.
alter table public.open_votes enable row level security;
