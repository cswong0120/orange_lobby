"use server";
import { redirect } from "next/navigation";
import { allow } from "@/lib/ratelimit";
import { flashPath } from "@/lib/flash";
import { validateAnswers } from "@/lib/registration";
import { recordVote } from "./db";
import { voterKey } from "./identity";
import { lookupVote, voteClosed } from "./context";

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
