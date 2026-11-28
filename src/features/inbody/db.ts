import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import type { RegistrationQuestion } from "@/lib/types";
import { isWeighOut, levelQuestions, type Baseline } from "./levels";

const COLUMNS = "attendee_id, level, weight, smm, bfm, bmi, pbf, visceral, score";

/** PostgREST may hand `numeric` back as a string; the scorer wants numbers. */
const asBaseline = (r: Record<string, unknown>): Baseline => {
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    attendee_id: String(r.attendee_id), level: Number(r.level) as Baseline["level"],
    weight: n(r.weight), smm: n(r.smm), bfm: n(r.bfm), bmi: n(r.bmi), pbf: n(r.pbf), visceral: n(r.visceral), score: n(r.score),
  };
};

/** D1030: one challenger's Week 1 scan for a weigh-out activity; null when they have none. */
export async function getBaseline(activityId: string, attendeeId: string): Promise<Baseline | null> {
  const { data, error } = await serviceClient().from("inbody_baselines").select(COLUMNS)
    .eq("activity_id", activityId).eq("attendee_id", attendeeId).maybeSingle();
  if (error) throw error;
  return data ? asBaseline(data) : null;
}

/** Every challenger's Week 1 scan, for the Results tab. */
export async function listBaselines(activityId: string): Promise<Baseline[]> {
  const { data, error } = await serviceClient().from("inbody_baselines").select(COLUMNS).eq("activity_id", activityId);
  if (error) throw error;
  return (data ?? []).map(asBaseline);
}

/**
 * D1035: the activity as one person's weigh-out form asks it - their level's figures, required.
 * Any other activity comes back as it is; null is a weigh-out with no Week 1 scan for them.
 */
export async function weighOutForm<T extends { id: string; questions: RegistrationQuestion[] }>(activity: T, attendeeId: string): Promise<T | null> {
  if (!isWeighOut(activity)) return activity;
  const b = await getBaseline(activity.id, attendeeId);
  return b ? { ...activity, questions: levelQuestions(activity.questions, b) } : null;
}
