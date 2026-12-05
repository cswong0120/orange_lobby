import { liveVoteActivity } from "@/features/open-vote";

export const dynamic = "force-dynamic";

/**
 * D1068: which category is live on the event's vote link, for the phones' poll. The same answer
 * for everyone (no cookie read), so the CDN keeps it 1 second and a ballroom polling every 2
 * seconds costs about one database read a second, not one per phone. No stale-while-revalidate:
 * serving a stale "nothing live" was what made the slowest phones lag (700-phone test, 5 Dec).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const live = await liveVoteActivity(slug);
  return Response.json({ live: live?.id ?? null }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=1" } });
}
