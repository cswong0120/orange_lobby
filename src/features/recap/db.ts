import "server-only";
import { serviceClient } from "@/lib/supabase/service";

const BUCKET = "recaps";

/** The attendee's season recap video (D1039), or null until the team has uploaded and published it. */
export async function recapFor(eventId: string, attendeeId: string): Promise<{ path: string } | null> {
  const { data, error } = await serviceClient().from("recap_videos").select("path")
    .eq("event_id", eventId).eq("attendee_id", attendeeId).eq("published", true).maybeSingle();
  if (error) throw error;
  return data;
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
