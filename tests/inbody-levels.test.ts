import { describe, expect, it } from "vitest";
import { isWeighOut, levelFrom, levelQuestions, rankLevel, result, resultText, type Baseline, type Level } from "@/features/inbody/levels";
import type { RegistrationQuestion } from "@/lib/types";

const base = (level: Level, o: Partial<Baseline> = {}): Baseline =>
  ({ attendee_id: "a", level, weight: null, smm: null, bfm: null, bmi: null, pbf: null, visceral: null, score: null, ...o });

describe("result (D1031, the scoring slide's examples)", () => {
  it("level 1: weight lost as a % of Week 1", () => {
    expect(result(base(1, { weight: 80 }), { inbody_weight: "76" })).toBe(5);
  });
  it("level 2: visceral fat level dropped", () => {
    expect(result(base(2, { visceral: 12 }), { inbody_visceral: "10" })).toBe(16.67);
  });
  it("level 3: percent body fat dropped, relative to Week 1", () => {
    expect(result(base(3, { pbf: 32 }), { inbody_pbf: "28.5" })).toBe(10.94);
  });
  it("level 4: muscle gained (weigh-out minus Week 1)", () => {
    expect(result(base(4, { smm: 48 }), { inbody_smm: "48.8" })).toBe(1.67);
  });
  it("level 5: fat loss % plus muscle gain %, each rounded first so the parts add up", () => {
    expect(result(base(5, { pbf: 25.7, smm: 30.7 }), { inbody_pbf: "24.1", inbody_smm: "31.2" })).toBe(7.86);
  });
  it("level 6: InBody score rise", () => {
    expect(result(base(6, { score: 68 }), { inbody_score: "80" })).toBe(17.65);
  });
  it("going the wrong way is a negative score, not a disqualification (D1032)", () => {
    expect(result(base(3, { pbf: 29 }), { inbody_pbf: "29.8" })).toBe(-2.76);
    expect(result(base(5, { pbf: 30, smm: 20 }), { inbody_pbf: "31.5", inbody_smm: "20.2" })).toBe(-4);
  });
  it("is null until every scored figure is in", () => {
    expect(result(base(5, { pbf: 25.7, smm: 30.7 }), { inbody_pbf: "24.1" })).toBeNull();
    expect(result(base(1, { weight: 70 }), { inbody_weight: "" })).toBeNull();
    expect(result(base(6, { score: null }), { inbody_score: "70" })).toBeNull();
  });
});

describe("resultText", () => {
  it("signs and units", () => {
    expect(resultText(7.856, 5)).toBe("+7.86 pts");
    expect(resultText(-1.44, 3)).toBe("−1.44%");
    expect(resultText(0, 1)).toBe("0.00%");
  });
});

describe("levelQuestions", () => {
  const q = (key: string, type: RegistrationQuestion["type"] = "number"): RegistrationQuestion => ({ key, label: key, type, required: false });
  const questions = [q("inbody_weight"), q("inbody_visceral"), q("inbody_pbf"), q("inbody_smm"), q("inbody_score"), q("sheet", "file")];
  it("keeps the level's figures, required, with Week 1 in the description, plus non-figure questions", () => {
    const got = levelQuestions(questions, base(5, { pbf: 25.7, smm: 30.7 }));
    expect(got.map((x) => [x.key, x.required, x.description])).toEqual([
      ["inbody_pbf", true, "Week 1: 25.7%"], ["inbody_smm", true, "Week 1: 30.7 kg"], ["sheet", false, undefined],
    ]);
  });
  it("marks an activity a weigh-out by its figure keys only", () => {
    expect(isWeighOut({ questions })).toBe(true);
    expect(isWeighOut({ questions: [q("weight"), q("inbody_other")] })).toBe(false);
  });
});

describe("levelFrom", () => {
  it("reads the level number from the sheet's wording", () => {
    expect(levelFrom("LEVEL 3: Fat Mass Loss | Highest % reduction in body fat")).toBe(3);
    expect(levelFrom("LEVEL 4: Muscle Gain | Maximun skeletal muscle gains")).toBe(4);
    expect(levelFrom("Muscle Gain")).toBeNull();
  });
});

describe("rankLevel (D1036)", () => {
  it("ranks sent results highest first, ties share a place, the rest follow unranked", () => {
    const b = (id: string, weight: number): Baseline => ({ ...base(1, { weight }), attendee_id: id });
    const answers = new Map([["a", { inbody_weight: "95" }], ["b", { inbody_weight: "90" }], ["c", { inbody_weight: "90" }], ["d", { inbody_weight: "101" }]]);
    const got = rankLevel(1, [b("a", 100), b("b", 100), b("c", 100), b("d", 100), b("e", 100), { ...base(2, { visceral: 9 }), attendee_id: "f" }], answers);
    expect(got.map((r) => [r.baseline.attendee_id, r.rank, r.score])).toEqual([["b", 1, 10], ["c", 1, 10], ["a", 3, 5], ["d", 4, -1], ["e", null, null]]);
  });
});
