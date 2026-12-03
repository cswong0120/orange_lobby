-- 0146: LED background presets (D1052). An event's own set of background pictures, uploaded once on
-- the admin Games page, in the order they show on the host console, where the host taps one to put it
-- behind the game on stage (that choice is the game config's `led_background` key, no column).
-- Additive: an event without presets has an empty list.

alter table public.events
  add column led_backgrounds text[] not null default '{}';
