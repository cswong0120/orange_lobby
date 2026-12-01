"use client";
import { useCallback, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Dict } from "@/features/language/client";
import { SignaturePad } from "./SignaturePad";

const STAMP = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * "I, <name>, received <prize>." with the date and a signature box (D1044, wording approved by
 * the user 2 Dec). The same dialog on the winner's phone and on the counter's "Sign on this
 * device instead". `onConfirm` resolves false when the server refused; the dialog stays open.
 */
export function SignDialog({ open, onOpenChange, name, prize, text, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; name: string; prize: string;
  text: Dict["prize"]; onConfirm: (png: string) => Promise<boolean>;
}) {
  const [png, setPng] = useState<string | null>(null);
  const [clearKey, setClearKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const onChange = useCallback((p: string | null) => setPng(p), []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{text.signTitle}</DialogTitle>
          <DialogDescription className="text-base text-foreground">{text.received(name, prize)}</DialogDescription>
          <p className="text-sm text-muted-foreground">{STAMP.format(new Date())}</p>
        </DialogHeader>
        <SignaturePad onChange={onChange} clearKey={clearKey} label={text.signHere} />
        {failed && <p role="alert" className="text-sm text-destructive">{text.failed}</p>}
        <DialogFooter className="flex-row justify-between">
          <Button variant="outline" onClick={() => setClearKey((k) => k + 1)} disabled={busy}>{text.clear}</Button>
          <Button
            disabled={!png || busy}
            onClick={async () => {
              if (!png) return;
              setBusy(true);
              setFailed(false);
              const ok = await onConfirm(png).catch(() => false);
              setBusy(false);
              if (!ok) setFailed(true);
            }}
          >
            {text.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
