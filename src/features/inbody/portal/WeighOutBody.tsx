import { Dumbbell, Flame, Gauge, HeartPulse, Percent, Trophy, Weight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RichSections } from "@/components/portal/RichSections";
import { ResultReveal } from "./ResultReveal";
import type { Activity, ActivitySubmission } from "@/lib/types";
import type { Lang } from "@/features/language";
import { LEVELS, METRIC_ORDER, METRICS, change, metricKey, result, resultText, unitText, type Baseline, type Metric } from "../levels";

/** Each figure's tile colours, written out whole so Tailwind sees them. Text colours are fixed: a dark portal theme still gets light tiles. */
const TONE: Record<Metric, { icon: LucideIcon; tile: string; badge: string; ink: string }> = {
  weight: { icon: Weight, tile: "bg-emerald-50", badge: "bg-emerald-700", ink: "text-emerald-700" },
  smm: { icon: Dumbbell, tile: "bg-blue-50", badge: "bg-blue-600", ink: "text-blue-700" },
  bfm: { icon: Flame, tile: "bg-orange-50", badge: "bg-orange-600", ink: "text-orange-700" },
  bmi: { icon: Gauge, tile: "bg-violet-50", badge: "bg-violet-600", ink: "text-violet-700" },
  pbf: { icon: Percent, tile: "bg-pink-50", badge: "bg-pink-600", ink: "text-pink-700" },
  visceral: { icon: HeartPulse, tile: "bg-red-50", badge: "bg-red-600", ink: "text-red-700" },
  score: { icon: Trophy, tile: "bg-amber-50", badge: "bg-amber-700", ink: "text-amber-800" },
};

const card = "rounded-3xl border bg-card p-4 text-card-foreground shadow-xs";

/**
 * D1033: a weigh-out activity's portal page, v2 of the 28 Nov mockups. Before the weigh-out: the
 * challenger's level and Week 1 InBody score gauge (D1037), then their Week 1 tiles. After: their result
 * and Week 1 against the weigh-out. `submit` is the activity's own submit dialog, its questions
 * already cut to this level; `revoked` its usual list of entries sent back.
 */
export function WeighOutBody({ f, baseline, entry, lang, submit, revoked, closed }: {
  f: Activity; baseline: Baseline | null; entry: ActivitySubmission | null; lang: Lang;
  submit: ReactNode; revoked: ReactNode; closed: boolean;
}) {
  if (!baseline) {
    return (
      <>
        <RichSections html={f.description} lang={lang} />
        <p className="mt-4 text-sm text-muted-foreground">We don&apos;t have your Week 1 InBody numbers for this challenge. Please ask the organisers.</p>
      </>
    );
  }
  const level = LEVELS[baseline.level];
  const score = entry ? result(baseline, entry.answers) : null;
  return (
    <div className="flex flex-col gap-3 pt-2">
      {entry && score !== null
        ? <Result entryId={entry.id} baseline={baseline} answers={entry.answers} score={score} />
        : <Hero baseline={baseline} />}
      {!entry && <Tiles baseline={baseline} />}
      {revoked}
      {!entry && closed && <p className="text-center text-sm text-muted-foreground">The weigh-out is closed.</p>}
      {!entry && !closed && <p className="text-center text-sm text-muted-foreground">Do your final InBody scan first, then send your numbers.</p>}
      {entry && <p className="text-center text-sm text-muted-foreground">Winners of {level.name} are announced at the end of the challenge.</p>}
      {submit}
      <RichSections html={f.description} lang={lang} />
    </div>
  );
}

/** D1037: the level across the top; below, the Week 1 InBody score on a gauge. Without a score, the level alone. */
function Hero({ baseline }: { baseline: Baseline }) {
  const level = LEVELS[baseline.level];
  return (
    <section className={card}>
      <div className="flex items-center gap-2.5">
        <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success-strong">Level {baseline.level}</span>
        <h2 className="truncate text-lg font-extrabold">{level.name}</h2>
      </div>
      {baseline.score !== null && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-5xl leading-none font-extrabold tabular-nums">
              {baseline.score}<span className="ml-1 text-base font-semibold text-muted-foreground">/100</span>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">Week 1 InBody score</div>
          </div>
          <ScoreGauge score={baseline.score} />
        </div>
      )}
    </section>
  );
}

/** A half-dial from 0 to 100, red through amber to green, the needle on the score. No band names: nobody is told they are "poor". */
function ScoreGauge({ score }: { score: number }) {
  const angle = Math.PI * (1 - Math.min(Math.max(score, 0), 100) / 100);
  const at = (r: number) => ({ x: 100 + r * Math.cos(angle), y: 100 - r * Math.sin(angle) });
  const tip = at(80), needle = at(54);
  return (
    <svg viewBox="0 8 200 112" className="w-40 shrink-0" role="img" aria-label={`InBody score ${score} out of 100`}>
      <defs>
        <linearGradient id="inbody-gauge" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#ef4444" /><stop offset="0.5" stopColor="#f59e0b" /><stop offset="1" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="url(#inbody-gauge)" strokeWidth="14" strokeLinecap="round" />
      <line x1="100" y1="100" x2={needle.x} y2={needle.y} strokeWidth="5" strokeLinecap="round" className="stroke-foreground/70" />
      <circle cx="100" cy="100" r="7" className="fill-foreground/70" />
      <circle cx={tip.x} cy={tip.y} r="8" fill="white" strokeWidth="4" className="stroke-foreground/70" />
      <text x="20" y="119" textAnchor="middle" className="fill-muted-foreground text-[11px] font-semibold">0</text>
      <text x="180" y="119" textAnchor="middle" className="fill-muted-foreground text-[11px] font-semibold">100</text>
    </svg>
  );
}

/** Every Week 1 figure on the sheet but the InBody score, which has the gauge above. */
function Tiles({ baseline }: { baseline: Baseline }) {
  return (
    <section>
      <div className="flex items-baseline justify-between px-1 pb-2">
        <h2 className="text-base font-bold">Week 1 weigh-in</h2>
        <span className="text-xs text-muted-foreground">InBody scan</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {METRIC_ORDER.filter((m) => m !== "score" && baseline[m] !== null).map((m) => {
          const t = TONE[m];
          return (
            <div key={m} className={`relative min-h-26 overflow-hidden rounded-2xl p-3 last:odd:col-span-2 text-gray-900 ${t.tile}`}>
              <span className={`mb-2 grid size-8.5 place-items-center rounded-full text-white ${t.badge}`}><t.icon aria-hidden className="size-4.5" /></span>
              <t.icon aria-hidden strokeWidth={1.6} className={`absolute -right-2.5 -bottom-3 size-20 opacity-10 ${t.ink}`} />
              <div className="text-[22px] leading-tight font-extrabold tabular-nums">
                {baseline[m]}{unitText(m) && <span className={`ml-0.5 text-xs font-bold ${t.ink}`}>{unitText(m).trim()}</span>}
              </div>
              <div className="text-xs text-gray-600">{METRICS[m].label}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The result in green or red (D1032: never "disqualified"), then each scored figure's two bars. */
function Result({ entryId, baseline, answers, score }: { entryId: string; baseline: Baseline; answers: Record<string, string>; score: number }) {
  const level = LEVELS[baseline.level];
  const good = score >= 0;
  return (
    <ResultReveal entryId={entryId} score={score} level={baseline.level}>
      <section data-reveal="card" className={`${card} text-center`}>
        <div className="text-sm text-muted-foreground">Level {baseline.level} · {level.name}</div>
        <div data-reveal="count" className={`my-0.5 text-5xl font-extrabold tabular-nums ${good ? "text-success-strong" : "text-red-600"}`}>{resultText(score, baseline.level)}</div>
        <span data-reveal="pill" className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${good ? "bg-success-soft text-success-strong" : "bg-red-50 text-red-700"}`}>
          {good ? "Improved since Week 1" : "Went the other way this time"}
        </span>
      </section>
      <section data-reveal="card" className={card}>
        <div className="flex items-baseline justify-between pb-2">
          <h2 className="text-base font-bold">Week 1 vs weigh-out</h2>
          <span className="text-xs text-muted-foreground">InBody</span>
        </div>
        <div className="flex justify-around pt-5">
          {level.scored.map((m) => <Bars key={m} m={m} w1={baseline[m]!} now={Number(answers[metricKey(m)])} pct={change(m, baseline[m], answers[metricKey(m)])!} />)}
        </div>
      </section>
    </ResultReveal>
  );
}

function Bars({ m, w1, now, pct }: { m: Metric; w1: number; now: number; pct: number }) {
  const top = Math.max(w1, now);
  // Both bars on one scale with a floor, so the gap between them shows without a bar vanishing.
  const h = (v: number) => `${30 + 70 * (v / top)}px`;
  const bar = (v: number, cls: string, caption: string) => (
    <div className="flex w-6.5 flex-col items-center gap-1">
      <div className="flex h-25 w-full items-end">
        <div data-reveal="bar" className={`relative w-full rounded-full ${cls}`} style={{ height: h(v) }}>
          <em className="absolute -top-4.5 left-1/2 -translate-x-1/2 text-[11px] font-bold whitespace-nowrap text-muted-foreground not-italic">{v}{unitText(m).trim()}</em>
        </div>
      </div>
      <span className="text-[10px] font-semibold text-muted-foreground">{caption}</span>
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-end gap-5">
        {bar(w1, "bg-emerald-100", "Before")}
        {bar(now, pct < 0 ? "bg-linear-to-b from-red-300 to-red-600" : "bg-linear-to-b from-emerald-400 to-emerald-600", "After")}
      </div>
      <div className="text-xs text-muted-foreground">{METRICS[m].label}</div>
      <div data-reveal="pct" className={`text-sm font-extrabold tabular-nums ${pct < 0 ? "text-red-600" : "text-success-strong"}`}>{resultText(pct, 1)}</div>
    </div>
  );
}
