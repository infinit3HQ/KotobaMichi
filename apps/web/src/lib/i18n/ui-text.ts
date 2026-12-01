import sinhala from "./ui-si.json";
import type { Locale } from "./dictionary";

export type UiText = (message: string, ...values: (string | number)[]) => string;

export function uiText(locale: Locale, message: string, ...values: (string | number)[]) {
  const format = locale === "si" && Object.hasOwn(sinhala, message)
    ? sinhala[message as keyof typeof sinhala]
    : message;
  return values.length ? format.replace(/\{(\d+)\}/g, (token, index) => String(values[Number(index)] ?? token)) : format;
}
