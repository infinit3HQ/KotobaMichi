/** Minutes left at which the exam timer is read out to screen readers. */
export const ANNOUNCE_AT_MINUTES = [1, 5, 10] as const;

/**
 * What the timer's live region holds for a given time left. The text only changes when a
 * threshold is crossed, so a screen reader speaks at 10, 5 and 1 minutes and stays quiet between.
 */
export function timeLeftAnnouncement(remainingMs: number) {
  const minutes = ANNOUNCE_AT_MINUTES.find((limit) => remainingMs <= limit * 60_000);
  if (minutes == null) return "";
  return minutes === 1 ? "1 minute left in this section" : `${minutes} minutes left in this section`;
}
