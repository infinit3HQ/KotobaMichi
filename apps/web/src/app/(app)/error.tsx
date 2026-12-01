"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useEffect } from "react";
import Link from "next/link";
import { Home, RotateCw } from "lucide-react";
import { Button } from "@/components/atoms/button";
import { captureError } from "@/lib/analytics/posthog";

// Catches render errors in practice, mock exams and the other app pages; the navbar stays usable.
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { ui } = useLocale();
  useEffect(() => {
    captureError(error, { digest: error.digest, boundary: "app" });
  }, [error]);

  return (
    <div className="flex justify-center py-8 sm:py-16" role="alert">
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-10 text-center">
        <span aria-hidden className="font-jp text-4xl font-bold text-primary">
          失敗
        </span>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">{ui("Something went wrong")}</h1>
          <p className="text-sm text-muted-foreground">{ui("This page hit an error. Try again, or go home.")}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button type="button" onClick={reset}>
            <RotateCw />{ui("Try again")}</Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Home />{ui("Go home")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
