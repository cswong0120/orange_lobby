"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEventAccess } from "@/lib/access";
import { flashPath } from "@/lib/flash";
import { generateToken } from "@/lib/tokens";
import { getVoteActivity, setVoteToken } from "../db";
import { openVoteBlocker } from "../lib";

/**
 * D1059: turns a vote's open link on (a fresh token) or off (no token). Off and on again makes a
 * new link, so a QR that went further than intended can be stopped and replaced.
 */
export async function setOpenVoteLinkAction(eventId: string, activityId: string, on: boolean) {
  const { ev } = await requireEventAccess(eventId);
  const back = `/admin/events/${ev.id}/activities/${activityId}?tab=submissions`;
  const activity = await getVoteActivity(activityId, ev.id);
  if (!activity) redirect(flashPath(`/admin/events/${ev.id}/activities`, "That activity no longer exists.", "error"));
  const blocked = on ? openVoteBlocker(activity.questions) : null;
  if (blocked) redirect(flashPath(back, blocked, "error"));
  await setVoteToken(activity.id, ev.id, on ? generateToken() : null);
  revalidatePath(`/admin/events/${ev.id}/activities/${activityId}`);
  redirect(flashPath(back, on ? "Open vote link is on. Anyone with the QR can vote, one vote per phone." : "Open vote link is off. Its QR no longer works."));
}
