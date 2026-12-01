export type MockOption = { number: number; text: string };

export type MockItem = {
  number: number;
  prompt: string;
  options: MockOption[];
  answer?: number;
  image?: string;
  spoken?: string;
  passage?: string;
  sourcePage?: number;
};

export type MockPassage = {
  label?: string | null;
  text?: string;
  lead?: string;
  image?: string;
  questionNumbers?: number[];
};

export type MockMondai = {
  number: number;
  instruction: string;
  kind: string;
  items: MockItem[];
  passages?: MockPassage[];
  image?: string;
};

export type MockPart = {
  id: string;
  title: string;
  mondai: MockMondai[];
};

export type MockSection = {
  id: string;
  title: string;
  minutes: number;
  parts: MockPart[];
};

export type MockExam = {
  id: string;
  level: string;
  session: string;
  title: string;
  note: string;
  audio: { file: string; note: string };
  sections: MockSection[];
};

/** The parts of an exam that scoring reads. A full MockExam fits this shape. */
export type ScorableExam = {
  sections: {
    id: string;
    title: string;
    parts: {
      id: string;
      title: string;
      mondai: {
        number: number;
        items: { number: number; answer?: number }[];
      }[];
    }[];
  }[];
};

/** `2024-12` → `2024`. Returns null when the session is not a year and month. */
export function yearFromSession(session: string): string | null {
  return /^(\d{4})-\d{2}$/.exec(session)?.[1] ?? null;
}

/** What the catalog needs per exam, without question text. */
export type MockExamSummary = {
  id: string;
  title: string;
  level: string;
  /** Calendar year of the sitting, from `session` (`2024-12` → `2024`). */
  year: string;
  questionCount: number;
  minutes: number[];
  scoring: ScorableExam;
};

export function questionCount(exam: ScorableExam) {
  return exam.sections.reduce(
    (sum, section) =>
      sum +
      section.parts.reduce(
        (partSum, part) =>
          partSum +
          part.mondai.reduce((count, mondai) => count + mondai.items.length, 0),
        0,
      ),
    0,
  );
}

/** Strip an exam down to ids, titles, and answers. */
export function toScoringShape(exam: ScorableExam): ScorableExam {
  return {
    sections: exam.sections.map((section) => ({
      id: section.id,
      title: section.title,
      parts: section.parts.map((part) => ({
        id: part.id,
        title: part.title,
        mondai: part.mondai.map((mondai) => ({
          number: mondai.number,
          items: mondai.items.map((item) =>
            item.answer == null
              ? { number: item.number }
              : { number: item.number, answer: item.answer },
          ),
        })),
      })),
    })),
  };
}

export function examAsset(examId: string, path?: string | null) {
  if (!path) return null;
  return `/exams/${examId}/${path.replace(/\.png$/, ".webp")}`;
}

const DEFAULT_S3_PUBLIC_URL = "https://s3-kotobamichi.012140.xyz/kotobamichi";

export function s3PublicBase() {
  const runtime =
    typeof window !== "undefined"
      ? window.__ENV__?.NEXT_PUBLIC_S3_PUBLIC_URL
      : undefined;
  const fromEnv = process.env.NEXT_PUBLIC_S3_PUBLIC_URL;
  return (runtime || fromEnv || DEFAULT_S3_PUBLIC_URL).replace(/\/+$/, "");
}

export function listeningAudioUrl(examId: string) {
  return `${s3PublicBase()}/exams/${examId}/listening.mp3`;
}

export function answerKey(
  sectionId: string,
  partId: string,
  mondai: number,
  item: number,
) {
  return `${sectionId}:${partId}:${mondai}:${item}`;
}

export type SavedAttempt = {
  /** The open section, or -1 while on the section menu. */
  sectionIndex: number;
  sectionStartedAt: number;
  answers: Record<string, number>;
  /** Sections already closed. Saves from before sections could be taken in any order have none. */
  completedSections?: string[];
  finished: boolean;
  /** When the sitting finished in this tab. Missing on unfinished sittings and older saves. */
  finishedAt?: number | null;
  /** Missing on saves from before practice mode; those sittings are strict. */
  mode?: string;
  /** When a practice clock was paused, or null while it runs. */
  pausedAt?: number | null;
};

const storageKey = (examId: string) => `kotobamichi-mock:${examId}`;

export function loadAttempt(examId: string): SavedAttempt | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(storageKey(examId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedAttempt;
  } catch {
    return null;
  }
}

export function saveAttempt(examId: string, attempt: SavedAttempt) {
  sessionStorage.setItem(storageKey(examId), JSON.stringify(attempt));
}

export function clearAttempt(examId: string) {
  sessionStorage.removeItem(storageKey(examId));
}

export function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export const SECTION_POINTS = 60;
export const PASS_SECTION = 19;
export const PASS_TOTAL = 95;

/** N2's two clocks are 120 altogether, so the practice line is half of that. N3 stays 95. */
export function practicePassTotal(exam: { sections: { id: string }[] }) {
  return exam.sections.some((section) => section.id === "language-reading")
    ? 60
    : PASS_TOTAL;
}

export function paperPoints(sectionCount: number) {
  return sectionCount * SECTION_POINTS;
}

export type SectionScore = {
  id: string;
  title: string;
  correct: number;
  total: number;
};

export function formatPoints(value: number) {
  return (Math.round(value * 10) / 10).toFixed(1);
}

/** Same bands the score report prints for vocabulary and grammar. */
export function responseBand(correct: number, total: number) {
  if (total <= 0) return "C";
  const ratio = correct / total;
  if (ratio >= 0.67) return "A";
  if (ratio >= 0.34) return "B";
  return "C";
}

export type MondaiScore = {
  sectionId: string;
  sectionTitle: string;
  partTitle: string;
  mondai: number;
  correct: number;
  total: number;
  share: number;
  earned: number;
};

export function scoreByMondai(
  exam: ScorableExam,
  answers: Record<string, number>,
): MondaiScore[] {
  const rows: MondaiScore[] = [];
  for (const section of exam.sections) {
    for (const part of section.parts) {
      for (const mondai of part.mondai) {
        let correct = 0;
        for (const item of mondai.items) {
          const chosen =
            answers[answerKey(section.id, part.id, mondai.number, item.number)];
          if (chosen != null && chosen === item.answer) correct += 1;
        }
        rows.push({
          sectionId: section.id,
          sectionTitle: section.title,
          partTitle: part.title,
          mondai: mondai.number,
          correct,
          total: mondai.items.length,
          share: 0,
          earned: 0,
        });
      }
    }
  }

  const parts = new Map<string, Map<string, MondaiScore[]>>();
  for (const row of rows) {
    const sectionParts =
      parts.get(row.sectionId) ?? new Map<string, MondaiScore[]>();
    const partRows = sectionParts.get(row.partTitle) ?? [];
    partRows.push(row);
    sectionParts.set(row.partTitle, partRows);
    parts.set(row.sectionId, sectionParts);
  }
  for (const sectionParts of parts.values()) {
    const partShare = SECTION_POINTS / sectionParts.size;
    for (const partRows of sectionParts.values()) {
      const mondaiShare = partShare / partRows.length;
      for (const row of partRows) {
        row.share = mondaiShare;
        row.earned =
          row.total > 0 ? (row.correct / row.total) * mondaiShare : 0;
      }
    }
  }
  return rows;
}

export function pointsForSection(rows: MondaiScore[], sectionId: string) {
  return rows
    .filter((row) => row.sectionId === sectionId)
    .reduce((sum, row) => sum + row.earned, 0);
}

export function scoreExam(
  exam: ScorableExam,
  answers: Record<string, number>,
): SectionScore[] {
  return exam.sections.map((section) => {
    const score: SectionScore = {
      id: section.id,
      title: section.title,
      correct: 0,
      total: 0,
    };
    for (const part of section.parts) {
      for (const mondai of part.mondai) {
        for (const item of mondai.items) {
          score.total += 1;
          const chosen =
            answers[answerKey(section.id, part.id, mondai.number, item.number)];
          if (chosen != null && chosen === item.answer) score.correct += 1;
        }
      }
    }
    return score;
  });
}
