import { describe, expect, it } from "vitest";
import { buildWinnersWorkbook, winnerSheetRows } from "@/features/games/winners-export";
import type { WinnerRow } from "@/features/games/draw";
import type { Attendee } from "@/lib/types";

type Person = Pick<Attendee, "name" | "email" | "category" | "extra">;

const w = (attendee_id: string, prize_no: number, isVoid = false): WinnerRow =>
  ({ id: attendee_id, event_id: "e1", game_id: "g1", prize_no, attendee_id, drawn_at: "2026-10-01T02:00:00Z", void: isVoid });

describe("winnerSheetRows (D283)", () => {
  const people = new Map<string, Person>([
    ["a1", { name: "Priya Ramasamy", email: "p@x.test", category: "Staff", extra: { company: "Ecopia", nickname: "Pri" } }],
    ["a2", { name: "Tan Mei Ling", email: null, category: null, extra: {} }],
  ]);
  it("has a header and one row per winner, with the prize name and whether they collected", () => {
    const rows = winnerSheetRows([{ name: "Voucher", quantity: 2, image: null }, { name: "iPad", quantity: 1, image: null }], [w("a1", 1), w("a2", 0, true)], people);
    expect(rows[0]).toEqual(["Prize", "Card", "Name", "Company", "Category", "Email", "Drawn at", "Status", "Collected at", "Handed over by", "Signed on", "Signature"]);
    expect(rows[1]).toEqual(["iPad", "", "Priya Ramasamy", "Ecopia", "Staff", "p@x.test", "2026-10-01 10:00", "Won", "Not collected", "", "", ""]);
    expect(rows[2]).toEqual(["Voucher", "", "Tan Mei Ling", "", "", "", "2026-10-01 10:00", "Not here — redrawn", "", "", "", ""]);
  });
  it("shows a card round's card, and a participant who never picked (D322)", () => {
    const picked: WinnerRow = { ...w("a1", 1), card_no: 3 };
    const pending: WinnerRow = { ...w("a2", 0), prize_no: null, card_no: null };
    const rows = winnerSheetRows([{ name: "Voucher", quantity: 2, image: null }, { name: "iPad", quantity: 1, image: null }], [picked, pending], people);
    expect(rows[1].slice(0, 2)).toEqual(["iPad", "3"]);
    expect(rows[2].slice(0, 2)).toEqual(["No card picked", ""]);
  });
  it("keeps a winner whose attendee was later deleted", () => {
    expect(winnerSheetRows([{ name: "Voucher", quantity: 1, image: null }], [w("gone", 0)], people)[1][2]).toBe("(removed attendee)");
  });
  it("carries the event's chosen export columns after Email, blank for a removed attendee", () => {
    const rows = winnerSheetRows([{ name: "Voucher", quantity: 2, image: null }], [w("a1", 0), w("gone", 0)], people, [{ key: "nickname", label: "Nickname" }]);
    expect(rows[0]).toEqual(["Prize", "Card", "Name", "Company", "Category", "Email", "Nickname", "Drawn at", "Status", "Collected at", "Handed over by", "Signed on", "Signature"]);
    expect(rows[1]).toEqual(["Voucher", "", "Priya Ramasamy", "Ecopia", "Staff", "p@x.test", "Pri", "2026-10-01 10:00", "Won", "Not collected", "", "", ""]);
    expect(rows[2]).toEqual(["Voucher", "", "(removed attendee)", "", "", "", "", "2026-10-01 10:00", "Won", "Not collected", "", "", ""]);
  });
});

describe("prize collection columns (D1048)", () => {
  const people = new Map<string, Person>([["a1", { name: "Priya Ramasamy", email: "p@x.test", category: "Staff", extra: {} }]]);
  it("shows when, by whom and where a collected prize was signed for", () => {
    const row: WinnerRow = { ...w("a1", 0), collected_at: "2026-10-01T07:41:00Z", collected_by: "Aina", signed_on: "phone", signature_path: "x/1.png" };
    const rows = winnerSheetRows([{ name: "Voucher", quantity: 1, image: null }], [row], people);
    expect(rows[1].slice(-5)).toEqual(["Won", "2026-10-01 15:41", "Aina", "Phone", ""]);
  });
});

describe("buildWinnersWorkbook", () => {
  it("puts each signature image in its row's last column (D1048)", () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe a7356b0000000049454e44ae426082".replace(/ /g, ""), "hex");
    const wb = buildWinnersWorkbook("Draw", [["Prize", "Signature"], ["Voucher", ""], ["iPad", ""]], [png, null]);
    const images = wb.worksheets[0].getImages();
    expect(images).toHaveLength(1);
    expect(images[0].range.tl.nativeRow).toBe(1);
    expect(images[0].range.tl.nativeCol).toBe(1);
  });
  it("names the sheet after the draw, without the characters Excel refuses", () => {
    const wb = buildWinnersWorkbook("Draw 1/2: the big one", [["Prize"]]);
    expect(wb.worksheets[0].name).toBe("Draw 1-2- the big one");
  });
  it("falls back to Winners for a title with nothing left", () => {
    expect(buildWinnersWorkbook("  ", [["Prize"]]).worksheets[0].name).toBe("Winners");
  });
});
