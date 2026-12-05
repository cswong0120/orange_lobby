import { eventAddress } from "@/features/domains";
import { liveSubmissions } from "@/features/activities/client";
import { liveVoteLink } from "@/lib/links";
import { qrDataUrl } from "@/lib/qr";
import type { Activity, ActivitySubmission, Event } from "@/lib/types";
import { ShareLink } from "@/components/admin/ShareLink";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { liveVoteIdOfEvent, openVoteAnswers } from "../db";
import { canGoLive, tally } from "../lib";
import { setLiveVoteAction } from "./actions";
import { TallyTable } from "./OpenVoteCard";

/**
 * D1068: the event's one vote QR and which category is live on it, like Slido. Shown on the
 * Activities page when the event has a vote (a submission with a choice question). Go live on
 * one row stops the one before; the count is the live category's, refreshed on reload.
 */
export async function LiveVoteCard({ ev, activities, submissions }: { ev: Event; activities: Activity[]; submissions: ActivitySubmission[] }) {
  const votes = activities.filter((a) => a.kind === "submission" && canGoLive(a.questions));
  if (votes.length === 0) return null;
  const liveId = await liveVoteIdOfEvent(ev.id);
  const live = votes.find((a) => a.id === liveId) ?? null;
  const link = liveVoteLink(await eventAddress(ev));
  const qr = { src: await qrDataUrl(link), href: `/admin/events/${ev.id}/export/vote-qr/live` };
  const counts = live
    ? tally(live.questions, [...await openVoteAnswers(live.id), ...liveSubmissions(submissions.filter((s) => s.activity_id === live.id)).map((s) => s.answers)])
    : [];

  return (
    <Card className="overflow-hidden">
      <CardHeader><CardTitle>Live vote</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-5">
        <ShareLink label="Vote QR (show this on screen all night)" url={link} qr={qr} />
        <p className="text-sm text-muted-foreground">
          Phones on this QR show only the live category&apos;s choices and switch by themselves when you put another one live. One vote per phone per category; who voted isn&apos;t recorded.
        </p>
        <ul className="flex flex-col divide-y rounded-lg ring-1 ring-foreground/10">
          {votes.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0 truncate text-sm font-bold">{a.name}</span>
              {a.id === live?.id ? (
                <form action={setLiveVoteAction.bind(null, ev.id, null)} className="flex items-center gap-2">
                  <Badge>Live now</Badge>
                  <SubmitButton variant="outline" size="sm">Stop voting</SubmitButton>
                </form>
              ) : (
                <form action={setLiveVoteAction.bind(null, ev.id, a.id)}>
                  <SubmitButton variant="outline" size="sm">Go live</SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
        {counts.map((q) => <TallyTable key={q.key} label={q.label} total={q.total} rows={q.rows} />)}
        {live && <p className="text-xs text-muted-foreground">Count for the live category. Refresh the page for the latest.</p>}
      </CardContent>
    </Card>
  );
}
