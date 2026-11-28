-- 0144: recap_videos.published is replaced by events.recap_on (0143, D1040). Applied after the code
-- that filtered on it was deployed; the table held no rows.

alter table public.recap_videos drop column published;
