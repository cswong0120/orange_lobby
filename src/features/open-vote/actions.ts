"use server";
import { redirect } from "next/navigation";
import { allow } from "@/lib/ratelimit";
import { flashPath } from "@/lib/flash";
import { validateAnswers } from "@/lib/registration";
import { recordVote, saveVote } from "./db";
import { voterKey } from "./identity";
import { liveVoteActivity, lookupVote, voteClosed } from "./context";

/**
 * D1059: one anonymous vote through an open vote link. Nothing about the voter is stored except
 * a hash of this phone's cookie id, which is what stops a second vote from the same phone. The
 * activity is re-read, not trusted from the page: it may have closed since the page loaded.
 */
export async function castOpenVoteAction(slug: string, token: string, fd: FormData) {
  const path = `/e/${slug}/vote/${token}`;
  const key = await voterKey();
  // Keyed on the phone, not the IP: a ballroom shares one venue wifi address.
  if (!allow(`vote:${key}`, 10, 60_000)) redirect(flashPath(path, "Too many tries. Wait a minute and try again.", "error"));

  const found = await lookupVote(slug, token);
  if (!found) redirect(flashPath(path, "This vote link no longer works.", "error"));
  const { event, activity } = found;
  const closed = voteClosed(activity);
  if (closed) redirect(flashPath(path, closed, "error"));

  const input: Record<string, string> = {};
  for (const q of activity.questions) input[q.key] = String(fd.get(q.key) ?? "");
  const checked = validateAnswers(input, activity.questions);
  if (!checked.ok) redirect(flashPath(path, Object.values(checked.errors)[0] ?? "Please answer the question.", "error"));

  const result = await recordVote({ eventId: event.id, activityId: activity.id, voterKey: key, answers: checked.answers });
  // A duplicate lands on the same "you've voted" page as a fresh vote: the page reads the table.
  redirect(result === "ok" ? path : flashPath(path, "This phone has already voted.", "error"));
}

/**
 * D1068: a vote through the event's vote link. `activityId` is the category the page showed;
 * the vote counts only if that is still the live one, so a phone that missed the host's switch
 * can't vote in a closed category.
 */
export async function castLiveVoteAction(slug: string, activityId: string, fd: FormData) {
  const path = `/e/${slug}/vote`;
  const key = await voterKey();
  if (!allow(`vote:${key}`, 10, 60_000)) redirect(flashPath(path, "Too many tries. Wait a minute and try again.", "error"));

  const activity = await liveVoteActivity(slug);
  if (!activity || activity.id !== activityId) redirect(flashPath(path, "That category isn't open for voting now.", "error"));

  const input: Record<string, string> = {};
  for (const q of activity.questions) input[q.key] = String(fd.get(q.key) ?? "");
  const checked = validateAnswers(input, activity.questions);
  if (!checked.ok) redirect(flashPath(path, Object.values(checked.errors)[0] ?? "Please pick one.", "error"));

  // D1071: a second send from this phone replaces its vote, until the host stops or moves on.
  await saveVote({ eventId: activity.event_id, activityId: activity.id, voterKey: key, answers: checked.answers });
  redirect(path);
}
