"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { EmptyState } from "@/components/molecules/empty-state";
import { SectionCard } from "@/components/molecules/section-card";
import { ConfirmDeleteButton } from "@/components/organisms/admin/confirm-delete-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import { TableSkeleton } from "@/components/organisms/admin/data-table";
import { QueryError } from "@/components/organisms/quizzes/query-error";
import { WordPicker } from "@/components/organisms/quizzes/word-picker";
import { api, getApiError } from "@/lib/api";
import type { CreateQuizPayload, QuizDetail, QuizSummary, WordsListResponse } from "@/types/api";

export function QuizzesManager() {
  const { ui } = useLocale();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "quizzes"],
    queryFn: async () => (await api.get<QuizSummary[]>("/quizzes")).data,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/quizzes/${id}`)).data,
    onSuccess: () => {
      toast.success(ui("Quiz deleted"));
      qc.invalidateQueries({ queryKey: ["admin", "quizzes"] });
    },
    onError: (e) => toast.error(getApiError(e).message ?? ui("Failed to delete")),
  });

  return (
    <SectionCard
      title={ui("Public quizzes")}
      description={query.data ? ui("{0} quizzes", query.data.length) : ui("Quizzes everyone can take")}
      action={<CreateQuizDialog onCreated={() => qc.invalidateQueries({ queryKey: ["admin", "quizzes"] })} />}
    >
      {query.isLoading ? (
        <TableSkeleton columns={4} />
      ) : query.isError ? (
        <QueryError title={ui("Couldn't load quizzes")} onRetry={() => query.refetch()} retryLabel={ui("Try again")} />
      ) : !query.data || query.data.length === 0 ? (
        <EmptyState icon={Layers} title={ui("No public quizzes yet")} description={ui("Create one to show it on the quizzes page.")} />
      ) : (
        <Table className="min-w-[40rem]">
          <TableHeader>
            <TableRow>
              <TableHead>{ui("Title")}</TableHead>
              <TableHead className="text-right">{ui("Words")}</TableHead>
              <TableHead className="text-right">{ui("Attempts")}</TableHead>
              <TableHead>{ui("Creator")}</TableHead>
              <TableHead className="text-right">{ui("Actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.map((quiz) => (
              <TableRow key={quiz.id}>
                <TableCell className="max-w-[18rem]">
                  <div className="font-medium break-words">{quiz.title}</div>
                  {quiz.description ? (
                    <div className="line-clamp-1 text-xs text-muted-foreground">{quiz.description}</div>
                  ) : null}
                </TableCell>
                <TableCell className="text-right tabular-nums">{quiz._count.quizWords ?? 0}</TableCell>
                <TableCell className="text-right tabular-nums">{quiz._count.attempts ?? 0}</TableCell>
                <TableCell className="text-muted-foreground">{quiz.creator?.email ?? "—"}</TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    {/* Editing a quiz is not offered: the API has no update endpoint. */}
                    <ConfirmDeleteButton
                      iconOnly
                      label={ui("Delete quiz")}
                      title={ui("Delete this quiz?")}
                      description={ui("Learners will no longer be able to take it. This can't be undone.")}
                      onConfirm={() => remove.mutate(quiz.id)}
                      disabled={remove.isPending}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  );
}

function CreateQuizDialog({ onCreated }: { onCreated: () => void }) {
  const { ui } = useLocale();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const wordsQuery = useQuery({
    queryKey: ["admin", "words", { page: 1, limit: 200 }],
    queryFn: async () => (await api.get<WordsListResponse>("/words", { params: { page: 1, limit: 200 } })).data,
    enabled: open,
  });

  const reset = () => {
    setTitle("");
    setDescription("");
    setSelected({});
  };

  const mutation = useMutation({
    mutationFn: async (payload: CreateQuizPayload) => (await api.post<QuizDetail>("/quizzes", payload)).data,
    onSuccess: () => {
      toast.success(ui("Quiz created"));
      onCreated();
      setOpen(false);
      reset();
    },
    onError: (e) => toast.error(getApiError(e).message ?? ui("Failed to create quiz")),
  });

  const wordIds = Object.entries(selected)
    .filter(([, picked]) => picked)
    .map(([id]) => id);
  const canSubmit = title.trim().length > 0 && wordIds.length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />{ui("Create quiz")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{ui("Create public quiz")}</DialogTitle>
          <DialogDescription>{ui("Public quizzes show up for every learner.")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-quiz-title">{ui("Title")}</Label>
              <Input id="admin-quiz-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-quiz-desc">{ui("Description")}</Label>
              <Input
                id="admin-quiz-desc"
                value={description}
                placeholder={ui("Optional")}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <WordPicker
            words={wordsQuery.data?.words}
            isLoading={wordsQuery.isLoading}
            isError={wordsQuery.isError}
            onRetry={() => wordsQuery.refetch()}
            selected={selected}
            onToggle={(id) => setSelected((prev) => ({ ...prev, [id]: !prev[id] }))}
            listClassName="max-h-60"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{ui("Cancel")}</Button>
          <Button
            onClick={() => mutation.mutate({ title: title.trim(), description, isPublic: true, wordIds })}
            disabled={!canSubmit || mutation.isPending}
          >
            {mutation.isPending ? ui("Creating…") : ui("Create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
