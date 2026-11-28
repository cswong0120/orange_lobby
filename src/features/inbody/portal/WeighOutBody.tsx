import { Dumbbell, Flame, Gauge, HeartPulse, Percent, Trophy, Weight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RichSections } from "@/components/portal/RichSections";
import { daysBetween } from "@/lib/time";
import { shortDate } from "@/lib/text";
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
 * challenger's level, a ring counting the days left, and their Week 1 tiles. After: their result
 * and Week 1 against the weigh-out. `submit` is the activity's own submit dialog, its questions
 * already cut to this level; `revoked` its usual list of entries sent back.
 */
export function WeighOutBody({ f, baseline, entry, today, lang, submit, revoked, closed }: {
  f: Activity; baseline: Baseline | null; entry: ActivitySubmission | null; today: string; lang: Lang;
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
        ? <Result baseline={baseline} answers={entry.answers} score={score} />
        : <Hero f={f} baseline={baseline} today={today} lang={lang} />}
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

/** The level, the first scored figure, the deadline and the InBody score around a ring of days left. */
function Hero({ f, baseline, today, lang }: { f: Activity; baseline: Baseline; today: string; lang: Lang }) {
  const level = LEVELS[baseline.level];
  const lead = level.scored[0];
  const end = f.ends_on;
  const left = end ? Math.max(daysBetween(today, end), 0) : null;
  const total = end && f.starts_on ? daysBetween(f.starts_on, end) : null;
  const filled = left === null ? 1 : total ? Math.min(Math.max(1 - left / total, 0), 1) : 0;
  return (
    <section className={`${card} grid grid-cols-[1fr_auto_1fr] items-center gap-2`}>
      <div className="flex flex-col gap-5">
        <Stat big={<span className="text-success-strong">Level {baseline.level}</span>} small={level.name} />
        {baseline[lead] !== null && <Stat big={<>{baseline[lead]}<Unit m={lead} /></>} small={`Week 1 ${METRICS[lead].short}`} />}
      </div>
      <Ring filled={filled} big={left === null ? String(baseline.level) : left === 0 ? "Last" : String(left)}
        small={left === null ? "level" : left === 0 ? "day" : `day${left === 1 ? "" : "s"} left`} />
      <div className="flex flex-col items-end gap-5 text-right">
        {end && <Stat big={shortDate(end, lang).replace(/^\S+ /, "")} small="Weigh-out by" />}
        {baseline.score !== null && <Stat big={<>{baseline.score}<Unit m="score" /></>} small="InBody score" />}
      </div>
    </section>
  );
}

function Stat({ big, small }: { big: ReactNode; small: string }) {
  return (
    <div>
      <div className="text-xl leading-tight font-extrabold tabular-nums">{big}</div>
      <div className="text-xs text-muted-foreground">{small}</div>
    </div>
  );
}

const Unit = ({ m }: { m: Metric }) => (unitText(m) ? <span className="ml-0.5 text-xs font-semibold text-muted-foreground">{unitText(m).trim()}</span> : null);

const R = 52, C = 2 * Math.PI * R;
function Ring({ filled, big, small }: { filled: number; big: string; small: string }) {
  return (
    <svg viewBox="0 0 120 120" className="size-32" role="img" aria-label={`${big} ${small}`}>
      <circle cx="60" cy="60" r={R} fill="none" strokeWidth="11" className="stroke-success/15" />
      {filled > 0 && (
        <circle cx="60" cy="60" r={R} fill="none" strokeWidth="11" strokeLinecap="round" className="stroke-success-strong"
          strokeDasharray={C} strokeDashoffset={C * (1 - filled)} transform="rotate(-90 60 60)" />
      )}
      <text x="60" y="62" textAnchor="middle" className="fill-foreground text-[30px] font-extrabold tabular-nums">{big}</text>
      <text x="60" y="80" textAnchor="middle" className="fill-muted-foreground text-[11px] font-semibold">{small}</text>
    </svg>
  );
}

/** Every Week 1 figure on the sheet; the ones this level is scored on outlined and tagged. */
function Tiles({ baseline }: { baseline: Baseline }) {
  const scored = LEVELS[baseline.level].scored;
  return (
    <section>
      <div className="flex items-baseline justify-between px-1 pb-2">
        <h2 className="text-base font-bold">Week 1 weigh-in</h2>
        <span className="text-xs text-muted-foreground">InBody scan</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {METRIC_ORDER.filter((m) => baseline[m] !== null).map((m) => {
          const t = TONE[m];
          const on = scored.includes(m);
          return (
            <div key={m} className={`relative min-h-26 overflow-hidden rounded-2xl p-3 text-gray-900 ${t.tile} ${on ? "ring-2 ring-emerald-700" : ""}`}>
              {on && <span className="absolute top-2.5 right-2.5 rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white">Scored</span>}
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
function Result({ baseline, answers, score }: { baseline: Baseline; answers: Record<string, string>; score: number }) {
  const level = LEVELS[baseline.level];
  const good = score >= 0;
  return (
    <>
      <section className={`${card} text-center`}>
        <div className="text-sm text-muted-foreground">Level {baseline.level} · {level.name}</div>
        <div className={`my-0.5 text-5xl font-extrabold tabular-nums ${good ? "text-success-strong" : "text-red-600"}`}>{resultText(score, baseline.level)}</div>
        <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${good ? "bg-success-soft text-success-strong" : "bg-red-50 text-red-700"}`}>
          {good ? "Improved since Week 1" : "Went the other way this time"}
        </span>
      </section>
      <section className={card}>
        <div className="flex items-baseline justify-between pb-2">
          <h2 className="text-base font-bold">Week 1 vs weigh-out</h2>
          <span className="text-xs text-muted-foreground">InBody</span>
        </div>
        <div className="flex justify-around pt-5">
          {level.scored.map((m) => <Bars key={m} m={m} w1={baseline[m]!} now={Number(answers[metricKey(m)])} pct={change(m, baseline[m], answers[metricKey(m)])!} />)}
        </div>
        <div className="mt-3 flex justify-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-emerald-100" />Week 1</span>
          <span className="inline-flex items-center gap-1.5"><i className={`size-2.5 rounded-sm ${good ? "bg-emerald-600" : "bg-red-600"}`} />Weigh-out</span>
        </div>
      </section>
    </>
  );
}

function Bars({ m, w1, now, pct }: { m: Metric; w1: number; now: number; pct: number }) {
  const top = Math.max(w1, now);
  // Both bars on one scale with a floor, so the gap between them shows without a bar vanishing.
  const h = (v: number) => `${30 + 70 * (v / top)}px`;
  const bar = (v: number, cls: string) => (
    <div className={`relative w-6.5 rounded-full ${cls}`} style={{ height: h(v) }}>
      <em className="absolute -top-4.5 left-1/2 -translate-x-1/2 text-[11px] font-bold whitespace-nowrap text-muted-foreground not-italic">{v}{unitText(m).trim()}</em>
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex h-27.5 items-end gap-5">
        {bar(w1, "bg-emerald-100")}
        {bar(now, pct < 0 ? "bg-linear-to-b from-red-300 to-red-600" : "bg-linear-to-b from-emerald-400 to-emerald-600")}
      </div>
      <div className="text-xs text-muted-foreground">{METRICS[m].label}</div>
      <div className={`text-sm font-extrabold tabular-nums ${pct < 0 ? "text-red-600" : "text-success-strong"}`}>{resultText(pct, 1)}</div>
    </div>
  );
}
