# Awards at the prize counter (D1061)

Approved by the user 5 Dec 2026, for the UOB IH2 gala the same night.

## Intent

Best Dressed winners (Male, Female, Team; 1st–3rd each, 9 prizes) are picked by vote, then handed
their prize at the Prize counter with a signature, like lucky-draw winners, so the client has proof of
every handover. They do not need to see the prize on their phone: crew key in the name at the counter.
Signing at the counter for anyone without their phone already exists ("Sign on this device instead").

## Goals

- An "award list" on the event: a draw marked `award: true` holding the award prizes. Never on the LED
  or in the host console.
- At the counter, "Give an award": find any active attendee by name, pick an award prize not yet given,
  the winner signs on the counter device, the prize is recorded as collected.
- An award never counts as a win: award winners can still be drawn in lucky draws, and lucky-draw
  winners can still take an award.
- Awards land in the winners export with collected at / handed over by / signed on / signature.
- The Prize counter row shows under the doors when the event has an award list, even with no winners.

## Non-goals

- Nothing on the winner's phone (portal prize card ignores awards).
- No link to the vote counts; crew decide who won.
- No admin editor for awards beyond the existing draw editor; set up by script for this event.

## Approaches

- **Chosen: award list as a flagged draw.** Reuses draw_winners, collect(), the signature bucket, the
  counter's sign dialog and the export. Needs one migration (draw_spin / card_pick skip award wins; a
  guarded `award_prize` insert) and a counter button.
- Separate awards table: duplicates storage, signature and export work. Rejected.
- Insert rows by hand on the night: award winners would drop out of the Grand Lucky Draw and the portal
  could show the award instead of an uncollected lucky-draw prize. Rejected.

## Builder notes

- A row is only written when the winner signs (award_prize then collect in one action; the row is
  removed if the signature cannot be saved), so cancelled awards leave nothing behind.
- award_prize locks the award draw and refuses a prize whose quantity is used up, so two counters
  cannot give the same prize.
- For a team, one member collects and signs.
