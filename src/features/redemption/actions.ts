"use server";
import { getAttendeeByToken } from "@/features/games/db";
import { isValidToken } from "@/lib/tokens";
import { allow } from "@/lib/ratelimit";
import { collect, prizeFor } from "./db";
import { pngFromDataUrl, prizeStatus } from "./status";

/**
 * The winner signs on their own phone (D1044). Refused unless counter staff scanned them in the
 * last 10 minutes: the signature is the client's proof of a handover at the counter, not at home.
 */
export async function signAsWinnerAction(token: string, dataUrl: string): Promise<{ ok: boolean }> {
  if (!isValidToken(token) || !allow(`prize-sign:${token}`, 20, 60_000)) return { ok: false };
  const a = await getAttendeeByToken(token);
  if (!a || a.cancelled_at) return { ok: false };
  const prize = await prizeFor(a.event_id, a.id);
  const png = pngFromDataUrl(dataUrl);
  if (!prize || !png || prizeStatus(prize, Date.now()) !== "waiting") return { ok: false };
  return { ok: await collect(prize.id, null, "phone", png) };
}
