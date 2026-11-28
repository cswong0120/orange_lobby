-- 0141: InBody weigh-out (D1030). A body-composition challenge's Week 1 InBody numbers, one row
-- per challenger, kept against the submission activity that takes their weigh-out. `level` is the
-- category they entered (1 weight loss … 6 overall InBody score); the weigh-out answers are an
-- ordinary activity submission, scored against this row by src/features/inbody/levels.ts.
-- Loaded by the team from the scan sheet; read and written only by the server.

create table public.inbody_baselines (
  activity_id uuid not null references public.activities(id) on delete cascade,
  attendee_id uuid not null references public.attendees(id) on delete cascade,
  level smallint not null check (level between 1 and 6),
  weight numeric,
  smm numeric,
  bfm numeric,
  bmi numeric,
  pbf numeric,
  visceral numeric,
  score numeric,
  created_at timestamptz not null default now(),
  primary key (activity_id, attendee_id)
);

alter table public.inbody_baselines enable row level security;
