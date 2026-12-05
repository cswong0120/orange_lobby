import { liveVoteActivity } from "@/features/open-vote";

export const dynamic = "force-dynamic";

/**
 * D1068: which category is live on the event's vote link, for the phones' poll. The same answer
 * for everyone (no cookie read), so the CDN keeps it 2 seconds and a ballroom polling every 3
 * seconds costs one database read per window, not one per phone.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const live = await liveVoteActivity(slug);
  return Response.json({ live: live?.id ?? null }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=2, stale-while-revalidate=2" } });
}
