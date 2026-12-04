import "server-only";
import { getEventBySlug } from "@/lib/db/events";
import { isValidToken } from "@/lib/tokens";
import type { Activity, Event } from "@/lib/types";
import { hasVoted, voteActivityByToken } from "./db";
import { readVoterKey } from "./identity";
import { openVoteBlocker } from "./lib";

/** The event and vote a link names, or null: a bad token, another event's, or a draft event. */
export async function lookupVote(slug: string, token: string): Promise<{ event: Event; activity: Activity } | null> {
  if (!isValidToken(token)) return null;
  const event = await getEventBySlug(slug);
  // Public, so a draft event is never shown, as for the polaroid walk-in link (D481).
  if (!event || event.status === "draft") return null;
  const activity = await voteActivityByToken(token);
  if (!activity || activity.event_id !== event.id) return null;
  return { event, activity };
}

/** Why this vote takes no votes right now, or null. The admin's Open switch is the one gate. */
export function voteClosed(activity: Activity): string | null {
  if (!activity.is_open) return "Voting isn't open right now.";
  return openVoteBlocker(activity.questions);
}

export type VotePage =
  | { kind: "missing" }
  | { kind: "closed" | "voted" | "open"; event: Event; activity: Activity; reason?: string };

/** What the open vote page shows (D1059): the form, "thanks, you've voted", "not open", or a 404. */
export async function votePage(slug: string, token: string): Promise<VotePage> {
  const found = await lookupVote(slug, token);
  if (!found) return { kind: "missing" };
  const key = await readVoterKey();
  if (key && await hasVoted(found.activity.id, key)) return { kind: "voted", ...found };
  const closed = voteClosed(found.activity);
  if (closed) return { kind: "closed", ...found, reason: closed };
  return { kind: "open", ...found };
}
