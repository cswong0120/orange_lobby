import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import type { Event } from "@/lib/types";

const BUCKET = "recaps";

/**
 * The attendee's season recap video (D1039), or null: none uploaded for them, or the organiser
 * has recaps switched off (D1040). With the switch off there is no query at all.
 */
export async function recapFor(event: Pick<Event, "id" | "recap_on">, attendeeId: string): Promise<{ path: string } | null> {
  if (!event.recap_on) return null;
  const { data, error } = await serviceClient().from("recap_videos").select("path")
    .eq("event_id", event.id).eq("attendee_id", attendeeId).maybeSingle();
  if (error) throw error;
  return data;
}

/** How many recap videos the team has uploaded for the event (D1040), for the Settings switch. */
export async function recapCount(eventId: string): Promise<number> {
  const { count, error } = await serviceClient().from("recap_videos").select("attendee_id", { count: "exact", head: true }).eq("event_id", eventId);
  if (error) throw error;
  return count ?? 0;
}

/**
 * Two short-lived links to the private video: one to play, one that downloads as `fileName`.
 * An hour is enough to watch, share and save; reopening the page signs fresh ones.
 */
export async function signedRecapUrls(path: string, fileName: string): Promise<{ play: string; save: string } | null> {
  const storage = serviceClient().storage.from(BUCKET);
  const [play, save] = await Promise.all([
    storage.createSignedUrl(path, 3600),
    storage.createSignedUrl(path, 3600, { download: fileName }),
  ]);
  if (!play.data || !save.data) return null;
  return { play: play.data.signedUrl, save: save.data.signedUrl };
}
