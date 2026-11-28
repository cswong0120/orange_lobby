"use client";
import gsap from "gsap";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { resultText, type Level } from "../levels";

/**
 * D1038: the weigh-out result arriving - the cards rise in, the number counts up from zero, the
 * bars grow from the floor with their changes after, then the pill pops. Once per entry on this
 * device (remembered when it finishes, so a reload mid-way plays it again), and never for anyone
 * who asked for reduced motion. The server's markup is the end state, so nothing is lost without it.
 */
export function ResultReveal({ entryId, score, level, children }: { entryId: string; score: number; level: Level; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const key = `inbody-reveal:${entryId}`;
    if (localStorage.getItem(key) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      const count = root.current?.querySelector<HTMLElement>("[data-reveal=count]");
      const n = { v: 0 };
      const show = () => { if (count) count.textContent = resultText(Math.round(n.v * 100) / 100, level); };
      show();
      gsap.timeline({ defaults: { ease: "power3.out" }, onComplete: () => localStorage.setItem(key, "1") })
        .from("[data-reveal=card]", { y: 18, opacity: 0, scale: 0.97, duration: 0.5, stagger: 0.12 })
        .to(n, { v: score, duration: 1.4, ease: "power2.out", onUpdate: show }, 0.2)
        .from("[data-reveal=bar]", { height: 0, duration: 0.8, stagger: 0.08 }, 0.45)
        .from("[data-reveal=pct]", { y: 8, opacity: 0, duration: 0.4, stagger: 0.1 }, 1.1)
        .from("[data-reveal=pill]", { scale: 0.6, opacity: 0, duration: 0.45, ease: "back.out(2.2)" }, 1.45);
    }, root);
    return () => ctx.revert();
  }, [entryId, score, level]);
  return <div ref={root} className="flex flex-col gap-3">{children}</div>;
}
