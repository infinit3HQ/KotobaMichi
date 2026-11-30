"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import { fetchMockExamState } from "@/lib/mock-attempts";

export const mockExamHistoryKey = (examId: string) => ["mock", "exam", examId, "history"] as const;

/** Every finished sitting of one mock exam on the signed-in account, newest first. */
export function useMockExamHistory(examId: string) {
  const user = useAuthStore((state) => state.user);
  return useQuery({
    queryKey: mockExamHistoryKey(examId),
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => (await fetchMockExamState(examId)).history,
  });
}
