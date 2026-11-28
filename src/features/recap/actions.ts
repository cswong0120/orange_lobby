"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEventAccess } from "@/lib/access";
import { updateEvent } from "@/lib/db/events";
import { flashPath } from "@/lib/flash";

/** D1040: the organiser's switch for every attendee's recap video at once. */
export async function setRecapOnAction(eventId: string, fd: FormData) {
  await requireEventAccess(eventId);
  const on = fd.get("recap_on") === "on";
  await updateEvent(eventId, { recap_on: on });
  revalidatePath(`/admin/events/${eventId}/settings`);
  redirect(flashPath(`/admin/events/${eventId}/settings`, on ? "Recap videos are showing in the portal." : "Recap videos are hidden from the portal."));
}
