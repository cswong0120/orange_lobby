"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MARQUEE_DEFAULT, MARQUEE_FRAME_LABELS, MARQUEE_FRAMES, MARQUEE_LIMITS, sameMarquee, type Marquee } from "../marquee";
import css from "./display/marquee/marquee.module.css";
import { saveMarqueeAction } from "@/app/host/[token]/actions";

const SLIDERS: { key: keyof typeof MARQUEE_LIMITS; label: string; unit: string }[] = [
  { key: "size", label: "Size", unit: "%" },
  { key: "spacing", label: "Spacing", unit: "px" },
  { key: "x", label: "Across", unit: "%" },
  { key: "y", label: "Up and down", unit: "%" },
  { key: "dim", label: "Darken background", unit: "%" },
];

/**
 * The marquee look of the slot machine or card round on stage (D1051): on or off, the frame, and the machines'
 * size, spacing and position. Each change saves itself a moment later and shows on the LED within a few seconds,
 * so the host adjusts while watching the screen. Saves go in order, so a slow one never undoes a later change.
 */
export function MarqueePanel({ token, saved, fields }: { token: string; saved: Marquee; fields: { key: string; label: string }[] }) {
  const [look, setLook] = useState(saved);
  const [last, setLast] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (sameMarquee(look, last)) return;
    const timer = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        try {
          const r = await saveMarqueeAction(token, look);
          if (r.ok) setLast(look);
          setError(r.ok ? null : r.message);
        } catch {
          setError("That didn't reach the server. Check the connection and try again.");
        }
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [look, last, token]);

  return (
    <details className="rounded-xl border p-3">
      <summary className="cursor-pointer text-sm font-bold">LED look</summary>
      <div className="mt-3 flex flex-col gap-4">
        <label className="flex items-center justify-between gap-3 text-sm font-bold">
          Marquee slot machine
          <input type="checkbox" className="size-5" checked={look.on} onChange={(e) => setLook({ ...look, on: e.target.checked })} />
        </label>
        <p className="-mt-3 text-xs text-muted-foreground">Off shows the standard 3D reels and cards.</p>
        {look.on && (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-bold">Frame</legend>
              <div className="grid grid-cols-5 gap-1.5">
                {MARQUEE_FRAMES.map((frame) => (
                  <label key={frame} className={`${css[frame]} flex cursor-pointer flex-col items-center gap-1 rounded-lg p-1.5 text-[11px] font-bold ${look.frame === frame ? "bg-muted" : "text-muted-foreground"}`}>
                    <input type="radio" name="marquee-frame" value={frame} checked={look.frame === frame} onChange={() => setLook({ ...look, frame })} className="sr-only" />
                    <span aria-hidden className={css.swatch} />
                    {MARQUEE_FRAME_LABELS[frame]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1.5 text-sm font-bold">
              Under each name
              <select value={look.detail ?? ""} onChange={(e) => setLook({ ...look, detail: e.target.value || null })}
                className="h-11 rounded-md border border-input bg-transparent px-3 text-base font-normal">
                <option value="">Nothing (short name)</option>
                {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
              <span className="text-xs font-normal text-muted-foreground">A field here puts the full name on the reels, with this under it and on the winner.</span>
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-bold">
              Show the title and prize
              <input type="checkbox" className="size-5" checked={look.heading} onChange={(e) => setLook({ ...look, heading: e.target.checked })} />
            </label>
            <p className="-mt-3 text-xs text-muted-foreground">Off when the background picture already names the prize.</p>
            <label className="flex items-center justify-between gap-3 text-sm font-bold">
              Keep winners on the machines
              <input type="checkbox" className="size-5" checked={look.hold} onChange={(e) => setLook({ ...look, hold: e.target.checked })} />
            </label>
            <p className="-mt-3 text-xs text-muted-foreground">Slot machine only: the winners stay on the reels instead of moving to the winners list.</p>
            {SLIDERS.map(({ key, label, unit }) => (
              <label key={key} className="grid grid-cols-[1fr_auto] gap-1.5 text-sm font-bold">
                <span>{label}</span>
                <output className="tabular-nums text-muted-foreground">{`${look[key]}${unit}`}</output>
                <input type="range" aria-label={label} className="col-span-2 w-full" min={MARQUEE_LIMITS[key][0]} max={MARQUEE_LIMITS[key][1]}
                  value={look[key]} onChange={(e) => setLook({ ...look, [key]: Number(e.target.value) })} />
              </label>
            ))}
            <Button variant="outline" disabled={sameMarquee(look, { ...MARQUEE_DEFAULT, on: true, detail: look.detail, heading: look.heading, hold: look.hold })}
              onClick={() => setLook({ ...MARQUEE_DEFAULT, on: true, detail: look.detail, heading: look.heading, hold: look.hold })}>
              Reset layout
            </Button>
          </>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </details>
  );
}
