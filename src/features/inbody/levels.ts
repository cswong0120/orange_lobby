import type { RegistrationQuestion } from "@/lib/types";

/**
 * D1030: an InBody weigh-out. A body-composition challenge's Week 1 scan is kept per challenger
 * (`inbody_baselines`); the weigh-out is an ordinary submission activity whose figure questions
 * are keyed `inbody_<metric>`. Each level is scored on its own figures against Week 1. Client-safe.
 */
export type Metric = "weight" | "smm" | "bfm" | "bmi" | "pbf" | "visceral" | "score";
export type Level = 1 | 2 | 3 | 4 | 5 | 6;

export type Baseline = { attendee_id: string; level: Level } & Record<Metric, number | null>;

export const METRICS: Record<Metric, { label: string; short: string; unit: string; lowerBetter: boolean }> = {
  weight: { label: "Weight", short: "weight", unit: "kg", lowerBetter: true },
  smm: { label: "Skeletal Muscle Mass", short: "muscle", unit: "kg", lowerBetter: false },
  bfm: { label: "Body Fat Mass", short: "fat mass", unit: "kg", lowerBetter: true },
  bmi: { label: "BMI", short: "BMI", unit: "", lowerBetter: true },
  pbf: { label: "Percent Body Fat", short: "body fat", unit: "%", lowerBetter: true },
  visceral: { label: "Visceral Fat", short: "visceral fat", unit: "", lowerBetter: true },
  score: { label: "InBody Score", short: "score", unit: "/100", lowerBetter: false },
};
export const METRIC_ORDER = Object.keys(METRICS) as Metric[];

/** D1031: the six categories, what each is scored on, and the formula the Results tab prints. */
export const LEVELS: Record<Level, { name: string; scored: Metric[]; formula: string }> = {
  1: { name: "Weight Loss", scored: ["weight"], formula: "(Week 1 kg − weigh-out kg) ÷ Week 1 kg × 100" },
  2: { name: "Visceral Fat Reduction", scored: ["visceral"], formula: "(Week 1 level − weigh-out level) ÷ Week 1 level × 100" },
  3: { name: "Body Fat Loss", scored: ["pbf"], formula: "(Week 1 PBF − weigh-out PBF) ÷ Week 1 PBF × 100" },
  4: { name: "Muscle Gain", scored: ["smm"], formula: "(weigh-out SMM − Week 1 SMM) ÷ Week 1 SMM × 100" },
  5: { name: "Body Recomposition", scored: ["pbf", "smm"], formula: "body fat loss % (as Level 3) + muscle gain % (as Level 4) = points" },
  6: { name: "Overall InBody Score", scored: ["score"], formula: "(weigh-out score − Week 1 score) ÷ Week 1 score × 100" },
};
export const LEVEL_ORDER = [1, 2, 3, 4, 5, 6] as const satisfies readonly Level[];

const PREFIX = "inbody_";
export const metricKey = (m: Metric) => `${PREFIX}${m}`;
const metricOf = (key: string): Metric | null => (key.startsWith(PREFIX) && key.slice(PREFIX.length) in METRICS ? (key.slice(PREFIX.length) as Metric) : null);

/** A weigh-out activity is one with any `inbody_` figure question; nothing else marks it. */
export const isWeighOut = (a: { questions: RegistrationQuestion[] }) => a.questions.some((q) => metricOf(q.key) !== null);

export const unitText = (m: Metric) => (METRICS[m].unit === "%" || METRICS[m].unit === "/100" ? METRICS[m].unit : METRICS[m].unit ? ` ${METRICS[m].unit}` : "");
export const withUnit = (m: Metric, v: number | string) => `${v}${unitText(m)}`;

/**
 * The questions one challenger answers: their level's figures, made required, each saying its
 * Week 1 value; other levels' figures dropped; the activity's other questions (the sheet photo) kept.
 */
export function levelQuestions(questions: RegistrationQuestion[], b: Baseline): StepperQuestion[] {
  const scored = LEVELS[b.level].scored;
  return questions.flatMap((q) => {
    const m = metricOf(q.key);
    if (!m) return [q];
    if (!scored.includes(m)) return [];
    const was = b[m];
    return [{ ...q, required: true, ...(was !== null ? { description: `Week 1: ${withUnit(m, was)}`, week1: was } : {}) }];
  });
}

/** A figure question as the form draws it: −/+ around the box, starting from Week 1 (D1034). */
export type StepperQuestion = RegistrationQuestion & { week1?: number };

/** The figure a question asks for, and its unit, when it is one of a weigh-out's; null otherwise. */
export function stepperOf(q: RegistrationQuestion): { unit: string } | null {
  const m = q.type === "number" ? metricOf(q.key) : null;
  return m ? { unit: METRICS[m].unit } : null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** One figure's change as a % of Week 1, signed so that better is positive. Null without both. */
export function change(m: Metric, w1: number | null, answer: string | undefined): number | null {
  const now = Number(answer?.trim() || NaN);
  if (w1 === null || w1 === 0 || !Number.isFinite(now)) return null;
  const pct = ((now - w1) / w1) * 100;
  return r2(METRICS[m].lowerBetter ? -pct : pct);
}

/**
 * The challenger's result: a % for levels 1-4 and 6, points for 5 - its two parts added as
 * shown (rounded first), so what the attendee reads adds up. Null until every scored figure is in.
 * No disqualification (D1032): a figure that went the wrong way is simply a negative score.
 */
export function result(b: Baseline, answers: Record<string, string>): number | null {
  const parts = LEVELS[b.level].scored.map((m) => change(m, b[m], answers[metricKey(m)]));
  if (parts.some((p) => p === null)) return null;
  return r2((parts as number[]).reduce((a, p) => a + p, 0));
}

/** "+7.86 pts", "−1.44%", "0.00%". */
export function resultText(n: number, level: Level): string {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}${Math.abs(n).toFixed(2)}${level === 5 ? " pts" : "%"}`;
}

/** The sheet's "LEVEL 3: Fat Mass Loss | …" → 3; the number is what counts, not the wording. */
export function levelFrom(text: string): Level | null {
  const n = Number(/level\s*(\d)/i.exec(text)?.[1]);
  return n >= 1 && n <= 6 ? (n as Level) : null;
}

export type Ranked = { baseline: Baseline; answers: Record<string, string> | null; score: number | null; rank: number | null };

/**
 * D1036: one level's table - those who sent a weigh-out, highest result first, equal results
 * sharing a place (1, 2, 2, 4); then those still to send, unranked. `answers` maps a challenger
 * to their live weigh-out's answers.
 */
export function rankLevel(level: Level, baselines: Baseline[], answers: Map<string, Record<string, string>>): Ranked[] {
  const rows = baselines.filter((b) => b.level === level).map((b) => {
    const a = answers.get(b.attendee_id) ?? null;
    return { baseline: b, answers: a, score: a ? result(b, a) : null, rank: null as number | null };
  });
  const sent = rows.filter((r) => r.score !== null).sort((x, y) => y.score! - x.score!);
  sent.forEach((r, i) => { r.rank = i > 0 && sent[i - 1].score === r.score ? sent[i - 1].rank : i + 1; });
  return [...sent, ...rows.filter((r) => r.score === null)];
}
