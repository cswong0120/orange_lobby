# Prize redemption Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lucky-draw winners collect their prize at the counter; staff scan, the winner signs (phone or counter), the client gets the signed record in the winners export.

**Architecture:** Columns on `draw_winners` + private `signatures` bucket (0145). Feature folder `src/features/redemption/` holds the status rule, db, actions, portal banner/poller/sign dialog and the counter UI. Polling via `usePoll` (`src/lib/use-poll.ts`); counter auth reuses the check-in scanner's `authorise`, moved to `src/lib/scan-auth.ts`.

**Tech Stack:** Next.js (repo version — read `node_modules/next/dist/docs/` before route/action code), Supabase service client, html5-qrcode, exceljs, vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-prize-redemption-design.md` (D1042–D1050)

## Global Constraints

- No Supabase Realtime; polling only. Phone polls every 3 s only while uncollected; counter every 2 s while waiting.
- A scan counts as "waiting to sign" for **10 minutes**.
- Acknowledgement copy (EN): "I, {name}, received {prize}." + date/time; banner: "Show your QR at the registration counter to collect it."; after: "Collected {date, time}". BM in `ms.ts`.
- Signatures: private bucket `signatures`, `image/png`, 200 KB limit; never a public URL.
- Collect is one conditional update `not void and collected_at is null`.
- Test only on events other than `ecphub`. Apply 0145 before pushing code that reads it.
- Stage only own files (other sessions share the tree).

## Review Focus

- Winner signs on phone at the same moment staff press "Sign on this device" → exactly one collect wins; the other sees "already collected".
- Scan older than 10 min → phone shows no dialog, and the sign action refuses.
- Voided winner, or card-round row with `prize_no` null → no banner, counter says "no prize".
- Host "Not here" / rehearsal reset on a collected prize → refused with "Already collected at the counter".
- Blank signature → Confirm disabled; server refuses non-PNG or oversize data.

---

### Task 1: Migration + status rule + data layer

**Files:** Create `supabase/migrations/0145_prize_redemption.sql`, `src/features/redemption/status.ts`, `src/features/redemption/status.test.ts`, `src/features/redemption/db.ts`.

**Produces:**
- `prizeStatus(row: { scanned_at: string|null; collected_at: string|null }, now: number): "won"|"waiting"|"collected"` and `SCAN_TTL_MS = 600_000` in `status.ts`.
- `db.ts` (server-only): `PrizeRow = { id, event_id, attendee_id, prize: string, image: string|null, scanned_at, scanned_by, collected_at, collected_by, signed_on, signature_path }`; `prizeFor(eventId, attendeeId): Promise<PrizeRow|null>`; `markScanned(id, staffName)`; `collect(id, staffName|null, signedOn: "phone"|"counter", png: Buffer): Promise<boolean>` (upload then conditional update; on lost race remove the uploaded file); `collectedCount(gameId): Promise<number>`; `signatureBytes(path): Promise<Buffer|null>`.

- [ ] Test `prizeStatus`: collected wins over scanned; scanned 9 min ago → waiting; 11 min → won; nothing → won.
- [ ] Run `npx vitest run src/features/redemption` → FAIL, then implement, → PASS.
- [ ] Migration: columns `scanned_at timestamptz, scanned_by text, collected_at timestamptz, collected_by text, signed_on text check (signed_on in ('phone','counter')), signature_path text`; index on `draw_winners(attendee_id)`; bucket insert like 0142.
- [ ] Commit.

### Task 2: Portal — banner, poller, sign dialog

**Files:** Create `src/app/api/prize/[token]/state/route.ts`, `src/features/redemption/actions.ts`, `PrizeBanner.tsx`, `PrizeWatch.tsx`, `SignaturePad.tsx`, `SignDialog.tsx`, `index.ts`, `client.ts`. Modify `src/app/e/[slug]/(portal)/a/[token]/layout.tsx`, `.../page.tsx`, `src/features/language/en.ts`, `ms.ts`.

**Produces:** `GET /api/prize/[token]/state` → `{ now, status, prize, image, collectedAt }` (404 when no prize; rate limit `prize:{token}` 240/min); `signAsWinnerAction(token, pngDataUrl)`; `<SignaturePad onChange(dataUrl|null)>`; `<SignDialog name prize at onConfirm>`.

- [ ] Layout renders `<PrizeWatch>` (holds the poll, opens `SignDialog` when status turns "waiting") when `prizeFor` returns an uncollected row; home renders `<PrizeBanner>` above `BadgeCard` for any prize row.
- [ ] Action validates: token → active attendee, status "waiting", data URL is `data:image/png;base64,`, ≤ 200 KB decoded.
- [ ] Commit.

### Task 3: Prize counter

**Files:** Create `src/lib/scan-auth.ts` (moved `authorise`), `src/features/redemption/counter-actions.ts`, `PrizeCounter.tsx`, `src/app/crew/[token]/prizes/page.tsx`, `src/app/scan/[eventId]/prizes/page.tsx`. Modify `src/app/scan/[eventId]/actions.ts` (import authorise), crew + scan pages (link "Prize counter").

**Produces:** `scanPrizeAction(eventId, scanned, staffName, crewToken?) → CounterResult`, `counterStatusAction(eventId, winnerId, crewToken?)`, `signAtCounterAction(eventId, winnerId, staffName, pngDataUrl, crewToken?)`. `CounterResult = { kind: "none"|"waiting"|"collected"|"error", name?, prize?, image?, winnerId?, collectedAt?, collectedBy?, message? }`.

- [ ] Counter asks "Your name" once (localStorage `prize-counter-name`), camera via html5-qrcode as `Scanner.tsx` starts it, polls status every 2 s while waiting, "Sign on this device instead".
- [ ] Commit.

### Task 4: Guards + export

**Files:** Modify `src/features/games/db.ts` (`voidWinner` adds `.is("collected_at", null)`), `src/app/host/[token]/actions.ts` (redraw refuses when voidWinner returns false), `src/app/admin/events/[id]/games/actions.ts` (`resetDrawAction` refuses when `collectedCount > 0`), `src/features/games/winners-export.ts` + `src/app/admin/events/[id]/export/winners.xlsx/route.ts` (Collected at, Handed over by, Signature image).

- [ ] Extend existing export test if present; commit.

### Task 5: Verify

- [ ] `npx tsc --noEmit`, `npm test`, `npm run lint` on changed files.
- [ ] Apply 0145 (user's OK), browser check on a non-ecphub event: banner → counter scan → phone dialog → sign → counter green → export.
