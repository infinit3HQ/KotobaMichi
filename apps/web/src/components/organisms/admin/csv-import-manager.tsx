"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useCallback, useEffect, useState, type DragEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Progress } from "@/components/atoms/progress";
import { Skeleton } from "@/components/atoms/skeleton";
import { SectionHeading } from "@/components/molecules/page-header";
import { SectionCard } from "@/components/molecules/section-card";
import { ConfirmDeleteButton } from "@/components/organisms/admin/confirm-delete-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/atoms/table";
import { QueryError } from "@/components/organisms/quizzes/query-error";
import { clearAllWords, fetchImportStats, getApiError, uploadCsv } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CsvImportResponse, ImportStats } from "@/types/api";

const AUTO_REFRESH_MS = 30_000;
const AUTO_REFRESH_EVERY_MS = 5_000;

/** Refetch import stats every 5s for 30s after an upload finishes. */
function useAutoRefresh(active: boolean, refetch: () => void, onDone: () => void) {
  useEffect(() => {
    if (!active) return;
    const startedAt = Date.now();
    const interval = setInterval(() => {
      if (Date.now() - startedAt > AUTO_REFRESH_MS) {
        clearInterval(interval);
        onDone();
        return;
      }
      refetch();
    }, AUTO_REFRESH_EVERY_MS);
    return () => clearInterval(interval);
  }, [active, refetch, onDone]);
}

export function CsvImportManager() {
  const { ui } = useLocale();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [autoRefreshActive, setAutoRefreshActive] = useState(false);

  const statsQuery = useQuery({ queryKey: ["admin", "import", "stats"], queryFn: fetchImportStats });
  const refetchStats = statsQuery.refetch;
  const stopAutoRefresh = useCallback(() => setAutoRefreshActive(false), []);
  useAutoRefresh(autoRefreshActive, refetchStats, stopAutoRefresh);

  const upload = useMutation({
    mutationFn: async (f: File) => {
      setProgress(10);
      const res = await uploadCsv(f);
      setProgress(100);
      return res;
    },
    onSuccess: (res) => {
      toast.success(ui("Imported {0}/{1}. Duplicates: {2}", res.imported, res.total, res.duplicates));
      setFile(null);
      refetchStats();
      qc.invalidateQueries({ queryKey: ["admin", "words"] });
      setAutoRefreshActive(true);
    },
    onError: (e) => toast.error(getApiError(e).message ?? ui("Upload failed")),
    onSettled: () => setProgress(0),
  });

  const clear = useMutation({
    mutationFn: clearAllWords,
    onSuccess: (res) => {
      toast.success(ui("Cleared {0} words", res.deletedCount));
      refetchStats();
      qc.invalidateQueries({ queryKey: ["admin", "words"] });
    },
    onError: (e) => toast.error(getApiError(e).message ?? ui("Clear failed")),
  });

  const stopEvent = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <SectionCard
      title={ui("CSV import")}
      description={ui("Add many words at once from a spreadsheet.")}
      action={
        <ConfirmDeleteButton
          size="default"
          label={clear.isPending ? ui("Clearing…") : ui("Clear all words")}
          title={ui("Clear every word?")}
          description={ui("This deletes the whole dictionary. This can't be undone.")}
          confirmLabel={ui("Clear all words")}
          onConfirm={() => clear.mutate()}
          disabled={clear.isPending}
        />
      }
    >
      <div className="space-y-6">
        <div className="space-y-3">
          <Label htmlFor="csv-file">{ui("Upload CSV")}</Label>
          <div
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center transition-colors",
              dragActive ? "border-primary bg-primary/5" : "border-border"
            )}
            onDragOver={(e) => {
              stopEvent(e);
              setDragActive(true);
            }}
            onDragLeave={(e) => {
              stopEvent(e);
              setDragActive(false);
            }}
            onDrop={(e) => {
              stopEvent(e);
              setDragActive(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) setFile(dropped);
            }}
            aria-label={ui("Drag and drop CSV file here")}
          >
            <FileUp className="size-5 text-muted-foreground" />
            <p className="text-sm font-medium">{ui("Drag a CSV file here, or choose one")}</p>
            <Input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              className="w-full sm:w-72"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) setFile(picked);
              }}
            />
            {file ? <p className="text-xs break-all text-muted-foreground">{ui("Selected:")} {file.name}</p> : null}
          </div>
          <p className="text-xs text-muted-foreground">{ui("Columns: Kanji (optional), Hiragana, English, PronunciationURL. Save as UTF-8 without BOM.")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => file && upload.mutate(file)} disabled={!file || upload.isPending}>
              <Upload />
              {upload.isPending ? ui("Uploading…") : ui("Upload")}
            </Button>
            <Button asChild variant="outline">
              <a href="/csv-example.csv" download>
                <Download />{ui("Example CSV")}</a>
            </Button>
          </div>
          {upload.isPending ? <Progress value={progress} aria-label={ui("Upload progress")} /> : null}
          {upload.data ? <ImportResult result={upload.data} /> : null}
        </div>

        <div className="space-y-3">
          <SectionHeading
            title={ui("Import stats")}
            meta={autoRefreshActive ? ui("Refreshing for 30 seconds…") : null}
          />
          {statsQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-3" aria-hidden>
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-16 bg-muted" />
              ))}
            </div>
          ) : statsQuery.isError ? (
            <QueryError title={ui("Couldn't load import stats")} onRetry={() => refetchStats()} retryLabel={ui("Try again")} />
          ) : statsQuery.data ? (
            <ImportStatsGrid stats={statsQuery.data} />
          ) : (
            <p className="text-sm text-muted-foreground">{ui("No stats available.")}</p>
          )}
        </div>
      </div>
    </SectionCard>
  );
}

function ImportStatsGrid({ stats }: { stats: ImportStats }) {
  const { ui } = useLocale();
  const items = [
    { label: ui("Total words"), value: stats.totalWords.toLocaleString() },
    { label: ui("Recent imports"), value: stats.recentImports.toLocaleString() },
    {
      label: ui("Last import"),
      value: stats.lastImportTime ? new Date(stats.lastImportTime).toLocaleString() : "—",
    },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border border-border p-3">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ImportResult({ result }: { result: CsvImportResponse }) {
  const { ui } = useLocale();
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground tabular-nums">{ui("Imported")} {result.imported}/{result.total} {ui("· Duplicates")} {result.duplicates} {ui("· Errors")} {result.errors}
      </p>
      {result.errors > 0 && result.errorDetails?.length ? (
        <div className="rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">{ui("Row")}</TableHead>
                <TableHead>{ui("Error")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.errorDetails.map((err, idx) => {
                const row = typeof err === "string" ? undefined : err.row;
                const message = typeof err === "string" ? err : err.message;
                return (
                  <TableRow key={idx}>
                    <TableCell className="tabular-nums">{row ?? "—"}</TableCell>
                    <TableCell className="whitespace-pre-wrap">{message}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
