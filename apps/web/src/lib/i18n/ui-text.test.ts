import { describe, expect, it } from "vitest";
import { uiText } from "./ui-text";
import { KANA_ROWS } from "@/data/kana";
import { SENTENCE_CATEGORIES } from "@/data/sentences";

describe("Sinhala interface text", () => {
  it("puts the total before the score in Sinhala", () => {
    expect(uiText("si", "{0} of {1}", 3, 5)).toBe("5න් 3");
    expect(uiText("en", "{0} of {1}", 3, 5)).toBe("3 of 5");
  });

  it("can label every kana row and sentence category", () => {
    const labels = [...KANA_ROWS.map((row) => row.name), ...SENTENCE_CATEGORIES];
    for (const label of labels) {
      expect(uiText("si", label)).toMatch(/\p{Script=Sinhala}/u);
      expect(uiText("en", label)).toBe(label);
    }
  });

  it("preserves user text and Japanese when no translation is registered", () => {
    expect(uiText("si", "私のクイズ")).toBe("私のクイズ");
    expect(uiText("si", "constructor")).toBe("constructor");
  });
});
