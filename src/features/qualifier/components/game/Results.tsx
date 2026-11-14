"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Droplets, Flame, Gauge, Target, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LABEL_INK, MEDALS, SLIMES, TITLE_INK, css } from "../../game/palette";
import { points } from "../../screen";
import { STAR_BONUS } from "../../game/rules";

/** What the player did in a run, for the results (D816). */
export type RunStats = {
  popped: number;
  bosses: number;
  bestCombo: number;
  /** Right letters of every letter typed, 0-100. */
  accuracy: number;
  /** Words a minute (five letters a word). */
  wpm: number;
  cleared: boolean;
  timeBonus: number;
  /** The bonus star was caught (D819). */
  star: boolean;
};

/** The stats from a finished run's counts. */
export function statsOf(g: { popped: number; bosses: number; stars: number; bestCombo: number; letters: number; misses: number; cleared: boolean; timeBonus: number }, endedMs: number): RunStats {
  const typed = g.letters + g.misses;
  return {
    popped: g.popped, bosses: g.bosses, bestCombo: g.bestCombo, cleared: g.cleared, timeBonus: g.timeBonus, star: g.stars > 0,
    accuracy: typed === 0 ? 0 : Math.round((g.letters / typed) * 100),
    wpm: endedMs <= 0 ? 0 : Math.round(g.letters / 5 / (endedMs / 60_000)),
  };
}

/** The score counting up over COUNT_MS (straight to it with reduced motion). */
const COUNT_MS = 1200;

/**
 * The results, over the meadow at dusk (D816): how the run ended, the score counting up, "New
 * best!", where the player stands, and four stats (slimes popped, best combo, accuracy, words a
 * minute). They arrive in turn (D923): the headline, the place as a badge (a gold, silver or
 * bronze medal in the top three, with "Up 4 places" when the run climbed), the score, then the
 * stats one after another; all at once with reduced motion. `left` says how many of today's
 * attempts remain, where the event limits them. **Play again** starts the next run straight away (Enter too); **Back** returns to the
 * Games page. Where the event has practice and official runs (D909) there is no Play again
 * (`onPlayAgain` null): the next run is chosen on the page; a `practice` run says it is one.
 */
export function Results({ score, newBest, line, stats, practice = false, rank = null, total = 0, moved = 0, left = null, onPlayAgain, onBack }: {
  score: number; newBest: boolean; line: string; stats: RunStats; practice?: boolean;
  /** The player's place after this run and the board's size; `moved`: places climbed by it. */
  rank?: number | null; total?: number; moved?: number;
  /** Attempts left today, where they are limited (D913). */
  left?: number | null;
  onPlayAgain: (() => void) | null; onBack(): void;
}) {
  const [shown, setShown] = useState(0);
  const raf = useRef(0);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      raf.current = requestAnimationFrame(() => setShown(score));
      return () => cancelAnimationFrame(raf.current);
    }
    const from = performance.now();
    // One clock throughout (not rAF's timestamp against performance.now), clamped to 0..1.
    const step = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - from) / COUNT_MS));
      setShown(Math.round(score * (1 - (1 - k) ** 3)));
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [score]);

  const tiles: [string, string, LucideIcon, number][] = [
    ["Slimes popped", String(stats.popped + stats.bosses + (stats.star ? 1 : 0)), Droplets, SLIMES[0]],
    ["Best combo", String(stats.bestCombo), Flame, SLIMES[7]],
    ["Accuracy", `${stats.accuracy}%`, Target, SLIMES[1]],
    ["Words a minute", String(stats.wpm), Gauge, SLIMES[5]],
  ];
  /** Each piece arrives a little after the one before; `motion-safe` leaves them all in place otherwise. */
  const arrive = "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-75 motion-safe:fill-mode-both motion-safe:duration-300";
  const medal = !practice && rank !== null && rank <= 3 ? MEDALS[rank - 1] : null;
  return (
    <div className="pointer-events-auto flex w-full max-w-md flex-col items-center gap-3">
      <p className="font-game text-5xl leading-none motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in motion-safe:duration-300 sm:text-6xl"
        style={{
          color: css(TITLE_INK), WebkitTextStroke: `5px ${css(LABEL_INK)}`, paintOrder: "stroke fill",
          textShadow: `0 4px 0 ${css(SLIMES[2])}, 0 8px 0 ${css(SLIMES[1])}, 0 14px 20px ${css(LABEL_INK, 0.3)}`,
        }}>
        {stats.cleared ? "You beat the boss!" : "Time’s up!"}
      </p>
    <div className="relative mt-4 flex w-full flex-col items-center gap-4 rounded-3xl bg-background/90 p-5 pt-9 text-center font-sans text-foreground shadow-lg backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-6 motion-safe:duration-300 sm:p-6 sm:pt-10">
      {/* The place, riding the card's top edge: a medal in the top three. */}
      {!practice && rank !== null && (
        <p className={`absolute -top-6 flex h-12 items-center gap-1.5 rounded-full px-5 font-game text-2xl leading-none tabular-nums shadow-md ${arrive} ${medal ? "" : "bg-primary text-primary-foreground"}`}
          style={{ animationDelay: "250ms", ...(medal ? { background: `linear-gradient(135deg, ${css(medal.light)}, ${css(medal.base)})`, color: css(LABEL_INK), boxShadow: `0 4px 0 ${css(medal.edge)}` } : {}) }}
          aria-label={`Place ${rank} of ${total}`}>
          #{rank}<span className="font-sans text-xs font-bold opacity-75">of {total}</span>
        </p>
      )}
      <div className="flex flex-col items-center gap-1">
        {moved > 0 && !practice && (
          <p className={`flex items-center gap-1 rounded-full bg-primary/12 px-3 py-1 text-sm font-bold text-primary ${arrive}`} style={{ animationDelay: "1300ms" }}>
            <ArrowUp aria-hidden className="size-4" />Up {moved} {moved === 1 ? "place" : "places"}
          </p>
        )}
        {practice && <p className="font-game text-2xl leading-tight text-primary">Practice run</p>}
        {newBest && <p className="font-game text-2xl leading-tight text-primary motion-safe:animate-bounce">New best!</p>}
        <p className="font-game text-6xl leading-none tabular-nums sm:text-7xl" aria-label={`${points(score)} points`}>
          {points(shown)}<span className="ml-2 text-xl text-muted-foreground">points</span>
        </p>
        {stats.cleared && stats.timeBonus > 0 && (
          <p className="font-game text-lg text-primary tabular-nums">includes +{points(stats.timeBonus)} time bonus</p>
        )}
        {stats.star && <p className="font-game text-lg text-primary tabular-nums">★ Caught the bonus star: +{points(STAR_BONUS)}</p>}
      </div>
      {/* The badge above already says the place; the line is for a run that has none. */}
      {(practice || rank === null) && <p className="font-game text-2xl leading-tight">{line}</p>}
      <dl className="grid w-full grid-cols-2 gap-2">
        {tiles.map(([label, value, Icon, tint], i) => (
          <div key={label} className={`flex items-center gap-2.5 rounded-2xl bg-muted px-3 py-2 text-left ${arrive}`} style={{ animationDelay: `${1300 + i * 130}ms` }}>
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full" style={{ background: css(tint, 0.35), color: css(LABEL_INK) }}>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0">
              <dt className="text-[0.68rem] font-bold uppercase leading-tight tracking-[0.06em] text-muted-foreground">{label}</dt>
              <dd className="font-game text-2xl leading-tight tabular-nums">{value}</dd>
            </span>
          </div>
        ))}
      </dl>
      {left !== null && (
        <p className="text-sm font-bold text-muted-foreground tabular-nums">
          {left === 0 ? "That was today’s last attempt. Come back tomorrow!" : `${left} ${left === 1 ? "attempt" : "attempts"} left today`}
        </p>
      )}
      <div className="flex w-full flex-col items-center gap-2">
        {onPlayAgain ? (
          <>
            <Button type="button" className="h-14 w-full max-w-xs rounded-full font-game text-2xl shadow-md" onClick={onPlayAgain}>Play again</Button>
            <span className="hidden text-xs text-muted-foreground pointer-fine:block">or press Enter</span>
            <Button type="button" variant="ghost" onClick={onBack}>Back to Games</Button>
          </>
        ) : (
          <Button type="button" className="h-14 w-full max-w-xs rounded-full font-game text-2xl shadow-md" onClick={onBack}>Back to Games</Button>
        )}
      </div>
    </div>
    </div>
  );
}
