-- 0142: season recap videos (D1039). One personal video per participant, rendered on the team's
-- PC after entries close (sibling folder ecopia-wellness-recap) and uploaded to a private bucket.
-- A row here is what makes the portal show "Your recap"; `published` lets the team upload
-- everything first and switch it on in one go. Read and written only by the server.

create table public.recap_videos (
  attendee_id uuid primary key references public.attendees(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  path text not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index recap_videos_event_idx on public.recap_videos (event_id);

alter table public.recap_videos enable row level security;

-- Private, like form uploads: the portal hands each attendee a short-lived signed link to their own.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recaps', 'recaps', false, 52428800, array['video/mp4'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
