import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import { cleanSource } from "./client";

/** D920: one Malaysian calendar day of a tag, `day` as YYYY-MM-DD. */
export type DayCount = { day: string; visits: number; registrations: number };
export type SourceCount = { source: string; visits: number; registrations: number; lastAt: string; days: DayCount[] };

/** D899: one visit or registration under a tag. A tag that cleans to nothing is not recorded. */
export async function recordLinkHit(eventId: string, rawSource: unknown, kind: "visit" | "registration"): Promise<void> {
  const source = cleanSource(rawSource);
  if (!source) return;
  const { error } = await serviceClient().from("link_visits").insert({ event_id: eventId, source, kind });
  if (error) throw error;
}

type TotalRow = { source: string; visits: number | string; registrations: number | string; last_at: string };
type DayRow = { source: string; day: string; visits: number | string; registrations: number | string };

/** Every tag that has been seen on this event, most visited first, each with its days newest first (D920). */
export async function sourceCounts(eventId: string): Promise<SourceCount[]> {
  const db = serviceClient();
  const [totals, daily] = await Promise.all([
    db.rpc("link_source_counts", { p_event_id: eventId }),
    db.rpc("link_daily_counts", { p_event_id: eventId }),
  ]);
  if (totals.error) throw totals.error;
  if (daily.error) throw daily.error;
  const days = new Map<string, DayCount[]>();
  for (const r of (daily.data ?? []) as DayRow[]) {
    const list = days.get(r.source) ?? [];
    list.push({ day: r.day, visits: Number(r.visits), registrations: Number(r.registrations) });
    days.set(r.source, list);
  }
  return ((totals.data ?? []) as TotalRow[]).map((r) => ({
    source: r.source,
    visits: Number(r.visits),
    registrations: Number(r.registrations),
    lastAt: r.last_at,
    days: days.get(r.source) ?? [],
  }));
}
