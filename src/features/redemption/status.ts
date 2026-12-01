/** How long a counter scan keeps the winner's sign dialog open (D1043): a stale scan never pops it hours later. */
export const SCAN_TTL_MS = 10 * 60_000;

export type PrizeStatus = "won" | "waiting" | "collected";

/** Where a won prize stands (D1043): collected, waiting for the winner's signature after a recent scan, or just won. */
export function prizeStatus(row: { scanned_at: string | null; collected_at: string | null }, now: number): PrizeStatus {
  if (row.collected_at) return "collected";
  if (row.scanned_at && now - Date.parse(row.scanned_at) < SCAN_TTL_MS) return "waiting";
  return "won";
}

/** What a winner's phone starts from (D1043): the poll's first answer, taken at the request. */
export function watchState(row: { scanned_at: string | null; collected_at: string | null }) {
  const now = Date.now();
  return { now, status: prizeStatus(row, now), scannedAt: row.scanned_at };
}

/** "data:image/png;base64,..." to bytes, or null if it is not a PNG of at most 200 KB (D1044). */
export function pngFromDataUrl(dataUrl: unknown): Buffer | null {
  const prefix = "data:image/png;base64,";
  if (typeof dataUrl !== "string" || !dataUrl.startsWith(prefix) || dataUrl.length > 300_000) return null;
  const buf = Buffer.from(dataUrl.slice(prefix.length), "base64");
  const isPng = buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return isPng && buf.length <= 204_800 ? buf : null;
}
