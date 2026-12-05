"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { CameraOff, CircleCheck, CircleX, Gift, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeCameraError, type CameraProblem } from "@/lib/scan";
import { createWedgeReader } from "@/lib/wedge";
import { t } from "@/features/language/client";
import { counterStatusAction, pickPrizeAction, scanPrizeAction, searchPrizesAction, signAtCounterAction, type CounterResult, type PrizeHit } from "./counter-actions";
import { SignDialog } from "./SignDialog";
import { AwardGiver } from "./AwardGiver";
import { SCAN_TTL_MS } from "./status";

const NAME_KEY = "prize-counter-name";
// The staff name lives in localStorage, read as Scanner.tsx reads its mode: no setState in an effect.
const nameListeners = new Set<() => void>();
const readName = (): string | null => { try { return localStorage.getItem(NAME_KEY); } catch { return null; } };
const subscribeName = (fn: () => void) => { nameListeners.add(fn); return () => { nameListeners.delete(fn); }; };
const writeName = (n: string | null) => {
  try { if (n) localStorage.setItem(NAME_KEY, n); else localStorage.removeItem(NAME_KEY); } catch { /* private mode: asked again next time */ }
  nameListeners.forEach((fn) => fn());
};
const text = t("en").prize;

/**
 * The prize counter (D1047): staff scan a winner's badge (camera or hand scanner), see the prize,
 * and wait for the winner to sign on their phone - or have them sign here instead. The staff
 * name is asked once and kept on this device: it is the sheet's "Handed over by".
 */
export function PrizeCounter({ eventId, eventName, crewToken }: { eventId: string; eventName: string; crewToken?: string }) {
  const staffName = useSyncExternalStore(subscribeName, readName, () => null);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<CounterResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [signing, setSigning] = useState(false);
  // True once this screen watched the prize go from waiting to signed: "hand it over", not "already collected".
  const [fresh, setFresh] = useState(false);
  const [camera, setCamera] = useState<{ phase: "starting" | "ready" | "error"; problem?: CameraProblem }>({ phase: "starting" });
  const busyRef = useRef(false);
  const lastRef = useRef({ text: "", at: 0 });
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const scan = useCallback(async (scanned: string) => {
    const now = Date.now();
    if (!staffName || busyRef.current || (scanned === lastRef.current.text && now - lastRef.current.at < 3000)) return;
    lastRef.current = { text: scanned, at: now };
    busyRef.current = true; setBusy(true);
    try { setFresh(false); setResult(await scanPrizeAction(eventId, scanned, staffName, crewToken)); }
    catch { setResult({ kind: "error", message: "That didn't reach the server. Check the connection and scan again." }); }
    finally { busyRef.current = false; setBusy(false); }
  }, [eventId, crewToken, staffName]);

  // D1049: find a winner by name when there is no QR to scan (a flat phone).
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PrizeHit[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let stale = false;
    const id = setTimeout(async () => {
      const found = await searchPrizesAction(eventId, term, crewToken).catch(() => []);
      if (!stale) setHits(found);
    }, 250);
    return () => { stale = true; clearTimeout(id); };
  }, [q, eventId, crewToken]);
  const pick = async (h: PrizeHit) => {
    if (!staffName || busyRef.current) return;
    busyRef.current = true; setBusy(true); setQ(""); setHits([]);
    try { setFresh(false); setResult(await pickPrizeAction(eventId, h.winnerId, h.name, staffName, crewToken)); }
    catch { setResult({ kind: "error", message: "That didn't reach the server. Check the connection and try again." }); }
    finally { busyRef.current = false; setBusy(false); }
  };

  const startCamera = useCallback(() => {
    let cancelled = false;
    // Dynamic import: html5-qrcode touches `window` at load (as Scanner.tsx).
    import("html5-qrcode").then(({ Html5Qrcode }) => {
      if (cancelled) return;
      const s = scannerRef.current ?? new Html5Qrcode("prize-reader");
      scannerRef.current = s;
      s.start({ facingMode: "environment" }, { fps: 8, qrbox: 220 }, (v) => void scan(v), () => {})
        .then(() => { if (!cancelled) setCamera({ phase: "ready" }); })
        .catch((e) => { if (!cancelled) setCamera({ phase: "error", problem: describeCameraError(e) }); });
    });
    return () => { cancelled = true; };
  }, [scan]);

  useEffect(() => {
    if (!staffName) return;
    const cancel = startCamera();
    return () => {
      cancel();
      try { scannerRef.current?.stop().catch(() => {}); } catch { /* never started */ }
    };
  }, [staffName, startCamera]);

  // A hand scanner types into the page; listened for on the window, outside text boxes.
  useEffect(() => {
    if (!staffName) return;
    const reader = createWedgeReader();
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing || e.target instanceof HTMLInputElement) return;
      const scanned = reader.feed(e.key, e.timeStamp);
      if (scanned === null) return;
      e.preventDefault();
      void scan(scanned);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [staffName, scan]);

  // Waiting for the winner's phone: ask every 2 s until it is signed.
  const waitingId = result?.kind === "waiting" ? result.winnerId : null;
  const waitingName = result?.kind === "waiting" ? result.name : "";
  const waitingSince = result?.kind === "waiting" ? result.scannedAt ?? null : null;
  useEffect(() => {
    if (!waitingId) return;
    // The phone's sign box closes 10 minutes after the scan (D1043); stop waiting with it.
    const left = waitingSince ? Date.parse(waitingSince) + SCAN_TTL_MS - Date.now() : SCAN_TTL_MS;
    const expire = setTimeout(() => setResult({ kind: "error", message: "The sign box on their phone has closed after 10 minutes. Scan their QR again." }), Math.max(0, left));
    const id = setInterval(async () => {
      try {
        const next = await counterStatusAction(eventId, waitingId, waitingName, crewToken);
        if (next.kind !== "waiting") { setFresh(next.kind === "collected"); setResult(next); }
      } catch { /* next tick */ }
    }, 2000);
    return () => { clearInterval(id); clearTimeout(expire); };
  }, [eventId, crewToken, waitingId, waitingName, waitingSince]);

  const saveName = () => { const n = draft.trim(); if (n) writeName(n); };

  if (!staffName) {
    return (
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
        <Label htmlFor="staff-name">Your name</Label>
        <p className="text-sm text-muted-foreground">It goes on the client&rsquo;s record as the person who handed the prize over.</p>
        <Input id="staff-name" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={80} autoComplete="name" required />
        {/* Saved on this device at once, no server call, so no working state. Enter submits the form too. */}
        <Button type="button" className="h-11" onClick={saveName}>Start scanning</Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {eventName} · Handing over as <b className="text-foreground">{staffName}</b>{" "}
        <button type="button" className="underline" onClick={() => { writeName(null); setResult(null); }}>Change</button>
      </p>

      <div className="relative min-h-[240px] overflow-hidden rounded-2xl bg-foreground">
        <div id="prize-reader" />
        {camera.phase === "starting" && <p className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-background/70">Starting camera…</p>}
        {camera.phase === "error" && camera.problem && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-background">
            <CameraOff className="size-7 text-background/70" />
            <p className="text-lg font-extrabold">{camera.problem.title}</p>
            <p className="text-sm text-background/70">{camera.problem.hint}</p>
            <Button type="button" variant="secondary" className="mt-2 h-11 px-4" onClick={() => { setCamera({ phase: "starting" }); startCamera(); }}>Retry camera</Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="prize-search">No QR? Find the winner by name</Label>
        <Input id="prize-search" type="search" value={q} autoComplete="off" placeholder="Type at least 2 letters"
          onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length < 2) setHits([]); }} />
        {q.trim().length >= 2 && (
          <ul className="flex flex-col gap-1.5">
            {hits.length === 0 && <li className="text-sm text-muted-foreground">No winner by that name.</li>}
            {hits.map((h) => (
              <li key={h.winnerId}>
                <button type="button" onClick={() => void pick(h)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-border bg-card px-3.5 text-left hover:bg-muted">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-bold">{h.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{h.prize}{h.collected ? " · already collected" : ""}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AwardGiver eventId={eventId} staffName={staffName} crewToken={crewToken} onDone={(r) => { setFresh(r.kind === "collected"); setResult(r); }} />

      <div aria-live="polite">
        {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Looking up…</p>}
        {!busy && !result && <p className="text-sm text-muted-foreground">Scan a winner&rsquo;s QR to see their prize.</p>}
        {!busy && result && <Outcome result={result} fresh={fresh} onSignHere={() => setSigning(true)} onNext={() => setResult(null)} />}
      </div>

      {result?.kind === "waiting" && (
        <SignDialog
          open={signing}
          onOpenChange={setSigning}
          name={result.name}
          prize={result.prize}
          text={text}
          onConfirm={async (png) => {
            const next = await signAtCounterAction(eventId, result.winnerId, result.name, staffName, png, crewToken);
            if (next.kind === "error") return false;
            setFresh(next.kind === "collected");
            setResult(next);
            setSigning(false);
            return true;
          }}
        />
      )}
    </div>
  );
}

function Outcome({ result, fresh, onSignHere, onNext }: { result: CounterResult; fresh: boolean; onSignHere: () => void; onNext: () => void }) {
  if (result.kind === "error") {
    return <Card tone="bad" icon={<CircleX className="size-6" />} title="Can't look this up" body={result.message} onNext={onNext} />;
  }
  if (result.kind === "none") {
    return <Card tone="bad" icon={<CircleX className="size-6" />} title={`${result.name} has no prize`} body="They are not a standing winner of any draw in this event." onNext={onNext} />;
  }
  const picture = result.image
    // eslint-disable-next-line @next/next/no-img-element -- organiser upload of unknown size
    ? <img src={result.image} alt="" className="size-16 shrink-0 rounded-xl bg-white object-contain p-1" />
    : <Gift className="size-9 shrink-0" aria-hidden />;
  if (result.kind === "collected") {
    const how = result.signedOn === "counter" ? "signed at the counter" : "signed on their phone";
    return fresh
      ? <Card tone="good" icon={<CircleCheck className="size-6" />} title="Signed — hand it over" body={`${result.name} · ${result.prize} · ${how}.`} picture={picture} onNext={onNext} />
      : <Card tone="bad" icon={<CircleX className="size-6" />} title="Already collected"
          body={`${result.name} collected ${result.prize} on ${result.collectedAt}${result.collectedBy ? ` from ${result.collectedBy}` : ""}, ${how}. Don't hand it over again.`} picture={picture} onNext={onNext} />;
  }
  return (
    <Card tone="wait" icon={<Loader2 className="size-6 animate-spin" />} title="Waiting for signature…" body={`${result.name} won ${result.prize}. A sign box has opened on their phone.`} picture={picture} onNext={onNext}>
      <Button type="button" variant="outline" className="h-11" onClick={onSignHere}>Sign on this device instead</Button>
    </Card>
  );
}

function Card({ tone, icon, title, body, picture, onNext, children }: {
  tone: "good" | "bad" | "wait"; icon: React.ReactNode; title: string; body: string; picture?: React.ReactNode; onNext: () => void; children?: React.ReactNode;
}) {
  const colour = tone === "good" ? "border-success bg-success-soft" : tone === "bad" ? "border-destructive bg-destructive-soft" : "border-border bg-muted";
  return (
    <div className={`flex flex-col gap-3 rounded-2xl border-2 p-4 ${colour}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <b className="text-lg leading-tight">{title}</b>
          <p className="text-sm">{body}</p>
        </div>
        {picture}
      </div>
      <div className="flex flex-wrap gap-2">
        {children}
        <Button type="button" variant="ghost" className="h-11" onClick={onNext}>Scan next</Button>
      </div>
    </div>
  );
}
