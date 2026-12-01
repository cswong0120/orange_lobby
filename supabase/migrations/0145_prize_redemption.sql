-- 0145: prize redemption (D1042-D1050). A lucky-draw winner collects their prize at the counter:
-- staff scan the badge (scanned_at/by), the winner signs on their phone or the staff phone, and
-- the row records the handover as the client's proof. "Waiting to sign" = scanned in the last
-- 10 minutes and not yet collected (src/features/redemption/status.ts). Server-only, like the
-- rest of draw_winners.

alter table public.draw_winners
  add column scanned_at timestamptz,
  add column scanned_by text,
  add column collected_at timestamptz,
  add column collected_by text,
  add column signed_on text check (signed_on in ('phone', 'counter')),
  add column signature_path text;

-- The portal looks a winner up by attendee on every personal page.
create index draw_winners_attendee_idx on public.draw_winners (attendee_id);

-- Signatures are personal data: private, read server-side only (the winners export embeds them).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('signatures', 'signatures', false, 204800, array['image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
