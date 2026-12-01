import ExcelJS from "exceljs";
import type { Attendee } from "@/lib/types";
import type { ExportColumn } from "@/lib/export-columns";
import { fieldValue } from "@/lib/attendee-values";
import { columnValues, sanitizeSheetNamePart } from "@/lib/exports";
import { isoToLocalInput } from "@/lib/time";
import type { Prize } from "./config";
import type { WinnerRow } from "./draw";

/**
 * One row per winner, in the order drawn (D283). Voided winners stay, marked, so the sheet is
 * the whole story. The event's chosen export columns follow Email, as on every other export;
 * the route leaves `company` out of them, since Company is already a fixed column here.
 */
export function winnerSheetRows(
  prizes: Prize[], winners: WinnerRow[],
  people: Map<string, Pick<Attendee, "name" | "email" | "category" | "extra">>,
  columns: ExportColumn[] = [],
): string[][] {
  const rows: string[][] = [["Prize", "Card", "Name", "Company", "Category", "Email", ...columns.map((c) => c.label), "Drawn at", "Status", "Collected at", "Handed over by", "Signed on", "Signature"]];
  for (const w of winners) {
    const a = people.get(w.attendee_id);
    rows.push([
      w.prize_no === null ? "No card picked" : prizes[w.prize_no]?.name ?? `Prize ${w.prize_no + 1}`,
      typeof w.card_no === "number" ? String(w.card_no) : "",
      a?.name ?? "(removed attendee)",
      a ? fieldValue(a, "company") : "",
      a?.category ?? "",
      a?.email ?? "",
      ...columnValues(a?.extra, columns),
      isoToLocalInput(w.drawn_at).replace("T", " "),
      w.void ? "Not here — redrawn" : "Won",
      // D1048: the client's proof of handover. The signature image itself is laid over the last cell (buildWinnersWorkbook).
      w.void ? "" : w.collected_at ? isoToLocalInput(w.collected_at).replace("T", " ") : "Not collected",
      w.collected_by ?? "",
      w.signed_on === "phone" ? "Phone" : w.signed_on === "counter" ? "Counter" : "",
      "",
    ]);
  }
  return rows;
}

/**
 * `signatures[i]` is the PNG for data row i (rows[i + 1]), drawn into that row's last column
 * (D1048); a row with one is made tall enough to read it.
 */
export function buildWinnersWorkbook(title: string, rows: string[][], signatures: (Buffer | null)[] = []): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sanitizeSheetNamePart(title).slice(0, 31) || "Winners");
  for (const r of rows) ws.addRow(r);
  ws.columns?.forEach((c) => { c.width = 24; });
  const col = (rows[0]?.length ?? 1) - 1;
  signatures.forEach((png, i) => {
    if (!png) return;
    const id = wb.addImage({ buffer: png as unknown as ExcelJS.Buffer, extension: "png" });
    ws.getRow(i + 2).height = 60;
    ws.addImage(id, { tl: { col, row: i + 1 }, ext: { width: 160, height: 76 }, editAs: "oneCell" });
  });
  return wb;
}
