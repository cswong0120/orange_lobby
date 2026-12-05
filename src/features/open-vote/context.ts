import "server-only";
import { getEventBySlug } from "@/lib/db/events";
import { isValidToken } from "@/lib/tokens";
import type { Activity, Event } from "@/lib/types";
import { getVoteActivity, hasVoted, liveVoteOf, myVote, voteActivityByToken } from "./db";
import { readVoterKey } from "./identity";
import { canGoLive, openVoteBlocker } from "./lib";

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

export type LiveVotePage =
  | { kind: "missing" }
  | { kind: "idle"; event: Event }
  | { kind: "open"; event: Event; activity: Activity }
  | { kind: "voted"; event: Event; activity: Activity; answers: Record<string, string> };

/**
 * D1068: what the event's vote link shows: the live category's form, "your vote is in", or
 * "voting opens soon" when the host has nothing live. The live pointer is its only gate; the
 * activity's own Open switch is for attendees' own pages.
 */
export async function liveVotePage(slug: string): Promise<LiveVotePage> {
  const event = await getEventBySlug(slug);
  if (!event || event.status === "draft") return { kind: "missing" };
  const live = await liveVoteActivity(slug);
  if (!live) return { kind: "idle", event };
  const key = await readVoterKey();
  const answers = key ? await myVote(live.id, key) : null;
  return answers ? { kind: "voted", event, activity: live, answers } : { kind: "open", event, activity: live };
}

/** The activity live on an event's vote link, or null: none live, or one that can no longer take votes. */
export async function liveVoteActivity(slug: string): Promise<Activity | null> {
  const live = await liveVoteOf(slug);
  if (!live?.liveId || live.status === "draft") return null;
  const activity = await getVoteActivity(live.liveId, live.eventId);
  return activity && canGoLive(activity.questions) ? activity : null;
}
