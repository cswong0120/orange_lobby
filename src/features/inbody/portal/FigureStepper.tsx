"use client";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";

/**
 * D1034: a weigh-out figure, typed or nudged with − and +, from the Week 1 value when the box is
 * still empty. Posts as an ordinary answer under `name`; the server's number check still applies.
 */
export function FigureStepper({ id, name, required, defaultValue, unit, week1, decimals }: {
  id: string; name: string; required: boolean; defaultValue: string; unit: string; week1?: number; decimals?: number;
}) {
  const [value, setValue] = useState(defaultValue);
  const places = decimals ?? 1;
  const step = places === 0 ? 1 : 0.1;
  const nudge = (dir: 1 | -1) => {
    const from = value.trim() === "" ? week1 : Number(value);
    if (from === undefined || !Number.isFinite(from)) return;
    setValue(Math.max(from + dir * step, 0).toFixed(places));
  };
  const button = "grid size-9 shrink-0 place-items-center rounded-full bg-success-soft text-success-strong active:scale-95";
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => nudge(-1)} className={button} aria-label="Less"><Minus aria-hidden className="size-4" /></button>
      <div className="flex flex-1 items-baseline gap-1 border-b-2 border-success-strong pb-0.5">
        <input id={id} name={name} required={required} inputMode="decimal" autoComplete="off" value={value}
          placeholder={week1 !== undefined ? String(week1) : undefined} onChange={(e) => setValue(e.target.value)}
          className="w-full min-w-0 bg-transparent text-center text-lg font-extrabold tabular-nums outline-none placeholder:font-semibold placeholder:text-muted-foreground/60" />
        {unit && <span className="text-xs font-semibold text-muted-foreground">{unit}</span>}
      </div>
      <button type="button" onClick={() => nudge(1)} className={button} aria-label="More"><Plus aria-hidden className="size-4" /></button>
    </div>
  );
}
