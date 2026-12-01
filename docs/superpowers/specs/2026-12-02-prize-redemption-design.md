# Prize redemption with signature — design (D1042–D1050)

2 Dec 2026. Feature folder `src/features/redemption/`, migration `0145_prize_redemption.sql`.

## Why

Lucky-draw winners collect their prize at the registration counter, and the **client wants proof
of every handover**: who got which prize, when, from whom, with the winner's signature. Today the
draw records winners (`draw_winners`) and the export lists them, but nothing records collection.

## Goals

- A winner's portal home shows a lasting banner: prize picture (if set), prize name, "Show your QR
  at the registration counter to collect it." After collection: "Collected <date, time>".
- Counter staff scan the winner's badge QR on a **Prize counter** page and see name, prize and
  picture.
- That scan opens a dialog on the winner's phone within ~3 s: "I, <name>, received <prize>." +
  date/time, a signature box, Clear and Confirm. Wording approved by the user as written.
- The counter screen moves "Waiting for signature…" → green "Signed — hand it over".
- Fallback: **"Sign on this device instead"** on the counter screen, same dialog on staff phone.
- The winners Excel export gains: Collected at, Handed over by, Signature (image in the cell).
  Uncollected winners show "Not collected".

## Non-goals

- No Supabase Realtime (Pro spend cap; same rule as live games). Polling only.
- No admin switch: the feature exists wherever a draw has winners.
- No undo of a collection in this version, no per-event acknowledgement wording, no WhatsApp.
- No change to how the draw picks, nor to the on-stage "You won X! Come to the stage." banner
  (`GameBanner`, D282) — that shows only during the reveal; ours is the lasting one under it.

## Anti-goals

- A winner must not be able to sign before staff have scanned them (proof means "at the counter").
- A prize must never be marked collected twice, nor collected for a voided ("not here") winner.
- Signatures are personal data: private bucket, never a public URL.
- Proof is never wiped by the draw tools (builder's call, from the review): the host's "Not here"
  (`voidWinner`, games `db.ts`) is refused for a collected winner, and the rehearsal reset that
  deletes a game's `draw_winners` is refused while any of its prizes is collected — both with a
  plain message in the host console ("Already collected at the counter").

## Approaches considered

- **A. Winners' phones poll (chosen by the user).** Scan writes "waiting to sign"; only phones
  holding an uncollected prize poll a small endpoint every 3 s; counter screen polls for the
  signature. Reuses the live-games polling pattern (`usePoll`).
- B. Sign on the staff device only — simplest, same proof, but drops the phone pop-up the user
  asked for. Kept as A's fallback button.
- C. Supabase Realtime — instant, but breaks the no-Realtime rule for ~3 s of gain.

## Design

### Data (0145)

Columns on `draw_winners` (one row = one prize won, already one standing win per person per event):

- `scanned_at timestamptz` — last counter scan; "waiting to sign" = `scanned_at` set and
  `collected_at` null, and scan within the last **10 min** (stale scans expire, so a phone never
  pops a dialog hours later).
- `collected_at timestamptz`, `collected_by text` (staff name), `signature_path text`.
- `signed_on text check in ('phone','counter')` — for the client's record.
- Private storage bucket `signatures`, `image/png`, small size limit (~200 KB).
- Collect is one conditional update: `where id = ? and not void and collected_at is null` —
  that is the double-collection guard.

### Winner's phone (personal home `/e/[slug]/a/[token]`)

- Server: `prizeFor(event, attendeeId)` → the standing (not void, `prize_no` not null) winner row
  joined with the game's prize name/image, or null. Banner rendered only when non-null.
- Client poller polls `GET /api/prize/[token]/state` every 3 s **only while uncollected**;
  stops once collected. It lives in the personal portal layout, not only the home, so the dialog
  opens on whatever portal page the winner has open — including over the Me page's "Show badge"
  (builder's call, from the review). The banner itself stays on the home. Still one poll per
  winner's phone, so the load is the same. Response: `{ prize, image, status: "won" | "waiting" | "collected", collectedAt }`.
- `status: "waiting"` opens the sign dialog (once per scan). Confirm sends the PNG to a server
  action keyed by the attendee token; the action refuses unless status is "waiting".
- Text goes through the portal language dictionaries (EN + BM), as other portal strings do.

### Counter (`/crew/[token]/prizes` and `/scan/[eventId]/prizes`)

- Same auth as the check-in scanner (`authorise`: crew token or signed-in event access), reuse
  `extractToken` + `findByToken` and the existing html5-qrcode reader.
- Link to it from the existing scanner/crew page ("Prize counter").
- "Handed over by": everyone on the counter page (crew link or signed-in) is asked "Your name"
  once and it is kept in localStorage — accounts hold only an email, and a name reads better in
  the client's sheet (builder's call, from the review). The name is stored on the row at scan
  time, so it is recorded even when the winner signs on their own phone.
- Scan → results: no prize / prize + "Waiting for signature…" (polls every 2 s) / green signed /
  already collected (when, by whom). "Sign on this device instead" opens the same signature
  dialog on the staff phone.

- D1049 (added in the browser check, 2 Dec): "No QR? Find the winner by name" under the camera.
  Standing winners only, 2+ letters, picking one is the same as scanning their badge. Without it a
  winner with a flat phone could not be reached at all.

### Signature box

Plain `<canvas>` with pointer events, no new dependency; exported as PNG; Confirm disabled until
something is drawn; touch-action none so the page does not scroll while signing.

### Export

`winnerSheetRows` gains Collected at / Handed over by; the route embeds each signature PNG into
its row with exceljs `addImage` (fetched from the private bucket server-side).

## Left to the builder

File layout inside `src/features/redemption/`, exact polling hook reuse, visual styling within
the portal's existing card/banner look, rate limits on the public state endpoint (follow
`/api/play/[token]/state`), test choice (a unit test for the status rule: won/waiting/collected
incl. the 10-min expiry).
