import { eventAddress } from "@/features/domains";
import { openVoteLink } from "@/lib/links";
import { qrDataUrl } from "@/lib/qr";
import type { Activity, Event } from "@/lib/types";
import { ShareLink } from "@/components/admin/ShareLink";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { openVoteAnswers } from "../db";
import { openVoteBlocker, tally } from "../lib";
import { setOpenVoteLinkAction } from "./actions";

/**
 * D1059: the open vote link on a submission activity's Submissions tab - its switch, the link
 * and QR for the screen, and the count so far. The count adds the open link's votes to the ones
 * made from people's own pages (`portalAnswers`, live entries only), since both are votes.
 */
export async function OpenVoteCard({ ev, activity, portalAnswers }: { ev: Event; activity: Activity; portalAnswers: Record<string, string>[] }) {
  const token = activity.public_token ?? null;
  const blocked = openVoteBlocker(activity.questions);
  const openVotes = await openVoteAnswers(activity.id);
  const link = token ? openVoteLink(await eventAddress(ev), token) : null;
  const qr = link ? { src: await qrDataUrl(link), href: `/admin/events/${ev.id}/export/vote-qr/${activity.id}` } : null;
  const counts = tally(activity.questions, [...openVotes, ...portalAnswers]);

  return (
    <Card className="overflow-hidden">
      <CardHeader><CardTitle>Open vote link</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-5">
        {link && qr ? (
          <div className="flex flex-col gap-3">
            <ShareLink label="Open vote (show this QR on screen)" url={link} qr={qr} />
            <p className="text-sm text-muted-foreground">
              Anyone who scans it can vote without their own page, one vote per phone, while the activity is open. Who voted isn&apos;t recorded, and the activity&apos;s group limits don&apos;t apply.
            </p>
            <form action={setOpenVoteLinkAction.bind(null, ev.id, activity.id, false)}>
              <ConfirmButton message="The QR stops working at once. Turning it on again makes a new link and QR. Votes already in are kept." confirmLabel="Turn it off">Turn off open link</ConfirmButton>
            </form>
          </div>
        ) : blocked ? (
          <p className="text-sm text-muted-foreground">{blocked}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              One QR for everyone: people scan it and vote without opening their own page. Votes aren&apos;t tied to anyone; each phone can vote once.
            </p>
            <form action={setOpenVoteLinkAction.bind(null, ev.id, activity.id, true)}>
              <SubmitButton variant="outline" className="self-start">Turn on open link</SubmitButton>
            </form>
          </div>
        )}

        {counts.map((q) => <TallyTable key={q.key} label={q.label} total={q.total} rows={q.rows} />)}
        {counts.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {openVotes.length} vote{openVotes.length === 1 ? "" : "s"} from the open link, {portalAnswers.length} from people&apos;s own pages. Refresh the page for the latest count.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function TallyTable({ label, total, rows }: { label: string; total: number; rows: { option: string; count: number }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-sm font-bold">{label}</div>
        <div className="text-xs text-muted-foreground tabular-nums">{total} vote{total === 1 ? "" : "s"}</div>
      </div>
      <ul className="flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.option} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-3 text-sm">
            <span className="truncate">{r.option}</span>
            <span className="h-2 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${(r.count / top) * 100}%` }} />
            </span>
            <span className="text-right font-bold tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
