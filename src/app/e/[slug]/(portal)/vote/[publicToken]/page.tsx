import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { castOpenVoteAction, votePage } from "@/features/open-vote";
import { SubmissionFields } from "@/features/activities/client";
import { ThemeStyle } from "@/features/theme";
import { readFlash } from "@/lib/flash";
import { EventImage } from "@/components/ui/event-image";
import { SubmitButton } from "@/components/admin/SubmitButton";

// Never cached: the vote opens and closes on the admin's switch, and "you've voted" is per phone.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vote", robots: { index: false, follow: false } };

/**
 * D1059: an open vote link - one QR on the screen that everyone scans. No login and no name:
 * the vote is stored with nothing but a hash of this phone's cookie, which allows one vote each.
 */
export default async function OpenVotePage({ params, searchParams }: {
  params: Promise<{ slug: string; publicToken: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug, publicToken } = await params;
  const page = await votePage(slug, publicToken);
  if (page.kind === "missing") notFound();
  const { event, activity } = page;
  const sp = await searchParams;
  const flash = readFlash({ get: (k) => sp[k] ?? null });

  return (
    <>
      <ThemeStyle event={event} />
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pt-6 pb-10">
        <p className="text-center text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">{event.display_name || event.name}</p>
        {activity.image_url && (
          <div className="relative aspect-[2/1] w-full overflow-hidden rounded-2xl bg-muted">
            <EventImage src={activity.image_url} fill eager sizes="(min-width: 448px) 416px, 100vw" className="object-cover" />
          </div>
        )}
        <h1 className="text-2xl leading-tight font-extrabold">{activity.name}</h1>

        {page.kind === "voted" ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10">
            <CircleCheck aria-hidden className="size-12 text-primary" />
            <h2 className="text-xl font-extrabold">Your vote is in</h2>
            <p className="text-sm text-muted-foreground">Thank you! Each phone can vote once. Watch the screen for the winner.</p>
          </div>
        ) : page.kind === "closed" ? (
          <div className="rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10">
            <h2 className="text-xl font-extrabold">{page.reason}</h2>
            <p className="mt-2 text-sm text-muted-foreground">Keep this page open and refresh when the host calls for votes.</p>
          </div>
        ) : (
          <form action={castOpenVoteAction.bind(null, slug, publicToken)} className="flex flex-col gap-6">
            {flash?.tone === "error" && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{flash.message}</p>
            )}
            <SubmissionFields questions={activity.questions} />
            <SubmitButton className="h-12 w-full text-base font-bold">{activity.action_label || "Submit vote"}</SubmitButton>
            <p className="text-center text-xs text-muted-foreground">Your vote is anonymous. One vote per phone, and it can&apos;t be changed once sent.</p>
          </form>
        )}
      </main>
    </>
  );
}
