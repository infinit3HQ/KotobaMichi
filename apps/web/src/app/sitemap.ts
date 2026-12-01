import type { MetadataRoute } from "next";
import { MOCK_EXAMS } from "@/lib/mock-exam-data";
import { SITE_URL } from "@/lib/seo-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPaths = ["/", "/practice", "/words", "/kanji", "/quizzes", "/mock", "/jlpt/n5", "/jlpt/n3"];
  return [...publicPaths, ...MOCK_EXAMS.map((exam) => `/mock/${exam.id}`)].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
