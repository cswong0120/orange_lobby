"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Play, Share2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * The recap video with Share and Save (D1039), opening fullscreen on the first play (D1041). Share hands the file itself to the phone's share
 * sheet (Instagram, WhatsApp…), so the video is fetched in the background first: a phone only
 * opens the sheet straight from a tap, and a 9 MB download in between would lose the tap.
 * Where files can't be shared (most desktops), Save is the only button.
 */
export function RecapPlayer({ play, save, fileName }: { play: string; save: string; fileName: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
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

  // D1041: the first play goes fullscreen. Browsers allow that only straight from a tap, so the
  // big play button starts the video and asks for fullscreen in the same click. An iPhone has no
  // element fullscreen for video, only its own player (webkitEnterFullscreen).
  function playFullscreen() {
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    setStarted(true);
    v.play().catch(() => {});
    if (v.requestFullscreen) v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen?.();
  }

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
      <div className="relative w-full max-w-[420px]">
        <video
          ref={video}
          src={play}
          controls={started}
          playsInline
          preload="metadata"
          className="aspect-[9/16] max-h-[72vh] w-full rounded-2xl bg-black object-contain shadow-lg"
        />
        {!started && (
          <button
            type="button"
            onClick={playFullscreen}
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl bg-[radial-gradient(120%_90%_at_50%_40%,rgba(234,88,12,.55)_0%,rgba(12,5,3,.85)_70%)] text-white"
          >
            <span className="flex size-24 items-center justify-center rounded-full bg-white text-orange-600 shadow-xl">
              <Play className="size-10 translate-x-1" fill="currentColor" aria-hidden />
            </span>
            <span className="text-lg font-bold">Play your recap</span>
          </button>
        )}
      </div>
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
