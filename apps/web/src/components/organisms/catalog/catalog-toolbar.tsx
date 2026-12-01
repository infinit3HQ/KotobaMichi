"use client";

import type { ReactNode, RefObject } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/atoms/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/atoms/select";
import { SegmentedControl } from "@/components/molecules/segmented-control";
import type { CatalogLevel, CatalogView } from "./catalog-types";

type CatalogToolbarProps = {
  level: CatalogLevel;
  onLevelChange: (level: CatalogLevel) => void;
  levelOptions: readonly { value: CatalogLevel; label: string; meta: string }[];
  levelLabel: string;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  clearSearchLabel: string;
  searchRef: RefObject<HTMLInputElement | null>;
  filters?: ReactNode;
  view: CatalogView;
  onViewChange: (view: CatalogView) => void;
  viewLabels: { label: string; cards: string; list: string };
  optionsLabel: string;
  voice: ReactNode;
  columns: ReactNode;
  cardActions: ReactNode;
};

export function CatalogToolbar({
  level,
  onLevelChange,
  levelOptions,
  levelLabel,
  search,
  onSearchChange,
  searchPlaceholder,
  clearSearchLabel,
  searchRef,
  filters,
  view,
  onViewChange,
  viewLabels,
  optionsLabel,
  voice,
  columns,
  cardActions,
}: CatalogToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 basis-full sm:min-w-48 sm:flex-1 sm:basis-auto">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={searchRef}
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {search ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onSearchChange("")}
            aria-label={clearSearchLabel}
            className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
          >
            <X />
          </Button>
        ) : null}
      </div>
      <Select value={level} onValueChange={(next) => {
        const option = levelOptions.find(({ value }) => value === next);
        if (option) onLevelChange(option.value);
      }}>
        <SelectTrigger aria-label={levelLabel} className="max-w-32">
          <SelectValue>{levelOptions.find(({ value }) => value === level)?.label}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper">
          {levelOptions.map(({ value, label, meta }) => (
            <SelectItem key={value} value={value} textValue={label}>
              {label}
              <span className="ml-2 font-mono text-xs text-muted-foreground tabular-nums">{meta}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {filters}
      <Popover>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="icon" aria-label={optionsLabel} title={optionsLabel}>
            <SlidersHorizontal />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={optionsLabel} className="flex max-w-[calc(100vw-2rem)] flex-col items-start gap-3">
          <SegmentedControl
            value={view}
            onValueChange={onViewChange}
            options={[{ value: "cards", label: viewLabels.cards }, { value: "list", label: viewLabels.list }]}
            ariaLabel={viewLabels.label}
            fullWidth
          />
          {voice}
          {columns ? <div className="hidden md:block">{columns}</div> : null}
          {cardActions ? <div className="flex w-full flex-col items-start border-t pt-2">{cardActions}</div> : null}
        </PopoverContent>
      </Popover>
    </div>
  );
}
