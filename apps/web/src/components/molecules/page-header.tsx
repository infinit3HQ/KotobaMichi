import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  /** Small line above the title, usually the Japanese name of the page. */
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or controls shown to the right of the title (below it on phones). */
  actions?: ReactNode;
  className?: string;
};

/** The one header every page uses, so titles, spacing and actions line up across the app. */
export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:pb-6",
        className
      )}
    >
      <div className="min-w-0 space-y-1.5 sm:flex-1 sm:basis-72">
        {eyebrow ? <p className="font-jp text-sm font-medium text-primary">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 [&_[data-slot=button]]:h-auto [&_[data-slot=button]]:min-h-(--control-height) [&_[data-slot=button]]:max-w-full [&_[data-slot=button]]:whitespace-normal">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

/** Heading for a block inside a page, with optional meta text or controls on the right. */
export function SectionHeading({
  title,
  meta,
  className,
}: {
  title: ReactNode;
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {meta ? <div className="text-sm text-muted-foreground">{meta}</div> : null}
    </div>
  );
}
