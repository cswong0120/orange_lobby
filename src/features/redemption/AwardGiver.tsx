"use client";
import { useEffect, useState } from "react";
import { Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/features/language/client";
import { awardOptionsAction, findAttendeesAction, giveAwardAction, type CounterResult, type PersonHit } from "./counter-actions";
import type { AwardOption } from "./db";
import { SignDialog } from "./SignDialog";

const text = t("en").prize;

/**
 * "Give an award" at the prize counter (D1061): crew find the winner by name among everyone at the event,
 * pick an award prize not yet given (Best Dressed, say), and the winner signs on this device. Nothing is
 * recorded until they sign. Shown only when the event has an award list.
 */
export function AwardGiver({ eventId, staffName, crewToken, onDone }: {
  eventId: string; staffName: string; crewToken?: string; onDone: (result: CounterResult) => void;
}) {
  const [options, setOptions] = useState<AwardOption[] | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PersonHit[]>([]);
  const [person, setPerson] = useState<PersonHit | null>(null);
  const [prize, setPrize] = useState<AwardOption | null>(null);

  // Read again each time the panel opens: another counter may have given a prize meanwhile.
  useEffect(() => {
    let stale = false;
    awardOptionsAction(eventId, crewToken).then((o) => { if (!stale) setOptions(o); }).catch(() => { if (!stale) setOptions([]); });
    return () => { stale = true; };
  }, [eventId, crewToken, open]);

  useEffect(() => {
    const term = q.trim();
    if (!open || person || term.length < 2) return;
    let stale = false;
    const id = setTimeout(async () => {
      const found = await findAttendeesAction(eventId, term, crewToken).catch(() => []);
      if (!stale) setHits(found);
    }, 250);
    return () => { stale = true; clearTimeout(id); };
  }, [q, open, person, eventId, crewToken]);

  const close = () => { setOpen(false); setQ(""); setHits([]); setPerson(null); setPrize(null); };

  if (!options || options.length === 0) return null;
  if (!open) {
    return (
      <Button type="button" variant="outline" className="h-11 justify-start gap-2" onClick={() => setOpen(true)}>
        <Award className="size-4" /> Give an award
      </Button>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border-2 border-border bg-card p-4" aria-label="Give an award">
      <div className="flex items-center justify-between gap-2">
        <b className="text-lg leading-tight">Give an award</b>
        <Button type="button" variant="ghost" className="h-11" onClick={close}>Cancel</Button>
      </div>

      {!person ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="award-person">Who won?</Label>
          <Input id="award-person" type="search" value={q} autoComplete="off" placeholder="Type at least 2 letters of their name" autoFocus
            onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length < 2) setHits([]); }} />
          {q.trim().length >= 2 && (
            <ul className="flex flex-col gap-1.5">
              {hits.length === 0 && <li className="text-sm text-muted-foreground">No one by that name.</li>}
              {hits.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => setPerson(h)}
                    className="flex min-h-12 w-full flex-col justify-center rounded-xl border border-border bg-background px-3.5 text-left hover:bg-muted">
                    <span className="truncate text-sm font-bold">{h.name}</span>
                    {h.detail && <span className="truncate text-xs text-muted-foreground">{h.detail}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm">
            Winner: <b>{person.name}</b>{" "}
            <button type="button" className="underline" onClick={() => { setPerson(null); setPrize(null); }}>Change</button>
          </p>
          <p className="text-sm font-semibold">Which prize?</p>
          <ul className="flex flex-col gap-1.5">
            {options.map((o) => (
              <li key={`${o.gameId}:${o.prizeNo}`}>
                <button type="button" disabled={o.left === 0} onClick={() => setPrize(o)}
                  className="flex min-h-12 w-full flex-col justify-center rounded-xl border border-border bg-background px-3.5 text-left hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">
                  <span className="text-sm font-bold">{o.prize}</span>
                  <span className="text-xs text-muted-foreground">{o.list}{o.left === 0 ? " · already given" : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {person && prize && (
        <SignDialog
          open
          onOpenChange={(o) => { if (!o) setPrize(null); }}
          name={person.name}
          prize={prize.prize}
          text={text}
          onConfirm={async (png) => {
            const result = await giveAwardAction(eventId, prize.gameId, prize.prizeNo, person.id, person.name, staffName, png, crewToken)
              .catch((): CounterResult => ({ kind: "error", message: "That didn't reach the server. Check the connection and try again." }));
            close();
            onDone(result);
            return true;
          }}
        />
      )}
    </section>
  );
}
