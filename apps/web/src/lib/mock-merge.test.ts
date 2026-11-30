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
    const local = copy({ finished: true, completedSections: ["language"], finishedAt: 10_000 });
    const remote = copy({ completedSections: ["language", "reading"], sectionStartedAt: 9_000, answers: { a: 1, b: 2 } });
    expect(newerSitting(local, remote)).toBe("local");
  });

  it("keeps a sitting finished here over an older open copy of it", () => {
    const local = copy({ finished: true, sectionStartedAt: 5_000, finishedAt: 8_000 });
    expect(newerSitting(local, copy({ sectionStartedAt: 5_000, answers: { a: 1, b: 2 } }))).toBe("local");
    expect(newerSitting(local, copy({ sectionStartedAt: 7_999 }))).toBe("local");
    expect(newerSitting(local, copy({ sectionStartedAt: 8_000 }))).toBe("local");
  });

  it("prefers an open remote sitting started after the one here finished", () => {
    const local = copy({ finished: true, completedSections: ["a", "b"], sectionStartedAt: 5_000, finishedAt: 8_000 });
    expect(newerSitting(local, copy({ sectionStartedAt: 9_000 }))).toBe("remote");
  });

  it("falls back to the last section start when the finished copy has no finish time", () => {
    const local = copy({ finished: true, sectionStartedAt: 5_000 });
    expect(newerSitting(local, copy({ sectionStartedAt: 5_000 }))).toBe("local");
    expect(newerSitting(local, copy({ sectionStartedAt: 6_000 }))).toBe("remote");
  });

  it("keeps the finished copy here when the remote one is finished too", () => {
    const local = copy({ finished: true, finishedAt: 8_000 });
    expect(newerSitting(local, copy({ finished: true, sectionStartedAt: 9_000 }))).toBe("local");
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
