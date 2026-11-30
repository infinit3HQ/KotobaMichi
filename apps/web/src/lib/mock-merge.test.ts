import { describe, expect, it } from "vitest";
import { newerSitting, type SittingCopy } from "./mock-merge";

const copy = (overrides: Partial<SittingCopy> = {}): SittingCopy => ({
  finished: false,
  completedSections: [],
  sectionStartedAt: 1_000,
  answers: {},
  ...overrides,
});

describe("newerSitting", () => {
  it("takes whichever copy exists", () => {
    expect(newerSitting(null, null)).toBeNull();
    expect(newerSitting(null, copy())).toBe("remote");
    expect(newerSitting(copy(), null)).toBe("local");
  });

  it("never reverts a sitting finished here to running", () => {
    const local = copy({ finished: true, completedSections: ["language"] });
    const remote = copy({ completedSections: ["language", "reading"], sectionStartedAt: 9_000, answers: { a: 1, b: 2 } });
    expect(newerSitting(local, remote)).toBe("local");
  });

  it("prefers a finished remote over an unfinished local", () => {
    expect(newerSitting(copy({ answers: { a: 1 } }), copy({ finished: true }))).toBe("remote");
  });

  it("prefers the copy with more sections closed", () => {
    expect(newerSitting(copy({ completedSections: ["a"] }), copy({ completedSections: ["a", "b"] }))).toBe("remote");
    expect(
      newerSitting(copy({ completedSections: ["a", "b"] }), copy({ completedSections: ["a"], sectionStartedAt: 9_000 }))
    ).toBe("local");
  });

  it("then the later section start", () => {
    expect(newerSitting(copy({ sectionStartedAt: 2_000 }), copy({ sectionStartedAt: 3_000 }))).toBe("remote");
    expect(newerSitting(copy({ sectionStartedAt: 3_000 }), copy({ sectionStartedAt: 2_000, answers: { a: 1 } }))).toBe(
      "local"
    );
  });

  it("then more answers, and keeps this tab's copy on a full tie", () => {
    expect(newerSitting(copy({ answers: { a: 1 } }), copy({ answers: { a: 1, b: 2 } }))).toBe("remote");
    expect(newerSitting(copy({ answers: { a: 1, b: 2 } }), copy({ answers: { a: 3 } }))).toBe("local");
    expect(newerSitting(copy({ answers: { a: 1 } }), copy({ answers: { a: 2 } }))).toBe("local");
  });
});
