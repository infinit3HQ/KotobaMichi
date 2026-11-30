export type FlashcardKeyAction =
  | { type: "grade"; index: number }
  | { type: "flip" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "speak" };

export type FlashcardKeyInput = {
  key: string;
  code: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
};

/** The element that has focus, reduced to what the shortcuts care about. */
export type FlashcardFocus = { tagName?: string; isContentEditable?: boolean } | null | undefined;

const GRADE_KEYS = ["1", "2", "3", "4"];
const TEXT_ENTRY = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const PRESSABLE = new Set(["BUTTON", "A"]);

/**
 * Maps a keydown to a flashcard shortcut: Space flips, arrows move, R pronounces, 1-4 grade.
 * Ignores held-down repeats, browser and OS shortcuts (Ctrl, Cmd, Alt) and typing in a field.
 * Grading needs the answer side showing first.
 */
export function flashcardKeyAction(
  event: FlashcardKeyInput,
  focus: FlashcardFocus,
  flipped: boolean
): FlashcardKeyAction | null {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return null;
  const tag = focus?.tagName?.toUpperCase() ?? "";
  if (TEXT_ENTRY.has(tag) || focus?.isContentEditable) return null;

  const gradeIndex = GRADE_KEYS.indexOf(event.key);
  if (gradeIndex >= 0) return flipped ? { type: "grade", index: gradeIndex } : null;

  if (event.code === "Space") {
    // Space on a focused button or link presses that control instead.
    return PRESSABLE.has(tag) ? null : { type: "flip" };
  }
  if (event.code === "ArrowRight") return { type: "next" };
  if (event.code === "ArrowLeft") return { type: "prev" };
  if (event.key.toLowerCase() === "r") return { type: "speak" };
  return null;
}
