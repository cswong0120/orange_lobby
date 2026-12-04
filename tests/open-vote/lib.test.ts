import { describe, expect, it } from "vitest";
import { openVoteBlocker, tally } from "@/features/open-vote/lib";
import type { RegistrationQuestion } from "@/lib/types";

const pick: RegistrationQuestion = { key: "male", label: "Best Dressed Male", type: "select", required: true, options: ["A", "B", "C"] };
const note: RegistrationQuestion = { key: "why", label: "Why?", type: "text", required: false };
const upload: RegistrationQuestion = { key: "photo", label: "Photo", type: "file", required: true };

describe("openVoteBlocker (D1059)", () => {
  it("allows choice and text questions", () => expect(openVoteBlocker([pick, note])).toBeNull());
  it("refuses a file question: no anonymous uploads", () => expect(openVoteBlocker([pick, upload])).toMatch(/file upload/));
  it("refuses an activity with no questions", () => expect(openVoteBlocker([])).toMatch(/question/));
});

describe("tally (D1059)", () => {
  it("counts each choice, most votes first, ties in the choices' order", () => {
    const t = tally([pick, note], [{ male: "B" }, { male: "C" }, { male: "B" }, { male: "A" }, { male: "C", why: "x" }]);
    expect(t).toEqual([{ key: "male", label: "Best Dressed Male", total: 5, rows: [{ option: "B", count: 2 }, { option: "C", count: 2 }, { option: "A", count: 1 }] }]);
  });
  it("counts a vote for a renamed choice in the total only", () => {
    const [q] = tally([pick], [{ male: "Old name" }, { male: "A" }, { male: "" }]);
    expect(q.total).toBe(2);
    expect(q.rows).toEqual([{ option: "A", count: 1 }, { option: "B", count: 0 }, { option: "C", count: 0 }]);
  });
});
