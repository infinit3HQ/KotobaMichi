import { Skeleton } from "@/components/atoms/skeleton";
import { cn } from "@/lib/utils";

/** Loading rows in the shape of a table. */
export function TableSkeleton({ columns, rows = 5 }: { columns: number; rows?: number }) {
  return (
    <div className="space-y-0 divide-y divide-border" aria-hidden>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-4 py-3">
          {Array.from({ length: columns }, (_, col) => (
            <Skeleton key={col} className={cn("h-4 bg-muted", col === 0 ? "w-1/4" : "flex-1")} />
          ))}
        </div>
      ))}
    </div>
  );
}
