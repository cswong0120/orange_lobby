"use client";
import { useEffect, useRef } from "react";

/**
 * A finger-drawn signature (D1046): dark ink on white, so the saved PNG reads the same in the
 * client's sheet whatever the portal's theme. `onChange` gets a PNG data URL after each stroke,
 * or null once cleared. `clearKey` changing wipes it. No library: pointer events on a canvas.
 */
export function SignaturePad({ onChange, clearKey, label }: { onChange: (png: string | null) => void; clearKey: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  // A tap with no movement draws nothing and must not count as a signature.
  const drew = useRef(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    c.width = c.clientWidth * scale;
    c.height = c.clientHeight * scale;
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.lineWidth = 2.5;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "#111";
    drew.current = false;
    onChange(null);
  }, [clearKey, onChange]);

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className="h-44 w-full touch-none rounded-lg border border-input bg-white"
      onPointerDown={(e) => { if (!e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); last.current = at(e); drew.current = false; }}
      onPointerMove={(e) => {
        const g = e.currentTarget.getContext("2d");
        if (!e.isPrimary || !last.current || !g) return;
        const p = at(e);
        g.beginPath();
        g.moveTo(last.current.x, last.current.y);
        g.lineTo(p.x, p.y);
        g.stroke();
        last.current = p;
        drew.current = true;
      }}
      onPointerUp={(e) => { if (!last.current) return; last.current = null; if (drew.current) onChange(e.currentTarget.toDataURL("image/png")); }}
      onPointerCancel={() => { last.current = null; }}
    />
  );
}
