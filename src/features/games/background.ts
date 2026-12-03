/**
 * What the LED shows behind a game (D297). No zod here: the play page and the LED reach this
 * module, so the schema lives in background-schema.ts, which only config.ts imports.
 */
export const BACKGROUND_KINDS = ["theme", "green", "image", "video"] as const;
export type BackgroundKind = (typeof BACKGROUND_KINDS)[number];
export type Background = { kind: BackgroundKind; url: string | null };

export const DEFAULT_BACKGROUND: Background = { kind: "theme", url: null };

/** Broadcast chroma green, for the AV team to key out (D299). */
export const CHROMA_GREEN = "#00B140";

/**
 * The background of the game on stage; Theme when nothing is on (the idle screen, D298). A preset the
 * host picked on the console (D1052) stands in front of the game's own, until they pick Default again.
 */
export function backgroundOf(game: { config: { background?: Background; led_background?: string | null } } | null): Background {
  if (game?.config.led_background) return { kind: "image", url: game.config.led_background };
  return game?.config.background ?? DEFAULT_BACKGROUND;
}

/** Most presets an event keeps (D1052): enough for a show's segments, few enough to tap through on a phone. */
export const MAX_LED_BACKGROUNDS = 24;

/** An event's LED background presets (D1052), in order; none before the column exists or when unset. */
export function ledBackgroundsOf(event: { led_backgrounds?: unknown }): string[] {
  const list = Array.isArray(event.led_backgrounds) ? event.led_backgrounds : [];
  return list.filter((u): u is string => typeof u === "string" && u.length > 0).slice(0, MAX_LED_BACKGROUNDS);
}

/** A stored `led_background`: an https URL, or none. Never fails, so a bad value can't take a game off the LED. */
export function readLedBackground(raw: unknown): string | null {
  return typeof raw === "string" && raw.length <= 2000 && raw.startsWith("https://") ? raw : null;
}

const CONFETTI = ["#F97316", "#FACC15", "#22C55E", "#3B82F6", "#EC4899"];

/** Confetti colours; no green in green mode, or the pieces would be keyed out (D299). */
export function confettiColours(green: boolean): string[] {
  return green ? CONFETTI.filter((c) => c !== "#22C55E") : CONFETTI;
}

export type BackgroundResult = { ok: true; background: Background } | { ok: false; error: string };

/**
 * The background the game editor saves (D300). `image` is the image URL after the save's upload
 * (a new upload, or the one already stored); `video` is the URL the browser uploaded a video to,
 * accepted only when `ours` says it is in our bucket.
 */
export function backgroundFromForm(kind: string, input: { image: string | null; video: string | null; ours: (url: string) => boolean }): BackgroundResult {
  if (kind === "theme" || kind === "green") return { ok: true, background: { kind, url: null } };
  if (kind === "image") {
    return input.image ? { ok: true, background: { kind, url: input.image } } : { ok: false, error: "Choose a background image, or pick another background." };
  }
  if (kind === "video") {
    if (!input.video) return { ok: false, error: "Upload a background video, or pick another background." };
    return input.ours(input.video) ? { ok: true, background: { kind, url: input.video } } : { ok: false, error: "That video was not uploaded here. Upload it again." };
  }
  return { ok: false, error: "Pick a background." };
}
