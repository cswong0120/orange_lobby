import { notFound } from "next/navigation";
import { requireEventAccess } from "@/lib/access";
import { eventAddress } from "@/features/domains";
import { getVoteActivity } from "@/features/open-vote";
import { openVoteLink } from "@/lib/links";
import { qrPngBuffer } from "@/lib/qr";

/** Big enough for the LED or a printed standee (D491's size). */
const PRINT_PX = 1200;

/** D1059: an open vote link's QR as a PNG, made from the link as it is now; 404 while the link is off. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; activityId: string }> }) {
  const { id, activityId } = await params;
  const { ev } = await requireEventAccess(id);
  const activity = await getVoteActivity(activityId, ev.id);
  if (!activity?.public_token) notFound();
  const png = await qrPngBuffer(openVoteLink(await eventAddress(ev), activity.public_token), PRINT_PX);
  const name = `${ev.slug}-vote-${activity.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "qr"}.png`;
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="${name}"` } });
}
