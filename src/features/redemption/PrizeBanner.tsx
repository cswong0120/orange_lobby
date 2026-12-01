import { Gift } from "lucide-react";
import { klDayTime } from "@/features/cancel";
import { t, type Lang } from "@/features/language/client";
import type { PrizeRow } from "./db";

/**
 * The winner's lasting prize card on the portal home (D1045): picture, prize, and where to
 * collect it - or when it was collected. The on-stage "You won X! Come to the stage." banner
 * (GameBanner, D282) shows only during the reveal; this one stays.
 */
export function PrizeBanner({ prize, lang }: { prize: PrizeRow; lang: Lang }) {
  const d = t(lang).prize;
  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-primary p-4 text-primary-foreground shadow-lg">
      {prize.image
        // eslint-disable-next-line @next/next/no-img-element -- organiser upload of unknown size, as WinnerCard shows it
        ? <img src={prize.image} alt="" className="size-16 shrink-0 rounded-xl bg-white object-contain p-1" />
        : <Gift className="size-9 shrink-0" aria-hidden />}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs font-bold uppercase tracking-[0.08em] opacity-85">{d.youWon}</span>
        <b className="text-lg leading-tight">{prize.prize}</b>
        <span className="text-sm opacity-90">{prize.collected_at ? d.collected(klDayTime(prize.collected_at)) : d.collectHint}</span>
      </div>
    </div>
  );
}
