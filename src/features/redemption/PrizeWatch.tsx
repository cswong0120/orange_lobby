"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePoll } from "@/lib/use-poll";
import { t, type Lang } from "@/features/language/client";
import type { PrizeStatus } from "./status";
import { SignDialog } from "./SignDialog";
import { signAsWinnerAction } from "./actions";

type State = { now: number; status: PrizeStatus; scannedAt: string | null };
const every = () => 3000;

/**
 * Waits for the counter's scan and opens the sign dialog (D1043, D1045). Mounted by the personal
 * layout for a winner whose prize is not collected yet, so it pops on whichever page is open.
 * Polling stops once collected: the poll lives in `Poll`, which unmounts.
 */
export function PrizeWatch({ token, name, prize, lang, initial }: { token: string; name: string; prize: string; lang: Lang; initial: State }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const open = !done && state.status === "waiting" && state.scannedAt !== dismissed;

  return (
    <>
      {!done && state.status !== "collected" && (
        <Poll token={token} initial={initial} onRefused={() => setDone(true)}
          onState={(s) => { setState(s); if (s.status === "collected") router.refresh(); }} />
      )}
      <SignDialog
        open={open}
        onOpenChange={(o) => { if (!o) setDismissed(state.scannedAt); }}
        name={name}
        prize={prize}
        text={t(lang).prize}
        onConfirm={async (png) => {
          const { ok } = await signAsWinnerAction(token, png);
          if (ok) { setDone(true); router.refresh(); }
          return ok;
        }}
      />
    </>
  );
}

/** A 404 means the prize is gone (voided, or the attendee cancelled): stop asking. */
function Poll({ token, initial, onState, onRefused }: { token: string; initial: State; onState: (s: State) => void; onRefused: () => void }) {
  const { state } = usePoll<State>(`/api/prize/${token}/state`, initial, every, false, onRefused);
  const report = useRef(onState);
  useEffect(() => { report.current = onState; });
  useEffect(() => report.current(state), [state]);
  return null;
}
