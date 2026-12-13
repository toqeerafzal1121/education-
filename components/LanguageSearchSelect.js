"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Search, ChevronDown, Check, Globe } from "lucide-react";
import { LANGUAGE_OPTIONS } from "@/lib/demoData";

export default function LanguageSearchSelect({
  value,
  onChange,
  buttonClassName = "",
  align = "left",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const selectedOption = useMemo(
    () => LANGUAGE_OPTIONS.find((opt) => opt.value === value) || null,
    [value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        opt.nativeName.toLowerCase().includes(q) ||
        opt.region.toLowerCase().includes(q)
    );
  }, [query]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const lower = trimmedQuery.toLowerCase();
    return LANGUAGE_OPTIONS.some(
      (opt) =>
        opt.value.toLowerCase() === lower || opt.label.toLowerCase() === lower
    );
  }, [trimmedQuery]);

  const handleSelect = (val) => {
    onChange(val);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-medium text-stone-800 hover:border-indigo-400 focus:border-indigo-500 focus:bg-white focus:outline-none cursor-pointer ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Globe className="h-4 w-4 text-indigo-600 shrink-0" />
          <span className="truncate">
            {selectedOption ? selectedOption.label : value || "Hinglish"}
          </span>
          {selectedOption &&
            selectedOption.nativeName !== selectedOption.label && (
              <span className="text-xs text-stone-500 truncate hidden sm:inline">
                ({selectedOption.nativeName})
              </span>
            )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-stone-500 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-1.5 w-72 sm:w-80 rounded-2xl border border-stone-200 bg-white shadow-xl overflow-hidden ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {/* Search Bar */}
          <div className="p-2.5 border-b border-stone-100 bg-[#FAF9F6]">
            <div className="relative flex items-center">
              <Search className="h-3.5 w-3.5 text-stone-400 absolute left-3 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any language (Hindi, Tamil, Spanish...)"
                className="w-full rounded-lg border border-stone-200 bg-white pl-8 pr-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelect(opt.value)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition cursor-pointer ${
                    isSelected
                      ? "bg-indigo-50 text-indigo-900 font-semibold"
                      : "text-stone-800 hover:bg-stone-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate">{opt.label}</span>
                      <span className="text-[10px] rounded-full bg-stone-100 px-1.5 py-0.5 text-stone-500 font-medium">
                        {opt.region}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 truncate">
                      {opt.nativeName}
                    </p>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 text-indigo-600 shrink-0" />
                  )}
                </button>
              );
            })}

            {!hasExactMatch && trimmedQuery && (
              <button
                type="button"
                onClick={() => handleSelect(trimmedQuery)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-indigo-200 bg-indigo-50/50 px-3 py-2 text-left text-xs font-medium text-indigo-800 hover:bg-indigo-100/70 cursor-pointer mt-1"
              >
                <span>
                  Use custom language:{" "}
                  <strong className="font-semibold">
                    &ldquo;{trimmedQuery}&rdquo;
                  </strong>
                </span>
              </button>
            )}

            {filtered.length === 0 && !trimmedQuery && (
              <p className="px-3 py-4 text-center text-xs text-stone-400">
                No languages matched.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
