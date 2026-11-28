import { loadPortalAttendee, isUnpublished } from "@/lib/portal";
import { Card, CardContent } from "@/components/ui/card";
import { recapFor, signedRecapUrls, RecapPlayer } from "@/features/recap";

export const dynamic = "force-dynamic";

/** The attendee's own season recap video (D1039), signed fresh on every visit. */
export default async function RecapPage({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params;
  const { event, attendee } = await loadPortalAttendee(slug, token);
  // A draft shows only "Coming soon" (the layout's chrome); see isUnpublished.
  if (isUnpublished(event)) return null;
  const recap = await recapFor(event.id, attendee.id);
  const urls = recap && (await signedRecapUrls(recap.path, "ecopia-wellness-2026-recap.mp4"));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Your season, wrapped up</h1>
        <p className="text-muted-foreground">Ecopia Wellness 2026</p>
      </div>
      {urls ? (
        <RecapPlayer play={urls.play} save={urls.save} fileName="ecopia-wellness-2026-recap.mp4" />
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Your recap isn&apos;t ready yet. Check back soon.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
