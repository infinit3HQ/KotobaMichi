import { describe, expect, it } from "vitest";
import { passageImageAlt, plainExamText, questionImageAlt } from "./mock-alt";

describe("plainExamText", () => {
  it("drops ruby readings and tags and marks blanks", () => {
    expect(plainExamText("<ruby>漢字<rt>かんじ</rt></ruby>を<u>読む</u><blank/>")).toBe("漢字を読む＿");
    expect(plainExamText("  a\n\n b  ")).toBe("a b");
  });
});

describe("questionImageAlt", () => {
  it("uses the prompt when there is one, else a numbered fallback", () => {
    expect(questionImageAlt(3, "どれですか")).toBe("Question 3 picture: どれですか");
    expect(questionImageAlt(4, "")).toBe("Question 4 picture");
  });

  it("clips long prompts", () => {
    const alt = questionImageAlt(1, "あ".repeat(500));
    expect(alt.length).toBeLessThanOrEqual(140);
    expect(alt.endsWith("…")).toBe(true);
  });

  it("does not split a surrogate pair at the cut", () => {
    // "Question 1 picture: " is 20 units, so 118 more puts a high surrogate at index 138, the last kept.
    const alt = questionImageAlt(1, `${"a".repeat(118)}${"𠮷".repeat(20)}`);
    expect(alt.length).toBeLessThanOrEqual(140);
    expect(alt.endsWith("…")).toBe(true);
    const body = alt.slice(0, -1);
    expect(body.endsWith("a")).toBe(true);
    expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(body)).toBe(false);
  });
});

describe("passageImageAlt", () => {
  it("points to the text when it follows", () => {
    expect(passageImageAlt("A", true)).toBe("Passage A, as printed. The text follows.");
    expect(passageImageAlt(null, false)).toBe("Reading passage, as printed");
  });
});
