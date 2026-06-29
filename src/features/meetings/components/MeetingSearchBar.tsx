"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

interface MeetingSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
  totalCount: number;
}

export function MeetingSearchBar({
  value,
  onChange,
  resultCount,
  totalCount,
}: MeetingSearchBarProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleClear = () => {
    onChange("");
    inputRef.current?.focus();
  };

  const isFiltered = value.trim().length > 0;

  return (
    <div className="flex flex-col gap-1.5 w-full max-w-sm">
      <div className="relative group">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-purple-600" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search meetings..."
          className="
            w-full h-10 pl-9 pr-9 rounded-lg border border-input bg-background
            text-sm shadow-sm transition-all duration-200
            placeholder:text-muted-foreground
            focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500
            hover:border-purple-300
          "
        />
        {isFiltered && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors rounded-sm"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {isFiltered && (
        <p className="text-xs text-muted-foreground px-1 animate-in fade-in duration-150">
          Showing <span className="font-semibold text-foreground">{resultCount}</span> of{" "}
          <span className="font-semibold text-foreground">{totalCount}</span> meetings
        </p>
      )}
    </div>
  );
}
