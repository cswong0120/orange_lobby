import { getAttendeeByToken } from "@/features/games/db";
import { prizeFor, prizeStatus } from "@/features/redemption";
import { isValidToken } from "@/lib/tokens";
import { allow } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** A winner's phone asks every 3 s whether the counter has scanned them (D1043). 404 = no prize here. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isValidToken(token)) return json({ error: "Not found." }, 404);
  if (!allow(`prize:${token}`, 240, 60_000)) return json({ error: "Too many requests." }, 429);
  const a = await getAttendeeByToken(token);
  const prize = a && !a.cancelled_at ? await prizeFor(a.event_id, a.id) : null;
  if (!prize) return json({ error: "Not found." }, 404);
  const now = Date.now();
  return json({ now, status: prizeStatus(prize, now), scannedAt: prize.scanned_at });
}
