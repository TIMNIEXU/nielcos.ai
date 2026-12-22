"use client";

import { useCallback, useRef, useState } from "react";

/* Shared Flexport-style HTS autocomplete (DutyEstimator, HS Lookup,
   AD/CVD Checker, workbench Products form): typing 4–9 digits (dots
   optional) opens a dropdown
   of matching 10-digit statistical codes with full hierarchical
   descriptions from /api/public/hts-autocomplete. Product-name typing
   never triggers it. Chapter 99 prefixes return no selectable rows —
   the dropdown shows an explanatory note instead. When results are
   capped, a footer says how many of how many are shown. */

export type HtsAcItem = { hts_no: string; description: string; unit?: string };

export type HtsAcLabels = {
  note10: string;
  note8: string;
  /** %S% = shown count, %N% = total matches. */
  more: string;
  ch99: string;
};

export function useHtsAutocomplete(onSelect: (item: HtsAcItem) => void) {
  const [items, setItems] = useState<HtsAcItem[]>([]);
  const [source, setSource] = useState("");
  const [total, setTotal] = useState(0);
  const [capped, setCapped] = useState(false);
  const [ch99, setCh99] = useState(false);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    seq.current++;
    setOpen(false);
    setItems([]);
    setIndex(-1);
    setCh99(false);
  }, []);

  const select = (item: HtsAcItem) => {
    close();
    onSelect(item);
  };

  /* Call with the input's new value on every change. Digits-only,
     debounced 200ms; stale responses dropped via sequence counter. */
  const onValueChange = (v: string) => {
    const digits = v.replace(/[^0-9]/g, "");
    if (!/^[\d.\s]+$/.test(v.trim()) || digits.length < 4 || digits.length >= 10) {
      close();
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    const s = ++seq.current;
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/public/hts-autocomplete?prefix=${digits}`);
        const data = await res.json();
        if (s !== seq.current) return;
        const rows: HtsAcItem[] = data.results ?? [];
        const blocked = data.reason === "chapter99";
        setItems(rows);
        setSource(data.source ?? "");
        setTotal(typeof data.total === "number" ? data.total : rows.length);
        setCapped(Boolean(data.capped));
        setCh99(blocked);
        setIndex(-1);
        setOpen(rows.length > 0 || blocked);
      } catch {
        if (s === seq.current) close();
      }
    }, 200);
  };

  /* Returns true when the key was consumed by the dropdown. */
  const onKeyDown = (e: React.KeyboardEvent): boolean => {
    if (!open) return false;
    if (e.key === "Escape") {
      close();
      return true;
    }
    if (items.length === 0) return false;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, items.length - 1));
      return true;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, -1));
      return true;
    }
    if (e.key === "Enter" && index >= 0) {
      e.preventDefault();
      select(items[index]);
      return true;
    }
    return false;
  };

  return {
    items, source, total, capped, ch99, open, index,
    setIndex, close, select, onValueChange, onKeyDown,
  };
}

export type HtsAc = ReturnType<typeof useHtsAutocomplete>;

export function HtsAcDropdown({
  ac,
  labels,
  id,
}: {
  ac: HtsAc;
  labels: HtsAcLabels;
  id: string;
}) {
  if (!ac.open) return null;
  return (
    <div
      id={id}
      role="listbox"
      className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-line bg-white text-left shadow-lg"
    >
      {ac.ch99 ? (
        <p className="px-4 py-3 text-[13px] leading-snug text-amber-700">
          {labels.ch99}
        </p>
      ) : (
        <>
          <p className="border-b border-line px-4 py-2 text-[11.5px] font-semibold text-faint">
            {ac.source === "statistical" ? labels.note10 : labels.note8}
          </p>
          {ac.items.map((item, i) => (
            <button
              key={item.hts_no}
              type="button"
              role="option"
              aria-selected={i === ac.index}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => ac.setIndex(i)}
              onClick={() => ac.select(item)}
              className={`block w-full border-b border-line/60 px-4 py-2.5 text-left text-[13px] leading-snug last:border-b-0 ${
                i === ac.index ? "bg-brand-tint/70" : "bg-white"
              }`}
            >
              <span className="font-mono font-bold text-brand">{item.hts_no}</span>
              <span className="text-ink-soft">: {item.description}</span>
            </button>
          ))}
          {ac.capped && (
            <p className="border-t border-line bg-slate-50 px-4 py-2 text-[12px] font-semibold text-ink-soft">
              {labels.more
                .replace("%S%", String(ac.items.length))
                .replace("%N%", String(ac.total))}
            </p>
          )}
        </>
      )}
    </div>
  );
}
