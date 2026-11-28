import Link from "next/link";
import { Play } from "lucide-react";

/**
 * "Your season, wrapped up" on the portal home once the attendee's recap video is published
 * (D1039). Black-to-orange like the video itself, so it reads as the same piece.
 */
export function RecapBanner({ basePath }: { basePath: string }) {
  return (
    <Link
      href={`${basePath}/recap`}
      className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-[radial-gradient(120%_140%_at_0%_0%,#ea580c_0%,#7c2d12_45%,#0c0503_80%)] p-4 text-white shadow-lg"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-orange-600">
        <Play className="size-5 translate-x-0.5" fill="currentColor" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-lg leading-tight">Your season, wrapped up</b>
        <span className="text-sm text-orange-100">Watch your Ecopia Wellness 2026 recap</span>
      </span>
    </Link>
  );
}
