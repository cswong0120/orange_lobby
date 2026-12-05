import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import { selectAll } from "@/lib/db/select-all";
import type { Activity } from "@/lib/types";

const votes = () => serviceClient().from("open_votes");

/** The submission activity an open vote link names (D1059). Polaroid's walk-in token is a different kind. */
export async function voteActivityByToken(token: string): Promise<Activity | null> {
  const { data, error } = await serviceClient().from("activities").select("*").eq("public_token", token).eq("kind", "submission").maybeSingle();
  if (error) throw error;
  return (data as Activity | null) ?? null;
}

export async function getVoteActivity(id: string, eventId: string): Promise<Activity | null> {
  const { data, error } = await serviceClient().from("activities").select("*").eq("id", id).eq("event_id", eventId).eq("kind", "submission").maybeSingle();
  if (error) throw error;
  return (data as Activity | null) ?? null;
}

/** A token turns the link on; null turns it off, and the old QR stops at once. */
export async function setVoteToken(activityId: string, eventId: string, token: string | null): Promise<void> {
  const { error } = await serviceClient().from("activities").update({ public_token: token }).eq("id", activityId).eq("event_id", eventId).eq("kind", "submission");
  if (error) throw error;
}

export async function hasVoted(activityId: string, voterKey: string): Promise<boolean> {
  const { count, error } = await votes().select("id", { count: "exact", head: true }).eq("activity_id", activityId).eq("voter_key", voterKey);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** "duplicate" when this phone has already voted: the table's unique key decides, not a read before it. */
export async function recordVote(row: { eventId: string; activityId: string; voterKey: string; answers: Record<string, string> }): Promise<"ok" | "duplicate"> {
  const { error } = await votes().insert({ event_id: row.eventId, activity_id: row.activityId, voter_key: row.voterKey, answers: row.answers });
  if (error?.code === "23505") return "duplicate";
  if (error) throw error;
  return "ok";
}

/** D1071: this phone's answers in one vote, or null if it hasn't voted. */
export async function myVote(activityId: string, voterKey: string): Promise<Record<string, string> | null> {
  const { data, error } = await votes().select("answers").eq("activity_id", activityId).eq("voter_key", voterKey).maybeSingle();
  if (error) throw error;
  return (data?.answers as Record<string, string> | undefined) ?? null;
}

/** D1071: the live vote's cast-or-change: still one row per phone, its answers replaced. */
export async function saveVote(row: { eventId: string; activityId: string; voterKey: string; answers: Record<string, string> }): Promise<void> {
  const { error } = await votes().upsert(
    { event_id: row.eventId, activity_id: row.activityId, voter_key: row.voterKey, answers: row.answers },
    { onConflict: "activity_id,voter_key" },
  );
  if (error) throw error;
}

/** Every open-link vote's answers, for the tally. Paged: a ballroom can pass 1,000. */
export async function openVoteAnswers(activityId: string): Promise<Record<string, string>[]> {
  const rows = await selectAll<{ answers: Record<string, string> }>((from, to) => votes().select("answers").eq("activity_id", activityId).order("created_at").order("id").range(from, to));
  return rows.map((r) => r.answers);
}

/** D1068: the event's live vote, by slug: its id, its status and the activity live on its event link (null: none). */
export async function liveVoteOf(slug: string): Promise<{ eventId: string; status: string; liveId: string | null } | null> {
  const { data, error } = await serviceClient().from("events").select("id, status, live_vote_activity_id").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? { eventId: data.id, status: data.status, liveId: data.live_vote_activity_id ?? null } : null;
}

export async function liveVoteIdOfEvent(eventId: string): Promise<string | null> {
  const { data, error } = await serviceClient().from("events").select("live_vote_activity_id").eq("id", eventId).maybeSingle();
  if (error) throw error;
  return data?.live_vote_activity_id ?? null;
}

/** D1068: puts one vote live on the event link, or none. One column, so the last one live is the only one. */
export async function setLiveVote(eventId: string, activityId: string | null): Promise<void> {
  const { error } = await serviceClient().from("events").update({ live_vote_activity_id: activityId }).eq("id", eventId);
  if (error) throw error;
}
