import "server-only";
import { requireEventAccess } from "@/lib/access";
import { getEventByCrewToken } from "@/lib/db/events";
import { crewLinkLive } from "@/lib/crew";
import { isValidToken } from "@/lib/tokens";
import { allow } from "@/lib/ratelimit";
import { nowInKL } from "@/lib/time";
import type { Event } from "@/lib/types";

/**
 * Two doors into the same scanner (D110).
 *
 * A signed-in admin is the door that has always been here. A crew token is the new one: the
 * holder of a printed or forwarded link, with no account at all. `userId` is null for them,
 * which is what lands in `checkins.scanned_by` — the same value all 149 existing rows carry
 * (D105).
 *
 * Fails closed. A crew token that is malformed, unknown, for another event, or past its last
 * day never falls through to the admin path: if a token was offered, it is the only thing that
 * can authorise this call.
 *
 * The two branches fail differently on purpose. The admin branch still throws —
 * `requireAdmin` redirects to login and `requireEvent` calls `notFound()`, both correct for
 * someone with a session who is simply on the wrong page. The crew branch returns an `error`
 * instead of throwing `notFound()`, because every caller here is a server action, not a page
 * render: `Scanner.tsx` (and the prize counter, D1047) wraps each call in `try/catch` and a caught `notFound()` never
 * produces its redirect — it just looks like a throw, so the crew branch's refusal has to
 * travel back as data or it is indistinguishable from a dropped connection.
 */
export async function authorise(eventId: string, crewToken?: string): Promise<{ ev: Event; userId: string | null } | { error: string }> {
  if (crewToken) {
    if (!isValidToken(crewToken)) return { error: "This scanner link isn't valid. Ask the organiser for the right one." };
    // Rate-limited by token, as the booth route is. `allow` is an in-memory Map, so on Vercel
    // this is per-instance and therefore weak — a speed bump against a loop, not the control.
    // The budget itself is larger than the booth's 120/min: a door reads one badge per person
    // through a queue and can burst faster than a stand's steadier trickle of visitors.
    if (!allow(`crew:${crewToken}`, 240, 60_000)) return { error: "Too many scans at once. Wait a moment and try again." };
    const ev = await getEventByCrewToken(crewToken);
    if (!ev || ev.id !== eventId) return { error: "This scanner link no longer works. Ask the organiser for a new one." };
    if (!crewLinkLive(ev, nowInKL().date)) return { error: "This scanner link has expired. Ask the organiser for a new one." };
    return { ev, userId: null };
  }
  const { ev, actor } = await requireEventAccess(eventId);
  return { ev, userId: actor.userId };
}
