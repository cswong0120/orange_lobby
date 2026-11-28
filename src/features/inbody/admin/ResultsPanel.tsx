import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LEVEL_ORDER, LEVELS, METRICS, metricKey, rankLevel, resultText, withUnit, type Baseline } from "../levels";

const MEDAL = ["bg-amber-200", "bg-gray-200", "bg-orange-200"];

/**
 * D1036: the committee's Results tab - one tab per level, each ranked highest first with its
 * formula above, Week 1 and weigh-out side by side, and who has still to send at the foot.
 * `answers` is each challenger's live weigh-out; `names` their attendee names.
 */
export function ResultsPanel({ baselines, answers, names }: {
  baselines: Baseline[]; answers: Map<string, Record<string, string>>; names: Map<string, string>;
}) {
  if (baselines.length === 0) {
    return (
      <Card>
        <CardHeader><CardTitle>Results</CardTitle><CardDescription>No Week 1 numbers are loaded for this weigh-out yet.</CardDescription></CardHeader>
      </Card>
    );
  }
  const levels = LEVEL_ORDER.filter((l) => baselines.some((b) => b.level === l));
  return (
    <Tabs defaultValue={String(levels[0])} className="gap-4">
      <TabsList className="h-auto flex-wrap">
        {levels.map((l) => (
          <TabsTrigger key={l} value={String(l)}>
            Level {l} · {LEVELS[l].name} <span className="text-muted-foreground">{baselines.filter((b) => b.level === l).length}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {levels.map((l) => {
        const rows = rankLevel(l, baselines, answers);
        const sent = rows.filter((r) => r.rank !== null).length;
        const scored = LEVELS[l].scored;
        return (
          <TabsContent key={l} value={String(l)}>
            <Card className="overflow-hidden pb-0">
              <CardHeader>
                <CardTitle>Level {l} · {LEVELS[l].name}</CardTitle>
                <CardDescription>Formula: {LEVELS[l].formula}. {sent} of {rows.length} sent their weigh-out.</CardDescription>
              </CardHeader>
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 pl-(--card-spacing)">#</TableHead>
                      <TableHead>Name</TableHead>
                      {scored.flatMap((m) => [
                        <TableHead key={`${m}1`} className="text-right">Week 1 {METRICS[m].label}</TableHead>,
                        <TableHead key={`${m}2`} className="text-right">Weigh-out</TableHead>,
                      ])}
                      <TableHead className="pr-(--card-spacing) text-right">{l === 5 ? "Points" : "Improvement"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.baseline.attendee_id} className={r.rank === null ? "text-muted-foreground" : undefined}>
                        <TableCell className="pl-(--card-spacing)">
                          {r.rank !== null && (
                            <span className={`inline-grid size-6 place-items-center rounded-full text-xs font-bold ${MEDAL[r.rank - 1] ?? "bg-muted"}`}>{r.rank}</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{names.get(r.baseline.attendee_id) ?? "Unknown"}</TableCell>
                        {scored.flatMap((m) => {
                          const w1 = r.baseline[m];
                          const now = r.answers?.[metricKey(m)];
                          return [
                            <TableCell key={`${m}1`} className="text-right tabular-nums">{w1 === null ? "—" : withUnit(m, w1)}</TableCell>,
                            <TableCell key={`${m}2`} className="text-right tabular-nums">{now ? withUnit(m, now) : "—"}</TableCell>,
                          ];
                        })}
                        <TableCell className={`pr-(--card-spacing) text-right font-bold tabular-nums ${r.score === null ? "font-normal" : r.score < 0 ? "text-red-600" : "text-success-strong"}`}>
                          {r.score === null ? "Not sent yet" : resultText(r.score, l)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
