"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * D1068: keeps the event's vote page on the live category. Polls a tiny, CDN-cached answer
 * (the live activity id) rather than re-rendering the page, so a ballroom of phones costs the
 * database one read every couple of seconds; refreshes the page only when the host switches.
 */
export function LiveVoteWatch({ url, current }: { url: string; current: string | null }) {
  const router = useRouter();
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const { live } = (await res.json()) as { live: string | null };
          if (live !== current) router.refresh();
        }
      } catch { /* a dropped connection: try again next tick */ }
      busy = false;
    };
    const id = setInterval(check, 3000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [url, current, router]);
  return null;
}
