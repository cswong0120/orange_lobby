import { notFound } from "next/navigation";
import { PendingLink } from "@/components/PendingNav";
import { getEventByCrewToken } from "@/lib/db/events";
import { crewLinkLive } from "@/lib/crew";
import { isValidToken } from "@/lib/tokens";
import { nowInKL } from "@/lib/time";
import { PrizeCounter } from "@/features/redemption";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ChevronLeft, Gift } from "lucide-react";

export const dynamic = "force-dynamic";

/** The prize counter on a crew link (D1047). Every action checks the link again (scan-auth). */
export default async function CrewPrizesPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isValidToken(token)) notFound();
  const ev = await getEventByCrewToken(token);
  if (!ev) notFound();
  if (!crewLinkLive(ev, nowInKL().date)) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 p-6">
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Gift /></EmptyMedia>
            <EmptyTitle>This scanner link has expired</EmptyTitle>
            <EmptyDescription>{ev.name} is closed. Ask the organiser for a new link if you still need to hand out prizes.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </main>
    );
  }
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <header className="flex items-center gap-2">
        <PendingLink href={`/crew/${token}?pick=1`} className="-ml-2 rounded-lg p-2 hover:bg-muted" aria-label="Back to the doors"><ChevronLeft className="size-5" /></PendingLink>
        <h1 className="text-lg font-extrabold leading-tight">Prize counter</h1>
      </header>
      <PrizeCounter eventId={ev.id} eventName={ev.name} crewToken={token} />
    </main>
  );
}
