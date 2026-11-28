-- 0143: the season recap switch (D1040). The organiser turns recap videos on and off for the whole
-- event in Settings → Event; it replaces 0142's per-video `published` flag (dropped in 0144, once
-- the code that read it is gone).

alter table public.events add column recap_on boolean not null default false;
