/**
 * One copy of a sitting: this tab's (sessionStorage) or the account's (API).
 * The API does not return an update time, so progress stands in for recency.
 */
export type SittingCopy = {
  finished: boolean;
  completedSections: readonly string[];
  sectionStartedAt: number;
  answers: Record<string, number>;
};

/**
 * Which copy to keep when this tab and the account both hold a sitting.
 * A finished copy always wins, so a sitting closed here never goes back to running.
 * Otherwise the copy further along wins: more sections closed, then the later section
 * start, then more answers. A full tie keeps this tab's copy, which is what the student sees.
 */
export function newerSitting(local: SittingCopy | null, remote: SittingCopy | null): "local" | "remote" | null {
  if (!local) return remote ? "remote" : null;
  if (!remote) return "local";
  if (local.finished) return "local";
  if (remote.finished) return "remote";

  const sections = remote.completedSections.length - local.completedSections.length;
  if (sections !== 0) return sections > 0 ? "remote" : "local";

  const started = (remote.sectionStartedAt || 0) - (local.sectionStartedAt || 0);
  if (started !== 0) return started > 0 ? "remote" : "local";

  const answered = Object.keys(remote.answers).length - Object.keys(local.answers).length;
  if (answered !== 0) return answered > 0 ? "remote" : "local";

  return "local";
}
