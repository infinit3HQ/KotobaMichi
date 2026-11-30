import { describe, expect, it } from "vitest";
import { flashcardKeyAction, type FlashcardKeyInput } from "./flashcard-keys";

const key = (overrides: Partial<FlashcardKeyInput>): FlashcardKeyInput => ({
  key: "",
  code: "",
  repeat: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...overrides,
});

const body = { tagName: "BODY" };

describe("flashcardKeyAction", () => {
  it("grades with 1-4 only once the card is flipped", () => {
    expect(flashcardKeyAction(key({ key: "1", code: "Digit1" }), body, false)).toBeNull();
    expect(flashcardKeyAction(key({ key: "1", code: "Digit1" }), body, true)).toEqual({ type: "grade", index: 0 });
    expect(flashcardKeyAction(key({ key: "4", code: "Digit4" }), body, true)).toEqual({ type: "grade", index: 3 });
  });

  it("ignores held-down repeats", () => {
    expect(flashcardKeyAction(key({ key: "3", repeat: true }), body, true)).toBeNull();
    expect(flashcardKeyAction(key({ key: "ArrowRight", code: "ArrowRight", repeat: true }), body, false)).toBeNull();
  });

  it("leaves Ctrl, Cmd and Alt shortcuts to the browser", () => {
    expect(flashcardKeyAction(key({ key: "r", code: "KeyR", metaKey: true }), body, false)).toBeNull();
    expect(flashcardKeyAction(key({ key: "r", code: "KeyR", ctrlKey: true }), body, false)).toBeNull();
    expect(flashcardKeyAction(key({ key: "2", altKey: true }), body, true)).toBeNull();
  });

  it("ignores keys typed into fields", () => {
    expect(flashcardKeyAction(key({ key: "1" }), { tagName: "INPUT" }, true)).toBeNull();
    expect(flashcardKeyAction(key({ key: " ", code: "Space" }), { tagName: "textarea" }, false)).toBeNull();
    expect(flashcardKeyAction(key({ key: "r" }), { tagName: "DIV", isContentEditable: true }, false)).toBeNull();
  });

  it("flips on Space unless a button or link has focus", () => {
    expect(flashcardKeyAction(key({ key: " ", code: "Space" }), body, false)).toEqual({ type: "flip" });
    expect(flashcardKeyAction(key({ key: " ", code: "Space" }), { tagName: "BUTTON" }, false)).toBeNull();
    expect(flashcardKeyAction(key({ key: " ", code: "Space" }), null, false)).toEqual({ type: "flip" });
  });

  it("moves with arrows and speaks with R", () => {
    expect(flashcardKeyAction(key({ code: "ArrowRight", key: "ArrowRight" }), body, false)).toEqual({ type: "next" });
    expect(flashcardKeyAction(key({ code: "ArrowLeft", key: "ArrowLeft" }), body, true)).toEqual({ type: "prev" });
    expect(flashcardKeyAction(key({ key: "R", code: "KeyR" }), body, false)).toEqual({ type: "speak" });
    expect(flashcardKeyAction(key({ key: "x", code: "KeyX" }), body, false)).toBeNull();
  });
});
