"use client";
import { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * The recap video with Share and Save (D1039). Share hands the file itself to the phone's share
 * sheet (Instagram, WhatsApp…), so the video is fetched in the background first: a phone only
 * opens the sheet straight from a tap, and a 9 MB download in between would lose the tap.
 * Where files can't be shared (most desktops), Save is the only button.
 */
export function RecapPlayer({ play, save, fileName }: { play: string; save: string; fileName: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    let live = true;
    fetch(play)
      .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
      .then((blob) => {
        if (!live) return;
        const f = new File([blob], fileName, { type: "video/mp4" });
        setFile(f);
        setCanShare(!!navigator.canShare?.({ files: [f] }));
      })
      .catch(() => {}); // Save still works; Share just never appears
    return () => { live = false; };
  }, [play, fileName]);

  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
      setNote("");
    } catch (err) {
      if ((err as Error).name !== "AbortError") setNote("Sharing didn't work on this phone. Save it, then post it from your gallery.");
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <video
        src={play}
        controls
        playsInline
        preload="metadata"
        className="aspect-[9/16] max-h-[72vh] w-full max-w-[420px] rounded-2xl bg-black shadow-lg"
      />
      <div className="flex w-full max-w-[420px] gap-3">
        {canShare && (
          <Button size="lg" className="h-12 flex-1 text-base" onClick={share}>
            <Share2 aria-hidden /> Share
          </Button>
        )}
        <a href={save} className={buttonVariants({ size: "lg", variant: canShare ? "outline" : "default", className: "h-12 flex-1 text-base" })}>
          <Download aria-hidden /> Save video
        </a>
      </div>
      <p className="max-w-[420px] text-center text-sm text-muted-foreground">
        {note || (canShare ? "Tap Share, pick Instagram, then Story or Reel." : "Save it to your phone, then post it from your gallery.")}
      </p>
    </div>
  );
}
