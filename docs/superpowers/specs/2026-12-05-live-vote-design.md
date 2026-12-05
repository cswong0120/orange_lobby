# Live vote: one event QR, host picks the category (D1068)

**Why:** UOB IH2 gala (5 Dec 2026). One QR for the night instead of one per Best Dressed category; the host decides which category is being voted on, like Slido.

**Goals:** one event-level vote link; the host puts one vote activity live at a time; phones swap to the live category by themselves; one vote per phone per category; the page shows only the choices (no banner, name or description).
**Non-goals:** results on the big screen, changing a vote, Q&A, several categories live at once.

## Approaches
- **Chosen: one event link that shows whichever vote activity is live.** Each category stays its own submission activity, so the one-vote-per-phone rule (`open_votes` unique per activity), the tally and choice photos are unchanged.
- Rejected: live questions inside one activity. Needs per-question uniqueness and a split tally.

## Design
- `events.live_vote_activity_id uuid null references activities on delete set null` (0149). One column, so one live at a time.
- `/e/<slug>/vote` (custom domain `/vote`, already a section): states none-live ("Voting opens soon"), voted ("Your vote is in"), form (the live activity's questions + Vote button). A client watcher polls `/e/<slug>/vote/live` every 3 s and refreshes when the live id changes; that endpoint carries `s-maxage=2` so the CDN, not the DB, absorbs 650 phones.
- Vote action re-reads the live pointer: a vote for a category that is no longer live is refused.
- The live pointer is the only gate on the event link; `is_open` keeps governing attendees' own pages. Any submission activity with a choice question and no file question can go live.
- Admin: "Live vote" card on the Activities page: event QR + download, a Go live button per vote activity ("Live now" on the live one), Stop voting, the live one's count.
- The per-activity open vote links (D1059) stay as they are.

**Builder's calls:** poll interval 3 s; the count refreshes on page reload.
