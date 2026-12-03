"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { acceptImage, IMAGE_ACCEPT, MEDIA_BUCKET } from "@/lib/storage";
import { resizedUrl } from "@/lib/image-src";
import { browserStorage } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MAX_LED_BACKGROUNDS } from "../background";
import { ledBackgroundUploadAction, saveLedBackgroundsAction } from "@/app/admin/events/[id]/games/actions";

/**
 * The event's LED background presets (D1052): pictures uploaded once here, in the order the host console
 * shows them, where the host taps one to put it behind the game on stage. Every change saves at once.
 */
export function LedBackgroundsCard({ eventId, initial }: { eventId: string; initial: string[] }) {
  const [list, setList] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async (next: string[]) => {
    const r = await saveLedBackgroundsAction(eventId, next);
    if (!r.ok) { setError(r.error); return false; }
    setList(next);
    return true;
  };

  const change = async (next: string[]) => {
    setError(null);
    setBusy("Saving…");
    try { await save(next); } catch { setError("That didn't reach the server. Try again."); } finally { setBusy(null); }
  };

  // One at a time, each saved as it lands, so a failure part-way keeps the ones before it.
  const add = async (files: File[]) => {
    setError(null);
    let next = list;
    try {
      for (const [i, file] of files.entries()) {
        if (next.length >= MAX_LED_BACKGROUNDS) { setError(`Up to ${MAX_LED_BACKGROUNDS} backgrounds.`); break; }
        setBusy(`Uploading ${i + 1} of ${files.length}…`);
        try { acceptImage(file); } catch (e) { setError(`${file.name}: ${(e as Error).message}`); continue; }
        const r = await ledBackgroundUploadAction(eventId, file.type, file.size);
        if (!r.ok) { setError(r.error); break; }
        const { error: upload } = await browserStorage().storage.from(MEDIA_BUCKET)
          .uploadToSignedUrl(r.path, r.token, file, { contentType: file.type, cacheControl: "31536000" });
        if (upload) { setError(`Could not upload ${file.name}. Try again.`); break; }
        if (!(await save([...next, r.url]))) break;
        next = [...next, r.url];
      }
    } catch {
      setError("Could not upload. Check the connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const move = (i: number, by: number) => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    void change(next);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>LED backgrounds</CardTitle>
        <CardDescription>
          Pictures the host can switch to from the host link while a game is on: one tap puts it behind that game.
          Each game&apos;s own background stays its default. 1920 × 1080 fits the LED exactly.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {list.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((url, i) => (
              <li key={url} className="flex flex-col gap-1.5">
                <div className="relative aspect-video overflow-hidden rounded-lg border bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element -- an organiser upload, shrunk by Supabase */}
                  <img src={resizedUrl(url, 480)} alt={`Background ${i + 1}`} className="absolute inset-0 size-full object-cover" />
                  <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 text-xs font-bold text-white tabular-nums">{i + 1}</span>
                </div>
                <div className="flex justify-between">
                  <span className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" aria-label={`Move background ${i + 1} earlier`} disabled={!!busy || i === 0} onClick={() => move(i, -1)}><ArrowLeft /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Move background ${i + 1} later`} disabled={!!busy || i === list.length - 1} onClick={() => move(i, 1)}><ArrowRight /></Button>
                  </span>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove background ${i + 1}`} disabled={!!busy} onClick={() => void change(list.filter((u) => u !== url))}><X /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          Add pictures
          {/* No name: the files never ride a form; each uploads straight to storage. */}
          <input type="file" accept={IMAGE_ACCEPT} multiple disabled={!!busy || list.length >= MAX_LED_BACKGROUNDS}
            onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void add(files); }}
            className="text-sm font-normal" />
        </label>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {busy ?? `PNG, JPEG or WebP, up to 4 MB each. ${list.length} of ${MAX_LED_BACKGROUNDS}.`}
        </p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
