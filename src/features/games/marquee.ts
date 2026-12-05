/**
 * The marquee look for a slot or card-round draw (D1051), from thecohub's lucky draw: a slot
 * machine cabinet per winner, and gold-on-black cards. Per draw and off by default, so a draw
 * keeps its 3D look until the host turns this on. Set from the host console, where the machines'
 * size, spacing, position, the background's dimming and the frame preset are adjusted while
 * watching the LED. Stored as the draw config's `marquee` key; read tolerantly, so anything
 * missing or out of range is the default or the nearest limit and a stored row never fails.
 */
export const MARQUEE_FRAMES = ["classic", "gold", "chrome", "noir", "neon"] as const;
export type MarqueeFrame = (typeof MARQUEE_FRAMES)[number];

export const MARQUEE_FRAME_LABELS: Record<MarqueeFrame, string> = {
  classic: "Classic", gold: "Gold", chrome: "Chrome", noir: "Noir", neon: "Neon",
};

/**
 * `detail` is an attendee field key: when set, the reels show each person's full name with that field (a department,
 * say) under it, and the winner shows it too. Null keeps the short LED name. Only a field `ledDetailField` allows
 * is ever shown, whatever is stored.
 * `heading` false hides the game title and prize over the machines, for a background slide that has its own
 * (D1053). `hold` keeps a slot draw's winners on the machines instead of moving to the winners list (D1053).
 */
export type Marquee = {
  on: boolean; size: number; spacing: number; x: number; y: number; dim: number; frame: MarqueeFrame; detail: string | null;
  heading: boolean; hold: boolean;
};
type Measure = "size" | "spacing" | "x" | "y" | "dim";

export const MARQUEE_DEFAULT: Marquee = { on: false, size: 100, spacing: 28, x: 0, y: 0, dim: 0, frame: "classic", detail: null, heading: true, hold: false };

/** A field the LED may show under a name: never a name, email or phone number. */
export const ledDetailField = (f: { key: string; type: string }) =>
  f.type !== "phone" && !["name", "email", "phone", "nickname"].includes(f.key);

/** Size in % of the automatic fit, spacing in px, a move across and down in % of the LED, dimming in %. */
export const MARQUEE_LIMITS: Record<Measure, readonly [number, number]> = {
  size: [40, 160],
  spacing: [0, 160],
  x: [-45, 45],
  y: [-45, 45],
  dim: [0, 80],
};

export function readMarquee(raw: unknown): Marquee {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const read = (key: Measure) => {
    const value = input[key];
    if (typeof value !== "number" || !Number.isFinite(value)) return MARQUEE_DEFAULT[key];
    const [min, max] = MARQUEE_LIMITS[key];
    return Math.round(Math.min(max, Math.max(min, value)));
  };
  const frame = MARQUEE_FRAMES.find((f) => f === input.frame) ?? MARQUEE_DEFAULT.frame;
  const detail = typeof input.detail === "string" && /^[\w-]{1,64}$/.test(input.detail) ? input.detail : null;
  return {
    on: input.on === true, size: read("size"), spacing: read("spacing"), x: read("x"), y: read("y"), dim: read("dim"), frame, detail,
    heading: input.heading !== false, hold: input.hold === true,
  };
}

/** Whether the LED draws this draw in the marquee look: switched on, and a slot machine or card round. */
export const usesMarquee = (d: { format: string; marquee: Marquee } | null) =>
  !!d && d.marquee.on && (d.format === "slot" || d.format === "cards");

export const sameMarquee = (a: Marquee, b: Marquee) =>
  a.on === b.on && a.size === b.size && a.spacing === b.spacing && a.x === b.x && a.y === b.y && a.dim === b.dim && a.frame === b.frame && a.detail === b.detail &&
  a.heading === b.heading && a.hold === b.hold;

/**
 * Columns for `n` machines: up to three stack one per row (D1065, the user's layout), four sit two by two, then as
 * square as reads well on a wide screen (five is three over two).
 */
export const columnsFor = (n: number) => (n <= 3 ? 1 : n === 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5);

/** The widest a card can be for `n` cards of 5:7 to share a W × H box `gap` apart. Three or more always sit in two rows,
 *  the top one the longer by at most one, so the deck stays balanced as cards go (D1057). */
export function deckFit(n: number, W: number, H: number, gap: number): { width: number; cols: number } {
  const rows = n >= 3 ? 2 : 1;
  const cols = Math.max(1, Math.ceil(n / rows));
  const width = Math.min((W - (cols - 1) * gap) / cols, ((H - (rows - 1) * gap) / rows) * (5 / 7));
  return { width, cols };
}

/** The picked card trembles in the middle, gathering light, this long before it turns. */
export const TENSE_S = 3.2;
/** A card's reveal: lift, fly to the middle, tremble, turn; then a beat. Confetti and the fanfare wait for it. */
export const MARQUEE_FLIP_MS = (0.35 + 0.9 + TENSE_S + 0.7) * 1000;
/** After the reels land, they hold the winners this long before the winner card comes up. */
export const MARQUEE_HOLD_MS = 2200;
