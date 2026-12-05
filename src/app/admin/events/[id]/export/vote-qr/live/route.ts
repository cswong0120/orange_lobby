import { requireEventAccess } from "@/lib/access";
import { eventAddress } from "@/features/domains";
import { liveVoteLink } from "@/lib/links";
import { qrPngBuffer } from "@/lib/qr";

/** D1068: the event's one vote QR as a print-size PNG (D491's size). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ev } = await requireEventAccess(id);
  const png = await qrPngBuffer(liveVoteLink(await eventAddress(ev)), 1200);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="${ev.slug}-vote.png"` } });
}
