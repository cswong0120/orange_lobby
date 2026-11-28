import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/admin/SubmitButton";
import type { Event } from "@/lib/types";
import { setRecapOnAction } from "./actions";

/**
 * Settings → Event (D1040): turns the season recap videos on or off for everyone. Shown only
 * once the team's batch has uploaded videos for this event, so other events never see it.
 */
export function RecapCard({ ev, count }: { ev: Pick<Event, "id" | "recap_on">; count: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Season recap videos</CardTitle>
        <CardDescription>
          {count} {count === 1 ? "video" : "videos"} uploaded. When on, each of those attendees sees “Your season, wrapped up” on their portal home and can watch, share and save their own video.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={setRecapOnAction.bind(null, ev.id)} className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
            <input type="checkbox" name="recap_on" defaultChecked={ev.recap_on} className="size-4 accent-primary" /> Show recap videos in the portal
          </label>
          <SubmitButton variant="outline">Save</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
