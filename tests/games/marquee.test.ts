import { describe, expect, it } from "vitest";
import { parseConfig } from "@/features/games/config";
import { celebrationDelay } from "@/features/games/views";
import {
  columnsFor, deckFit, ledDetailField, MARQUEE_DEFAULT, MARQUEE_FLIP_MS, readMarquee, sameMarquee, usesMarquee,
} from "@/features/games/marquee";

describe("readMarquee (D1051)", () => {
  it("is off with the default layout when nothing is stored", () => {
    expect(readMarquee(undefined)).toEqual(MARQUEE_DEFAULT);
    expect(readMarquee(null)).toEqual(MARQUEE_DEFAULT);
    expect(readMarquee("marquee")).toEqual(MARQUEE_DEFAULT);
  });

  it("keeps a saved layout, rounded", () => {
    expect(readMarquee({ on: true, size: 120.4, spacing: 40, x: -10, y: 5, dim: 30, frame: "neon" }))
      .toEqual({ on: true, size: 120, spacing: 40, x: -10, y: 5, dim: 30, frame: "neon", detail: null, heading: true, hold: false });
  });

  it("clamps out-of-range numbers and reads bad values as the default", () => {
    const m = readMarquee({ on: "yes", size: 999, spacing: -5, x: Number.NaN, y: "10", dim: 100, frame: "rainbow" });
    expect(m).toEqual({ on: false, size: 160, spacing: 0, x: 0, y: 0, dim: 80, frame: "classic", detail: null, heading: true, hold: false });
  });

  it("compares every field", () => {
    expect(sameMarquee(MARQUEE_DEFAULT, { ...MARQUEE_DEFAULT })).toBe(true);
    expect(sameMarquee(MARQUEE_DEFAULT, { ...MARQUEE_DEFAULT, on: true })).toBe(false);
    expect(sameMarquee(MARQUEE_DEFAULT, { ...MARQUEE_DEFAULT, frame: "gold" })).toBe(false);
  });
});

describe("draw config's marquee key", () => {
  // The shape of a live card round stored before the key existed (uobih2's Grand Lucky Draw).
  const stored = {
    checkpoint_id: "4dc7936d-5877-4e5e-a775-5d8d93cccf06", exclude_categories: ["ECP"], format: "cards", spin_s: 6, rounds: 4,
    card_back: null, prizes: [{ name: "TV", quantity: 1, image: null }], background: { kind: "image", url: "https://x/bg.webp" },
  };

  it("reads a stored draw without it as off, and leaves the rest as it was", () => {
    const c = parseConfig("draw", stored)!;
    expect(c.marquee).toEqual(MARQUEE_DEFAULT);
    expect(c.format).toBe("cards");
    expect(c.exclude_categories).toEqual(["ECP"]);
    expect(c.background).toEqual(stored.background);
  });

  it("never fails the draw over a bad marquee value", () => {
    expect(parseConfig("draw", { ...stored, marquee: "broken" })?.marquee).toEqual(MARQUEE_DEFAULT);
    expect(parseConfig("draw", { ...stored, marquee: { on: true, frame: "gold" } })?.marquee).toEqual({ ...MARQUEE_DEFAULT, on: true, frame: "gold" });
  });
});

describe("usesMarquee", () => {
  const on = { ...MARQUEE_DEFAULT, on: true };
  it("is only a switched-on slot machine or card round", () => {
    expect(usesMarquee({ format: "slot", marquee: on })).toBe(true);
    expect(usesMarquee({ format: "cards", marquee: on })).toBe(true);
    expect(usesMarquee({ format: "wheel", marquee: on })).toBe(false);
    expect(usesMarquee({ format: "mosaic", marquee: on })).toBe(false);
    expect(usesMarquee({ format: "slot", marquee: MARQUEE_DEFAULT })).toBe(false);
    expect(usesMarquee(null)).toBe(false);
  });
});

describe("marquee layout", () => {
  it("stacks up to three machines one per row, four two by two, then squares them up", () => {
    expect([1, 2, 3, 4, 5, 9, 10, 16, 17].map(columnsFor)).toEqual([1, 1, 1, 2, 3, 3, 4, 4, 5]);
  });

  it("fits cards of 5:7 into the box, three or more in two balanced rows", () => {
    const one = deckFit(1, 1000, 700, 20);
    expect(one).toEqual({ width: 500, cols: 1 });
    const ten = deckFit(10, 1766, 648, 24);
    const rows = Math.ceil(10 / ten.cols);
    expect(ten.cols * ten.width + (ten.cols - 1) * 24).toBeLessThanOrEqual(1766 + 1e-6);
    expect(rows * (ten.width * 7) / 5 + (rows - 1) * 24).toBeLessThanOrEqual(648 + 1e-6);
    expect(ten.cols).toBe(5);
    expect([2, 3, 7, 8, 9].map((n) => deckFit(n, 1766, 648, 24).cols)).toEqual([2, 2, 4, 4, 5]);
  });
});

describe("celebrationDelay in the marquee look", () => {
  it("waits for the trembling card to turn", () => {
    expect(celebrationDelay("draw_card_reveal", true)).toBe(MARQUEE_FLIP_MS);
    expect(celebrationDelay("draw_card_reveal")).toBe(2000);
    expect(celebrationDelay("draw_reveal", true)).toBe(0);
  });
});

describe("the line under each name (D1051)", () => {
  it("keeps a field key, and reads anything else as none", () => {
    expect(readMarquee({ detail: "department" }).detail).toBe("department");
    expect(readMarquee({}).detail).toBeNull();
    expect(readMarquee({ detail: "" }).detail).toBeNull();
    expect(readMarquee({ detail: 7 }).detail).toBeNull();
    expect(readMarquee({ detail: "a b" }).detail).toBeNull();
    expect(readMarquee({ detail: "x".repeat(65) }).detail).toBeNull();
  });
  it("counts in comparing two looks", () => {
    expect(sameMarquee(MARQUEE_DEFAULT, { ...MARQUEE_DEFAULT, detail: "department" })).toBe(false);
  });
  it("never offers a name, email or phone number for the LED", () => {
    expect(ledDetailField({ key: "department", type: "select" })).toBe(true);
    expect(ledDetailField({ key: "name", type: "text" })).toBe(false);
    expect(ledDetailField({ key: "email", type: "text" })).toBe(false);
    expect(ledDetailField({ key: "phone", type: "phone" })).toBe(false);
    expect(ledDetailField({ key: "mobile", type: "phone" })).toBe(false);
  });
});

describe("title and winners switches (D1053)", () => {
  it("shows the heading and moves on to the winners list unless switched", () => {
    expect(readMarquee({})).toMatchObject({ heading: true, hold: false });
    expect(readMarquee({ heading: false, hold: true })).toMatchObject({ heading: false, hold: true });
    // Only a real false hides the heading, only a real true holds: a stored row with junk keeps today's look.
    expect(readMarquee({ heading: "no", hold: "yes" })).toMatchObject({ heading: true, hold: false });
  });
  it("count in comparing two looks", () => {
    expect(sameMarquee(MARQUEE_DEFAULT, { ...MARQUEE_DEFAULT, heading: false })).toBe(false);
    expect(sameMarquee(MARQUEE_DEFAULT, { ...MARQUEE_DEFAULT, hold: true })).toBe(false);
  });
});
