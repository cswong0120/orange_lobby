import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { castLiveVoteAction, liveVotePage } from "@/features/open-vote";
import { LiveVoteWatch } from "@/features/open-vote/client";
import { SubmissionFields } from "@/features/activities/client";
import { ThemeStyle } from "@/features/theme";
import { readFlash } from "@/lib/flash";
import { SubmitButton } from "@/components/admin/SubmitButton";

// Never cached: the live category changes on the host's tap, and "you've voted" is per phone.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vote", robots: { index: false, follow: false } };

/**
 * D1068: the event's one vote QR, like Slido. It shows only the choices of whichever category
 * the host put live, and swaps by itself when the host moves on. One vote per phone per category, changeable until the host closes it (D1071).
 */
export default async function LiveVotePage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const page = await liveVotePage(slug);
  if (page.kind === "missing") notFound();
  const { event } = page;
  const sp = await searchParams;
  const flash = readFlash({ get: (k) => sp[k] ?? null });
  const current = page.kind === "idle" ? null : page.activity.id;
  // D1071: "Change my vote" reopens the form with this phone's answers; sending replaces them.
  const changing = sp.change === "1";

  return (
    <>
      <ThemeStyle event={event} />
      {/* Relative, so it stays on the event's own domain: /vote/live there, /e/<slug>/vote/live here. */}
      <LiveVoteWatch url="vote/live" current={current} />
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pt-6 pb-10">
        <p className="text-center text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">{event.display_name || event.name}</p>
        {flash?.tone === "error" && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{flash.message}</p>
        )}

        {page.kind === "idle" ? (
          <Notice title="Voting opens soon">Keep this page open. The choices appear here when the host opens the vote.</Notice>
        ) : page.kind === "voted" && !changing ? (
          <Notice title="Your vote is in" done>
            {page.activity.questions.filter((q) => page.answers[q.key]).map((q) => (
              <span key={q.key} className="block"><span className="text-muted-foreground">{q.label}: </span><span className="font-semibold text-foreground">{page.answers[q.key]}</span></span>
            ))}
            <span className="mt-2 block">You can change it until voting closes. Keep this page open for the next category.</span>
            <a href="?change=1" className="mt-4 inline-flex h-11 items-center justify-center rounded-lg px-5 text-sm font-bold ring-1 ring-foreground/20">Change my vote</a>
          </Notice>
        ) : (
          <form key={page.activity.id} action={castLiveVoteAction.bind(null, slug, page.activity.id)} className="flex flex-col gap-6">
            <SubmissionFields questions={page.activity.questions} defaults={page.kind === "voted" ? page.answers : undefined} />
            <SubmitButton className="h-12 w-full text-base font-bold">{page.kind === "voted" ? "Change my vote" : page.activity.action_label || "Vote"}</SubmitButton>
            <p className="text-center text-xs text-muted-foreground">Your vote is anonymous. One vote per phone; you can change it until voting closes.</p>
          </form>
        )}
      </main>
    </>
  );
}

function Notice({ title, done, children }: { title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10">
      {done && <CircleCheck aria-hidden className="size-12 text-primary" />}
      <h1 className="text-xl font-extrabold">{title}</h1>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
