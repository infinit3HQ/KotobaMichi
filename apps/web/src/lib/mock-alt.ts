// Alt text for exam figures, built from the exam's own marked-up text.

const MAX_ALT = 140;

/** Exam markup as plain text: ruby readings and tags dropped, blanks shown as an underscore. */
export function plainExamText(text: string) {
  return text
    .replace(/<rt>[\s\S]*?<\/rt>/g, "")
    .replace(/<(?:blank|slot)\/>/g, "＿")
    .replace(/<star\/>/g, "★")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isHighSurrogate(code: number) {
  return code >= 0xd800 && code <= 0xdbff;
}

function clip(text: string) {
  if (text.length <= MAX_ALT) return text;
  let end = MAX_ALT - 1;
  // Never split a surrogate pair (an emoji or rare kanji), which would leave a broken character.
  if (isHighSurrogate(text.charCodeAt(end - 1))) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}

export function questionImageAlt(number: number, prompt: string) {
  const text = plainExamText(prompt);
  return text ? clip(`Question ${number} picture: ${text}`) : `Question ${number} picture`;
}

export function mondaiImageAlt(number: number) {
  return `Picture for 問題${number}`;
}

/** When the passage text is also on the page (for screen readers), the alt points to it instead of repeating it. */
export function passageImageAlt(label: string | null | undefined, hasText: boolean) {
  const name = label ? `Passage ${plainExamText(label)}` : "Reading passage";
  return hasText ? `${name}, as printed. The text follows.` : `${name}, as printed`;
}
