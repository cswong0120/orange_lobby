"use server";
import { authorise } from "@/lib/scan-auth";
import { extractToken } from "@/lib/scan";
import { findByToken } from "@/lib/db/attendees";
import { klDayTime } from "@/features/cancel";
import { awardOptions, awardPrize, collect, findAttendees, findPrizes, getPrize, markScanned, prizeFor, removeAward, type AwardOption, type PrizeRow } from "./db";
import { pngFromDataUrl } from "./status";

export type CounterResult =
  | { kind: "error"; message: string }
  | { kind: "none"; name: string }
  | { kind: "waiting" | "collected"; winnerId: string; name: string; prize: string; image: string | null; scannedAt?: string | null; collectedAt?: string; collectedBy?: string | null; signedOn?: string | null };

const NAME_MAX = 80;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function staff(name: unknown): string | null {
  const n = typeof name === "string" ? name.trim() : "";
  return n && n.length <= NAME_MAX ? n : null;
}

function shown(p: PrizeRow, name: string): CounterResult {
  if (!p.collected_at) return { kind: "waiting", winnerId: p.id, name, prize: p.prize, image: p.image, scannedAt: p.scanned_at };
  return { kind: "collected", winnerId: p.id, name, prize: p.prize, image: p.image, collectedAt: klDayTime(p.collected_at), collectedBy: p.collected_by, signedOn: p.signed_on };
}

/**
 * A badge scanned at the prize counter (D1047): who it is and what they won. An uncollected prize
 * is marked scanned, which opens the sign dialog on the winner's phone for 10 minutes.
 */
export async function scanPrizeAction(eventId: string, scanned: string, staffName: string, crewToken?: string): Promise<CounterResult> {
  const auth = await authorise(eventId, crewToken);
  if ("error" in auth) return { kind: "error", message: auth.error };
  const by = staff(staffName);
  if (!by) return { kind: "error", message: "Enter your name first." };
  const token = extractToken(scanned);
  const a = token ? await findByToken(auth.ev.id, token) : null;
  if (!a || a.cancelled_at) return { kind: "error", message: "This badge isn't on the list for this event." };
  const p = await prizeFor(auth.ev.id, a.id);
  if (!p) return { kind: "none", name: a.name };
  return opened(p, a.name, by);
}

/** Marks an uncollected prize scanned, opening the winner's sign box (D1043). */
async function opened(p: PrizeRow, name: string, by: string): Promise<CounterResult> {
  if (!p.collected_at) await markScanned(p.id, by);
  return shown(p.collected_at ? p : { ...p, scanned_at: new Date().toISOString() }, name);
}

export type PrizeHit = { winnerId: string; name: string; prize: string; collected: boolean };

/** The counter's name search (D1049): standing winners only. Two letters at least. */
export async function searchPrizesAction(eventId: string, q: string, crewToken?: string): Promise<PrizeHit[]> {
  const auth = await authorise(eventId, crewToken);
  const term = typeof q === "string" ? q.trim().slice(0, 60) : "";
  if ("error" in auth || term.length < 2) return [];
  return (await findPrizes(auth.ev.id, term)).map(({ row, name }) => ({ winnerId: row.id, name, prize: row.prize, collected: !!row.collected_at }));
}

/** A winner picked from the name search: the same as scanning their badge (D1049). */
export async function pickPrizeAction(eventId: string, winnerId: string, name: string, staffName: string, crewToken?: string): Promise<CounterResult> {
  const auth = await authorise(eventId, crewToken);
  if ("error" in auth) return { kind: "error", message: auth.error };
  const by = staff(staffName);
  if (!by) return { kind: "error", message: "Enter your name first." };
  const p = await getPrize(auth.ev.id, winnerId);
  return p ? opened(p, name, by) : { kind: "error", message: "This prize is no longer on record. Check with the organiser." };
}

/** The counter asks every 2 s whether the winner has signed on their phone (D1047). */
export async function counterStatusAction(eventId: string, winnerId: string, name: string, crewToken?: string): Promise<CounterResult> {
  const auth = await authorise(eventId, crewToken);
  if ("error" in auth) return { kind: "error", message: auth.error };
  const p = await getPrize(auth.ev.id, winnerId);
  return p ? shown(p, name) : { kind: "error", message: "This prize is no longer on record. Check with the organiser." };
}

/** "Sign on this device instead" (D1047): the winner signs on the counter's phone. */
export async function signAtCounterAction(eventId: string, winnerId: string, name: string, staffName: string, dataUrl: string, crewToken?: string): Promise<CounterResult> {
  const auth = await authorise(eventId, crewToken);
  if ("error" in auth) return { kind: "error", message: auth.error };
  const by = staff(staffName);
  const png = pngFromDataUrl(dataUrl);
  if (!by || !png) return { kind: "error", message: "The signature didn't come through. Try again." };
  const p = await getPrize(auth.ev.id, winnerId);
  if (!p) return { kind: "error", message: "This prize is no longer on record. Check with the organiser." };
  if (!p.collected_at) await collect(p.id, by, "counter", png);
  // Re-read either way: a phone signature landing first is still a collection.
  const after = await getPrize(auth.ev.id, winnerId);
  return after ? shown(after, name) : { kind: "error", message: "This prize is no longer on record." };
}

/** The award prizes the counter can give (D1061), with what is left of each. */
export async function awardOptionsAction(eventId: string, crewToken?: string): Promise<AwardOption[]> {
  const auth = await authorise(eventId, crewToken);
  return "error" in auth ? [] : awardOptions(auth.ev.id);
}

export type PersonHit = { id: string; name: string; detail: string };

/** Anyone at the event by name, for giving an award (D1061). Two letters at least. */
export async function findAttendeesAction(eventId: string, q: string, crewToken?: string): Promise<PersonHit[]> {
  const auth = await authorise(eventId, crewToken);
  const term = typeof q === "string" ? q.trim().slice(0, 60) : "";
  if ("error" in auth || term.length < 2) return [];
  return findAttendees(auth.ev.id, term);
}

/**
 * Gives an award and records the winner's signature in one go (D1061): the row is only written once they
 * have signed, and taken back if the signature cannot be saved, so a cancelled award leaves nothing behind.
 */
export async function giveAwardAction(
  eventId: string, gameId: string, prizeNo: number, attendeeId: string, name: string, staffName: string, dataUrl: string, crewToken?: string,
): Promise<CounterResult> {
  const auth = await authorise(eventId, crewToken);
  if ("error" in auth) return { kind: "error", message: auth.error };
  const by = staff(staffName);
  const png = pngFromDataUrl(dataUrl);
  if (!by || !png) return { kind: "error", message: "The signature didn't come through. Try again." };
  if (!Number.isInteger(prizeNo) || !UUID.test(gameId) || !UUID.test(attendeeId)) return { kind: "error", message: "Pick the person and the prize again." };
  const id = await awardPrize(auth.ev.id, gameId, prizeNo, attendeeId);
  if (!id) return { kind: "error", message: "This prize has already been given, or the person is no longer on the list. Check the award list again." };
  let ok = false;
  try { ok = await collect(id, by, "counter", png); } finally { if (!ok) await removeAward(id); }
  if (!ok) return { kind: "error", message: "The signature couldn't be saved. Try again." };
  const after = await getPrize(auth.ev.id, id);
  return after ? shown(after, name) : { kind: "error", message: "This prize is no longer on record." };
}
