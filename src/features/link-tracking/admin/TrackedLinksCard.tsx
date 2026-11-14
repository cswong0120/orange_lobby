import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { shortDate, shortDateTime } from "@/lib/text";
import type { SourceCount } from "../db";
import { LinkBuilder } from "./LinkBuilder";

/**
 * Tag | Visits | Registrations | Last. Last drops out on a narrow tab (the tab panel is the
 * @container), where it would squeeze the tag.
 */
const ROW = "grid grid-cols-[minmax(0,1fr)_3.5rem_6.5rem] items-center gap-x-3 px-(--card-spacing) @md:grid-cols-[minmax(0,1fr)_3.5rem_6.5rem_6.5rem]";
const LAST = "hidden text-right @md:block";

/**
 * D899: Settings → Event. Make a partner their own registration link, and see what each tag
 * brought: visits to the form, and new people who sent it. D920: each tag opens to its days,
 * newest first, under its total.
 */
export function TrackedLinksCard({ url, counts }: { url: string; counts: SourceCount[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tracked links</CardTitle>
        <CardDescription>
          A registration link of their own for a partner, a post or a poster, to see how many people it brings.
          The counts are anonymous: one visit for each browser tab that opens the form through the link, and one
          registration for each new person who sends it (waiting list and awaiting approval included).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <LinkBuilder url={url} />
        {counts.length === 0 ? (
          <p className="border-t pt-4 text-sm text-muted-foreground">No visits through a tracked link yet.</p>
        ) : (
          <div className="-mx-(--card-spacing) border-t text-sm">
            <div className={`${ROW} h-10 border-b font-medium text-foreground`} role="presentation">
              <span>Tag</span>
              <span className="text-right">Visits</span>
              <span className="text-right">Registrations</span>
              <span className={LAST}>Last</span>
            </div>
            <ul className="divide-y divide-border">
              {counts.map((c) => (
                <li key={c.source}>
                  {/* One tag opens on its own; with several, all start closed so the totals read as one list. */}
                  <details open={counts.length === 1} className="group">
                    <summary className={`${ROW} min-h-11 cursor-pointer list-none py-2 hover:bg-muted/50 [&::-webkit-details-marker]:hidden`}>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                        <span className="break-all font-mono text-xs font-semibold">{c.source}</span>
                      </span>
                      <span className="text-right font-semibold tabular-nums">{c.visits}</span>
                      <span className="text-right font-semibold tabular-nums">{c.registrations}</span>
                      <span className={`${LAST} text-xs text-muted-foreground tabular-nums`}>{shortDateTime(c.lastAt)}</span>
                    </summary>
                    <ul className="bg-muted/30 pb-1">
                      {c.days.map((d) => (
                        <li key={d.day} className={`${ROW} min-h-9 text-muted-foreground`}>
                          <span className="pl-5.5 text-xs">{shortDate(d.day)}</span>
                          <span className="text-right tabular-nums">{d.visits}</span>
                          <span className="text-right tabular-nums">{d.registrations}</span>
                          <span className={LAST} />
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
            <p className="border-t px-(--card-spacing) pt-3 text-xs text-muted-foreground">
              Days are in Malaysian time. A day with no visits or registrations is left out.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
