import type { RegistrationQuestion } from "@/lib/types";

/**
 * D1059: why an activity cannot take open-link votes, or null. A file question would mean
 * anonymous uploads to the event's storage, which nothing else allows; every other type is fine.
 */
export function openVoteBlocker(questions: RegistrationQuestion[]): string | null {
  if (questions.length === 0) return "Add a question first.";
  if (questions.some((q) => q.type === "file")) return "An open vote link can't ask for a file upload. Remove the upload question to use it.";
  return null;
}

export type TallyRow = { option: string; count: number };
export type QuestionTally = { key: string; label: string; total: number; rows: TallyRow[] };

/**
 * The count for each choice of each choice question, most votes first (a tie keeps the choices'
 * own order). `answers` is every vote, from the open link and from people's own pages alike;
 * an answer that is no longer one of the choices (renamed since) is left out of the rows but
 * not of `total`, so the two never silently disagree about how many people voted.
 */
export function tally(questions: RegistrationQuestion[], answers: Record<string, string>[]): QuestionTally[] {
  return questions.filter((q) => q.type === "select" && q.options?.length).map((q) => {
    const counts = new Map(q.options!.map((o) => [o, 0]));
    let total = 0;
    for (const a of answers) {
      const v = a[q.key];
      if (!v) continue;
      total++;
      if (counts.has(v)) counts.set(v, counts.get(v)! + 1);
    }
    const rows = q.options!.map((option, i) => ({ option, count: counts.get(option)!, i }))
      .sort((x, y) => y.count - x.count || x.i - y.i)
      .map(({ option, count }) => ({ option, count }));
    return { key: q.key, label: q.label, total, rows };
  });
}

/** D1068: whether an activity can go live on the event's vote link: a choice question and nothing that blocks an open vote. */
export function canGoLive(questions: RegistrationQuestion[]): boolean {
  return questions.some((q) => q.type === "select") && openVoteBlocker(questions) === null;
}
