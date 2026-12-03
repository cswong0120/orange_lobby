# Marquee look for the slot machine and card round — design (D1051)

The slot machine and card round can be shown in the look of thecohub's lucky draw instead of the 3D reels and cards:
a lit cabinet per winner with a lever, reels that clunk to a stop one by one, and gold-on-black cards that are dealt,
picked, flown to the middle, tremble and turn.

- **Per draw, off by default.** Stored as the draw config's `marquee` key `{on, size, spacing, x, y, dim, frame}`.
  A row without it (every draw before this, including the uobih2 Grand Lucky Draw) reads as off and keeps the 3D look.
  Read tolerantly (`readMarquee`): anything missing or out of range becomes the default or the nearest limit, so a
  stored row never fails to parse. No migration.
- **Set from the host console**, panel "LED look", shown while a slot or card round draw is open: the on switch, five
  frame presets (Classic, Gold, Chrome, Noir, Neon), and sliders for size (40–160 % of the automatic fit), spacing
  (0–160 px), across and up-and-down (±45 % of the LED) and background darkening (0–80 %). Each change saves 400 ms
  after the last one, in order; only the `marquee` key is written, and the admin game form keeps it on save.
  Other server instances pick it up within the 5 s game memo.
- **Winners stay server-picked.** The marquee only draws the stage: the reels land on the stage's targets at its
  `endsAt` using the existing `reelTimings`, and the card deck is the server's pre-shuffled one.
- **Kept from this app:** the WinnerCard after the reels land (held 2.2 s first so the landed reels read), the "?"
  waiting reel of the card round (D317), our sounds, and the cascade for more winners than reels.
- **Card reveal timing:** the flip takes 5.15 s (lift, fly, 3.2 s tremble, turn), so confetti waits that long
  (`celebrationDelay(phase, marquee)`), and the title fades while the card is in the middle.
- **Fixes after the uobih2 stage check (3 Dec):** on an image or video background the room no longer darkens (no
  veil) in any phase, so the draw's own picture stays in full view; only the host's darken slider dims it. Theme and
  green screen are unchanged. The card reveal shows the winner's name (and company) under the turned card, rising in
  as it turns.
- **A line under each name (3 Dec):** the panel's "Under each name" picks an attendee field (`marquee.detail`, a key;
  null by default). With one chosen, the marquee reels turn through full names only (a long name shrinking to fit
  the reel); the field goes on under the winner's name as their reel stops (only the spin's targets carry it), and
  the winner card and card reveal show it in place of company. Changed at the user's request, 3 Dec: the field was
  first on every face. Name, email and phone
  fields are never offered and never shown, whatever is stored (`ledDetailField`, checked again on the server).
  Marquee only: the 3D look keeps the short LED name (D273, D365).

## D1053: slide backgrounds (3 Dec)

For the UOB IH2 deck's lucky draw slides, where the machines stand in for the slide's own table of names.

- **"Show the title and prize"** (key `heading`, default on). Off hides the game title and prize pill over the machines
  and cards, for a background slide that already names the prize. A stored row without the key keeps showing it.
- **"Keep winners on the machines"** (key `hold`, default off). Slot machine only: in `draw_reveal` the reels keep the
  winners lit instead of moving on to the winners list after `MARQUEE_HOLD_MS`. The server sends every winner again
  as `targets` in the reveal when it is on (public by then), so a reloaded screen and a "Not here" redraw (the
  replacement plus the kept winners) still show them all on reels.
- **The picture at full strength under the marquee.** The Backdrop's 35% black veil is left off whenever the marquee
  look is on; the host's "Darken background" slider still darkens. Over a picture or video the ambient canvas leaves out
  its drifting flares and resting motes, which hazed the picture; the motes still stream in to a card gathering light,
  and a win's sparks, spotlight and confetti still play. The Theme look is unchanged.
