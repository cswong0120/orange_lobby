import { PendingLink } from "@/components/PendingNav";
import { ChevronRight, Gift } from "lucide-react";

/** The prize counter's row under the scanner's door list (D1047), styled as a door. */
export function PrizeCounterLink({ href }: { href: string }) {
  return (
    <PendingLink href={href}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 transition-colors hover:bg-muted active:bg-muted">
      <Gift className="size-5 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-bold">Prize counter</span>
        <span className="text-xs text-muted-foreground">Lucky-draw winners collect and sign here</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </PendingLink>
  );
}
