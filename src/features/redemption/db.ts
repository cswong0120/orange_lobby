import "server-only";
import { cache } from "react";
import { serviceClient } from "@/lib/supabase/service";
import { isAwardConfig, listGames, parseConfig } from "@/features/games";

const BUCKET = "signatures";

/** A standing lucky-draw win as the counter and the portal see it (D1042). */
export type PrizeRow = {
  id: string;
  event_id: string;
  attendee_id: string;
  prize: string;
  image: string | null;
  scanned_at: string | null;
  scanned_by: string | null;
  collected_at: string | null;
  collected_by: string | null;
  signed_on: "phone" | "counter" | null;
  signature_path: string | null;
};

const COLUMNS = "id, event_id, attendee_id, prize_no, scanned_at, scanned_by, collected_at, collected_by, signed_on, signature_path, games(config)";

type Raw = Omit<PrizeRow, "prize" | "image"> & { prize_no: number | null; games: { config: unknown } | null };

function toPrize(r: Raw): PrizeRow | null {
  if (r.prize_no === null) return null;
  const p = parseConfig("draw", r.games?.config)?.prizes[r.prize_no];
  return {
    id: r.id, event_id: r.event_id, attendee_id: r.attendee_id, prize: p?.name ?? `Prize ${r.prize_no + 1}`, image: p?.image ?? null,
    scanned_at: r.scanned_at, scanned_by: r.scanned_by, collected_at: r.collected_at, collected_by: r.collected_by,
    signed_on: r.signed_on, signature_path: r.signature_path,
  };
}

/**
 * The attendee's standing win in this event, or null (D1042). Not voided and with a prize known:
 * a card round's turn has none until the card is picked. Draws already allow one standing win
 * per person per event (draw_spin), so the first row is the only one. Memoised per request:
 * the layout and the home both ask.
 */
export const prizeFor = cache(async (eventId: string, attendeeId: string): Promise<PrizeRow | null> => {
  const { data, error } = await serviceClient().from("draw_winners").select(COLUMNS)
    .eq("event_id", eventId).eq("attendee_id", attendeeId).eq("void", false).not("prize_no", "is", null)
    .order("drawn_at");
  if (error) throw error;
  // An award (D1061) is handed over at the counter, never shown on the phone, and never stands in for a draw win.
  const win = (data as unknown as Raw[]).find((r) => !isAwardConfig(r.games?.config));
  return win ? toPrize(win) : null;
});

export async function getPrize(eventId: string, winnerId: string): Promise<PrizeRow | null> {
  const { data, error } = await serviceClient().from("draw_winners").select(COLUMNS)
    .eq("event_id", eventId).eq("id", winnerId).eq("void", false).maybeSingle();
  if (error) throw error;
  return data ? toPrize(data as unknown as Raw) : null;
}

/** A counter scan (D1043): opens the winner's sign dialog for the next 10 minutes. No-op once collected. */
export async function markScanned(id: string, staffName: string): Promise<void> {
  const { error } = await serviceClient().from("draw_winners")
    .update({ scanned_at: new Date().toISOString(), scanned_by: staffName })
    .eq("id", id).is("collected_at", null);
  if (error) throw error;
}

/**
 * Records the handover with its signature (D1044). The update only lands on a standing,
 * uncollected row, so a phone and the counter signing at once collect exactly once; the loser's
 * upload is removed again. `collectedBy` null keeps the name the scan recorded.
 */
export async function collect(id: string, collectedBy: string | null, signedOn: "phone" | "counter", png: Buffer): Promise<boolean> {
  const db = serviceClient();
  const path = `${id}/${Date.now()}.png`;
  const up = await db.storage.from(BUCKET).upload(path, png, { contentType: "image/png" });
  if (up.error) throw up.error;
  const { data: row } = await db.from("draw_winners").select("scanned_by").eq("id", id).maybeSingle();
  const { data, error } = await db.from("draw_winners")
    .update({ collected_at: new Date().toISOString(), collected_by: collectedBy ?? row?.scanned_by ?? null, signed_on: signedOn, signature_path: path })
    .eq("id", id).eq("void", false).is("collected_at", null).select("id");
  if (error || !data?.length) {
    await db.storage.from(BUCKET).remove([path]);
    if (error) throw error;
    return false;
  }
  return true;
}

/** How many of a draw's prizes have been handed over (D1047): its reset is refused while any are. */
export async function collectedCount(gameId: string): Promise<number> {
  const { count, error } = await serviceClient().from("draw_winners").select("id", { count: "exact", head: true })
    .eq("game_id", gameId).not("collected_at", "is", null);
  if (error) throw error;
  return count ?? 0;
}

/** A signature image for the export (D1048), or null if it cannot be read. */
export async function signatureBytes(path: string): Promise<Buffer | null> {
  const { data } = await serviceClient().storage.from(BUCKET).download(path);
  return data ? Buffer.from(await data.arrayBuffer()) : null;
}

/** Whether any draw in the event has a standing winner (D1047): the scanner's door list offers the prize counter only then. */
export async function eventHasPrizes(eventId: string): Promise<boolean> {
  const { count, error } = await serviceClient().from("draw_winners").select("id", { count: "exact", head: true })
    .eq("event_id", eventId).eq("void", false).not("prize_no", "is", null);
  if (error) throw error;
  return (count ?? 0) > 0 || (await awardLists(eventId)).length > 0;
}

/** An award prize as the counter offers it (D1061): which list, which prize, and how many are left to give. */
export type AwardOption = { gameId: string; prizeNo: number; list: string; prize: string; image: string | null; left: number };

async function awardLists(eventId: string) {
  return (await listGames(eventId)).flatMap((g) => (g.kind === "draw" && g.config.award ? [g] : []));
}

/** Every award prize of the event, in list then prize order, with what is left to give (D1061). */
export async function awardOptions(eventId: string): Promise<AwardOption[]> {
  const lists = await awardLists(eventId);
  if (lists.length === 0) return [];
  const { data, error } = await serviceClient().from("draw_winners").select("game_id, prize_no")
    .in("game_id", lists.map((g) => g.id)).eq("void", false);
  if (error) throw error;
  const given = (gameId: string, no: number) => (data ?? []).filter((w) => w.game_id === gameId && w.prize_no === no).length;
  return lists.flatMap((g) => g.config.prizes.map((p, no) => ({
    gameId: g.id, prizeNo: no, list: g.title, prize: p.name, image: p.image, left: Math.max(0, p.quantity - given(g.id, no)),
  })));
}

/** Gives one unit of an award prize (D1061): the new row's id, or null when it is used up or refused. */
export async function awardPrize(eventId: string, gameId: string, prizeNo: number, attendeeId: string): Promise<string | null> {
  const { data, error } = await serviceClient().rpc("award_prize", { p_event_id: eventId, p_game_id: gameId, p_prize_no: prizeNo, p_attendee_id: attendeeId });
  if (error) throw error;
  return (data as string | null) ?? null;
}

/** An award that could not be signed for is taken back, so nothing half-given stays on record (D1061). */
export async function removeAward(id: string): Promise<void> {
  const { error } = await serviceClient().from("draw_winners").delete().eq("id", id).is("collected_at", null);
  if (error) throw error;
}

/**
 * Active attendees whose name contains `q`, for giving an award (D1061): anyone at the event, not only
 * draw winners. At most 8, with their department (or email) to tell two of the same name apart.
 */
export async function findAttendees(eventId: string, q: string): Promise<{ id: string; name: string; detail: string }[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { data, error } = await serviceClient().from("attendees").select("id, name, email, extra")
    .eq("event_id", eventId).is("cancelled_at", null).ilike("name", like).order("name").limit(8);
  if (error) throw error;
  return (data ?? []).map((a) => ({ id: a.id, name: a.name, detail: (a.extra as Record<string, string> | null)?.department || a.email || "" }));
}

/**
 * Standing winners whose name contains `q` (D1049), for the counter's name search: a winner whose
 * phone is flat has no QR to show. At most 8, collected ones included so staff see "already collected".
 */
export async function findPrizes(eventId: string, q: string): Promise<{ row: PrizeRow; name: string }[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { data, error } = await serviceClient().from("draw_winners").select(`${COLUMNS}, attendees!inner(name, cancelled_at)`)
    .eq("event_id", eventId).eq("void", false).not("prize_no", "is", null)
    .is("attendees.cancelled_at", null).ilike("attendees.name", like).limit(8);
  if (error) throw error;
  return (data as unknown as (Raw & { attendees: { name: string } })[])
    .flatMap((r) => { const row = toPrize(r); return row ? [{ row, name: r.attendees.name }] : []; });
}
