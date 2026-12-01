import { PendingLink } from "@/components/PendingNav";
import { requireEventAccess } from "@/lib/access";
import { PrizeCounter } from "@/features/redemption";
import { ChevronLeft } from "lucide-react";

/** The prize counter for signed-in staff (D1047). */
export default async function ScanPrizesPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { ev } = await requireEventAccess(eventId);
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <header className="flex items-center gap-2">
        <PendingLink href={`/scan/${ev.id}?pick=1`} className="-ml-2 rounded-lg p-2 hover:bg-muted" aria-label="Back to the doors"><ChevronLeft className="size-5" /></PendingLink>
        <h1 className="text-lg font-extrabold leading-tight">Prize counter</h1>
      </header>
      <PrizeCounter eventId={ev.id} eventName={ev.name} />
    </main>
  );
}
