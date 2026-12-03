"use client";
import { useState } from "react";
import { resizedUrl } from "@/lib/image-src";
import { setLedBackgroundAction } from "@/app/host/[token]/actions";

/**
 * The event's LED background presets on the host console (D1052): one tap puts a picture behind the game on
 * stage, and "Game's own" goes back to the one set for the game in admin. Shows the tap at once; the LED
 * follows within a few seconds.
 */
export function LedBackgroundPanel({ token, presets, current, onChanged }: {
  token: string; presets: string[]; current: string | null; onChanged: () => void;
}) {
  const [chosen, setChosen] = useState<{ url: string | null; from: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A pick shows until the server reports it (or another phone picks something else).
  const shown = chosen && chosen.from === current ? chosen.url : current;

  const pick = async (url: string | null) => {
    if (busy || url === shown) return;
    setChosen({ url, from: current });
    setError(null);
    setBusy(true);
    try {
      const r = await setLedBackgroundAction(token, url);
      if (!r.ok) { setChosen(null); setError(r.message); }
      onChanged();
    } catch {
      setChosen(null);
      setError("That didn't reach the server. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const tile = "relative aspect-video overflow-hidden rounded-lg border-2 text-xs font-bold disabled:opacity-60";
  const on = (selected: boolean) => (selected ? "border-primary ring-2 ring-primary/40" : "border-border");
  return (
    <details className="rounded-xl border p-3" open>
      <summary className="cursor-pointer text-sm font-bold">LED background</summary>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" disabled={busy} aria-pressed={shown === null} onClick={() => void pick(null)}
          className={`${tile} ${on(shown === null)} flex items-center justify-center bg-muted px-1 text-center`}>
          Game&apos;s own
        </button>
        {presets.map((url, i) => (
          <button key={url} type="button" disabled={busy} aria-pressed={shown === url} aria-label={`Background ${i + 1}`}
            onClick={() => void pick(url)} className={`${tile} ${on(shown === url)} bg-black`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- an organiser upload, shrunk by Supabase */}
            <img src={resizedUrl(url, 320)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </details>
  );
}
