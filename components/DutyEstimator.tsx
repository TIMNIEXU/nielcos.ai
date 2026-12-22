"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isZhLocale } from "@/lib/locale";
import FunnelCtas from "./FunnelCtas";
import { parseSpecificRate, unitLabel, type SpecificRate } from "@/lib/specificDuty";

/* Flexport-style US import duty simulator (public, no login).
   Left: calculator — product/HTS search, shipment value, origin, mode,
   entry date, user-declared exclusion codes.
   Right: results — big duty rate, cost breakdown (base + duties + HMF +
   MPF = landed), per-line 9903 items, AD/CVD notice, disclaimer, CTA.
   All math in the browser. Rate data: public /api/public/duty-lookup
   (USITC 2026 Rev 24 MFN + additional_duties suggestions). Figures are
   estimates — the UI always says verify before relying. */

type T = Record<string, string>;

/* CBP Merchandise Processing Fee (formal entry), by entry-date fiscal year. */
function mpfSchedule(entryDate: string) {
  // FY2027 begins 2026-10-01 (CBP notice Jul 2026)
  const fy27 = entryDate >= "2026-10-01";
  return {
    rate: 0.3464,
    min: fy27 ? 34.58 : 33.58,
    max: fy27 ? 670.86 : 651.5,
    fy: fy27 ? "FY2027" : "FY2026",
  };
}
const HMF_RATE = 0.125; // Harbor Maintenance Fee, ocean shipments only

const num = (s: string) => {
  const n = parseFloat(s.replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });

type Suggestion = {
  kind: string;
  duty_type?: string;
  rate?: number;
  source?: string;
  basis?: string;
  heading?: string;
  note?: string;
  note_cn?: string;
  text?: string;
  text_zh?: string;
};

type Candidate = {
  hts_no: string;
  description: string;
  rate: number | null;
  rate_text: string | null;
  score: number;
};

/* HTS autocomplete row: 10-digit statistical code (or 8-digit schedule
   line before customs_v35 is seeded) + full description path. */
type AcItem = { hts_no: string; description: string; unit?: string };

type DutyLine = {
  code: string;
  label: string;
  sub?: string;
  rate: number | null;
  rateText?: string;
  amount: number;
};

import { ORIGIN_OPTIONS as ORIGINS } from "@/lib/countries";
import {
  ORIGIN_PROGRAMS,
  programSegment,
  type SpecialSegment,
} from "@/lib/programs";

/* Pull a chapter-99 code out of a rule's note/source when our data has one
   (e.g. "…List 4A (9903.88.15)"). Never invent one. */
function extract9903(s: Suggestion): string | null {
  if (s.heading) return s.heading;
  const m = /9903\.\d{2}\.\d{2,}/.exec(`${s.note ?? ""} ${s.source ?? ""}`);
  return m ? m[0] : null;
}

function dutyLabel(s: Suggestion, t: T, origin: string): string {
  const dt = s.duty_type ?? "";
  if (dt === "301-FL-EXCL") return t.flExclName;
  if (dt === "301-FL") return `${t.flName}${origin ? ` — ${origin}` : ""}`;
  if (dt.startsWith("232")) return t.r232Name;
  if (dt === "301" || dt.startsWith("301")) return t.c301Name;
  return dt;
}

const todayStr = () => new Date().toISOString().slice(0, 10);

function DutyEstimatorInner({ t, locale }: { t: T; locale: string }) {
  const [query, setQuery] = useState("");
  const [hts, setHts] = useState("");
  const [htsDesc, setHtsDesc] = useState("");
  const [value, setValue] = useState("");
  const [freight, setFreight] = useState("");
  const [insurance, setInsurance] = useState("");
  const [origin, setOrigin] = useState("China");
  const [mode, setMode] = useState<"ocean" | "air">("ocean");
  const [entryDate, setEntryDate] = useState(todayStr());
  const [exclDonation, setExclDonation] = useState(false);
  /* Section 232 metals inputs (Phase 2): declared metal, its share of
     total weight, where it was melted/smelted, and USMCA U.S. content. */
  const [metalSel, setMetalSel] = useState("");
  const [metalWeight, setMetalWeight] = useState("");
  const [metalOrigin, setMetalOrigin] = useState("");
  const [usContent, setUsContent] = useState("");

  const [lookingUp, setLookingUp] = useState(false);
  /* A duty result is only valid for the exact HTS/origin it was looked
     up with. Any input change, in-flight lookup, failure or not-found
     clears it — a stale rate must never stay on screen (P0). */
  const [resultValid, setResultValid] = useState(false);
  const [lookupMsg, setLookupMsg] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [mfnRate, setMfnRate] = useState<number | null>(null);
  const [mfnText, setMfnText] = useState("");
  const [mfnSpecific, setMfnSpecific] = useState<SpecificRate | null>(null);
  /* FTA program selection: special-rate segments from the lookup and
     the SPI the user claimed ("" = none, MFN applies). */
  const [specialRates, setSpecialRates] = useState<SpecialSegment[]>([]);
  const [program, setProgram] = useState("");
  const [qty, setQty] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  /* Flexport-style HTS autocomplete: typing 4–9 digits opens a dropdown
     of matching 10-digit codes; selecting one fills it and looks up. */
  const [acItems, setAcItems] = useState<AcItem[]>([]);
  const [acSource, setAcSource] = useState("");
  const [acOpen, setAcOpen] = useState(false);
  const [acIndex, setAcIndex] = useState(-1);
  const acTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acSeq = useRef(0);
  const closeAc = () => {
    if (acTimer.current) clearTimeout(acTimer.current);
    acSeq.current++;
    setAcOpen(false);
    setAcItems([]);
    setAcIndex(-1);
  };

  const zh = isZhLocale(locale);
  const searchParams = useSearchParams();

  /* GRI-001 V1 — prefill from ?q= (Universal Import Box handoff) and auto-run. */
  const qInit = useRef(false);
  useEffect(() => {
    if (qInit.current) return;
    const q = (searchParams.get("q") ?? "").trim();
    if (!q) return;
    qInit.current = true;
    setQuery(q);
    void lookupWithText(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sched = mpfSchedule(entryDate || "2000-01-01");

  const rateSuggestions = useMemo(
    () => suggestions.filter((s) => s.kind === "rate" && s.rate != null),
    [suggestions]
  );
  const warnings = useMemo(
    () => suggestions.filter((s) => s.kind === "warning"),
    [suggestions]
  );
  const has301FL = rateSuggestions.some((s) => s.duty_type === "301-FL" && Number(s.rate) > 0);
  /* Programs claimable for the current origin AND granted a special
     rate by the current HTS line — anything else is not offered. */
  const programOptions = useMemo(() => {
    const out: { spi: string; labelKey: string; seg: SpecialSegment }[] = [];
    for (const p of ORIGIN_PROGRAMS[origin] ?? []) {
      const seg = programSegment(specialRates, p);
      if (seg) out.push({ spi: p.spi, labelKey: p.labelKey, seg });
    }
    return out;
  }, [origin, specialRates]);
  const appliedProgram = programOptions.find((o) => o.spi === program) ?? null;
  /* Section 232 panel appears once the HTS touches the metals regime:
     a resolved 232 line, a scope warning, or a metal already declared. */
  const show232Panel =
    metalSel !== "" ||
    rateSuggestions.some((s) => s.duty_type === "232" || s.duty_type === "232-EXCL") ||
    warnings.some((w) => `${w.text ?? ""} ${w.text_zh ?? ""}`.includes("Section 232"));

  const calc = useMemo(() => {
    const v = num(value);
    const lines: DutyLine[] = [];
    let totalRate = 0;
    let duties = 0;
    // Numeric base rate actually applied (MFN, or the claimed program
    // rate). The 232 floor10 excess below is measured against this.
    let baseNumeric = mfnRate ?? 0;

    if (hts) {
      const m = mfnRate ?? 0;
      let amt = (v * m) / 100;
      let effRate: number | null = mfnRate;
      let lineRate: number | null = mfnRate; // what the line displays
      let rateText: string | undefined;
      let lineLabel = htsDesc || t.mfnName;
      let lineSub = mfnText || undefined;
      if (mfnRate == null && mfnSpecific) {
        // specific (per-unit) MFN rate, e.g. 31.4¢/kg — auto-detected.
        // The line shows the rate text; the headline % uses the effective rate.
        amt = mfnSpecific.perUnitUsd * num(qty);
        if (mfnSpecific.adValoremPct != null) amt += (v * mfnSpecific.adValoremPct) / 100;
        effRate = v > 0 ? (amt / v) * 100 : 0;
        lineRate = null;
        rateText = mfnSpecific.raw;
      } else if (mfnRate == null && mfnText) {
        rateText = mfnText;
      }
      if (appliedProgram) {
        // A claimed FTA program rate replaces the Column 1 base rate;
        // additional duties (301 / 232 / FL) still stack on top.
        const seg = appliedProgram.seg;
        lineLabel = t[appliedProgram.labelKey] || appliedProgram.spi;
        lineSub = undefined;
        baseNumeric = seg.rate ?? 0;
        if (seg.rate != null) {
          amt = (v * seg.rate) / 100;
          effRate = seg.rate;
          lineRate = seg.rate;
          rateText = undefined;
        } else {
          // specific / chapter-98 program rate: show text, no auto math
          amt = 0;
          effRate = 0;
          lineRate = null;
          rateText = seg.rate_text;
        }
      }
      lines.push({
        code: hts,
        label: lineLabel,
        sub: lineSub,
        rate: lineRate,
        rateText,
        amount: amt,
      });
      totalRate += effRate ?? 0;
      duties += amt;
    }
    for (const s of rateSuggestions) {
      if (s.duty_type === "301-FL" && exclDonation) continue; // user-declared donation exclusion
      let r = Number(s.rate);
      // basis 'floor10' (9903.82.07/.08): the rate is a COMBINED column 1 +
      // Section 232 floor, so the additional duty is only the excess over
      // the MFN rate already charged on the base line.
      if (s.basis === "floor10") r = Math.max(0, r - baseNumeric);
      // basis 'usmca_split' (9903.82.20/.21): the 25% applies to the
      // non-U.S. content plus U.S. content above 40% of value — i.e. the
      // dutiable share is 100% minus the U.S. content capped at 40%.
      if (s.basis === "usmca_split") {
        const us = Math.min(num(usContent), 40);
        r = (r * (100 - us)) / 100;
      }
      const amt = (v * r) / 100;
      lines.push({
        code: extract9903(s) ?? "—",
        label: dutyLabel(s, t, origin),
        sub: s.source ?? undefined,
        rate: r,
        amount: amt,
      });
      totalRate += r;
      duties += amt;
    }
    const mpfRaw = (v * sched.rate) / 100;
    const mpf = v > 0 ? Math.min(sched.max, Math.max(sched.min, mpfRaw)) : 0;
    const hmf = mode === "ocean" && v > 0 ? (v * HMF_RATE) / 100 : 0;
    /* International freight + insurance join landed cost only. Duties,
       HMF and MPF stay on the customs (transaction) value, which for
       U.S. entry excludes international freight and insurance. */
    const freightAmt = num(freight);
    const insuranceAmt = num(insurance);
    const preLogistics = v + duties + mpf + hmf;
    const landed = preLogistics + freightAmt + insuranceAmt;
    return { v, freightAmt, insuranceAmt, lines, totalRate, duties, mpf, hmf, preLogistics, landed };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, freight, insurance, hts, htsDesc, mfnRate, mfnText, mfnSpecific, qty, rateSuggestions, exclDonation, mode, entryDate, origin, usContent, program, specialRates]);

  const clearResult = () => {
    setResultValid(false);
    setHts(""); setHtsDesc("");
    setMfnRate(null); setMfnText(""); setMfnSpecific(null); setQty("");
    setSuggestions([]); setSpecialRates([]); setProgram("");
    setExclDonation(false);
  };

  const applyDirectResult = (data: any) => {
    if (data.found) {
      const digits = String(data.hts_no ?? "").replace(/[^0-9]/g, "");
      setHts(
        digits.length >= 8
          ? `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`
          : data.hts_no
      );
      setHtsDesc(data.description ?? "");
      if (data.general_rate != null) {
        setMfnRate(Number(data.general_rate));
        setMfnText("");
        setMfnSpecific(null);
      } else {
        setMfnRate(null);
        setMfnText(data.rate_text ?? "");
        // auto-detect specific (per-unit) rates like 31.4¢/kg
        setMfnSpecific(parseSpecificRate(data.rate_text ?? ""));
      }
      setQty("");
      setLookupMsg(
        `${data.hts_no}${data.revision ? ` (${data.revision})` : ""}`
      );
      setSuggestions((data.duty_suggestions ?? []) as Suggestion[]);
      setSpecialRates((data.special_rates ?? []) as SpecialSegment[]);
      /* Unknown/unparseable base rate is NOT 0%: keep result invalid
         (Send/CTA disabled, totals show Pending) until rate is known. */
      const rateKnown =
        data.general_rate != null ||
        parseSpecificRate(data.rate_text ?? "") != null ||
        /^free$/i.test(String(data.rate_text ?? "").trim());
      setResultValid(rateKnown);
    } else {
      clearResult();
      setLookupMsg(t.notFound);
    }
  };

  const lookupDirect = async (htsDigits: string) => {
    const p = new URLSearchParams({ hts: htsDigits, origin });
    if (entryDate) p.set("entry_date", entryDate);
    if (metalSel) p.set("metal", metalSel);
    if (metalWeight.trim()) p.set("metal_weight_pct", metalWeight.trim());
    if (metalOrigin) p.set("metal_origin", metalOrigin);
    if (usContent.trim()) p.set("us_content_pct", usContent.trim());
    setLookingUp(true);
    clearResult();
    try {
      const res = await fetch(`/api/public/duty-lookup?${p.toString()}`);
      if (!res.ok) throw new Error(String(res.status));
      applyDirectResult(await res.json());
    } catch {
      clearResult();
      setLookupMsg(t.lookupFailed);
    } finally {
      setLookingUp(false);
    }
  };

  /* Re-run the lookup when the Section 232 inputs (or origin / entry
     date, which drive the special tiers) change after an HTS is known. */
  const metalFx = useRef(false);
  useEffect(() => {
    if (!metalFx.current) {
      metalFx.current = true;
      return;
    }
    const digits = hts.replace(/[^0-9]/g, "");
    if (digits.length >= 6) void lookupDirect(digits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metalSel, metalWeight, metalOrigin, usContent, origin, entryDate]);

  const lookupWithText = async (text: string) => {
    const q = text.trim();
    const code = q.replace(/[^0-9]/g, "");
    setLookingUp(true);
    setLookupMsg("");
    setCandidates([]);
    clearResult();
    try {
      if (code.length >= 6) {
        await lookupDirect(code);
        return;
      }
      if (!q) {
        setLookupMsg(t.needInput);
        return;
      }
      const res = await fetch(
        `/api/public/duty-lookup?description=${encodeURIComponent(q)}&origin=${encodeURIComponent(origin)}`
      );
      const data = await res.json();
      const cs: Candidate[] = (data.candidates ?? []).slice(0, 5);
      setCandidates(cs);
      setLookupMsg(cs.length ? t.pickCandidate : t.notFound);
    } catch {
      clearResult();
      setLookupMsg(t.lookupFailed);
    } finally {
      setLookingUp(false);
    }
  };

  const doLookup = () => {
    closeAc();
    lookupWithText(query);
  };

  /* Digits-only autocomplete (product names keep submit search).
     Debounced 200ms; stale responses dropped via sequence counter. */
  const onQueryChange = (v: string) => {
    setQuery(v);
    if (resultValid || hts) { clearResult(); setLookupMsg(""); }
    const digits = v.replace(/[^0-9]/g, "");
    if (!/^[\d.\s]+$/.test(v.trim()) || digits.length < 4 || digits.length >= 10) {
      closeAc();
      return;
    }
    if (acTimer.current) clearTimeout(acTimer.current);
    const seq = ++acSeq.current;
    acTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/public/hts-autocomplete?prefix=${digits}`);
        const data = await res.json();
        if (seq !== acSeq.current) return;
        const items: AcItem[] = data.results ?? [];
        setAcItems(items);
        setAcSource(data.source ?? "");
        setAcIndex(-1);
        setAcOpen(items.length > 0);
      } catch {
        if (seq === acSeq.current) closeAc();
      }
    }, 200);
  };

  const selectAc = (item: AcItem) => {
    closeAc();
    setQuery(item.hts_no);
    setCandidates([]);
    void lookupDirect(item.hts_no.replace(/[^0-9]/g, ""));
  };

  const onQueryKeyDown = (e: React.KeyboardEvent) => {
    if (acOpen && acItems.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setAcIndex((i) => Math.min(i + 1, acItems.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setAcIndex((i) => Math.max(i - 1, -1));
        return;
      }
      if (e.key === "Escape") {
        closeAc();
        return;
      }
      if (e.key === "Enter" && acIndex >= 0) {
        e.preventDefault();
        selectAc(acItems[acIndex]);
        return;
      }
    }
    if (e.key === "Enter") doLookup();
  };

  const pickCandidate = async (c: Candidate) => {
    setQuery(c.hts_no);
    setCandidates([]);
    setLookingUp(true);
    try {
      await lookupDirect(c.hts_no.replace(/[^0-9]/g, ""));
    } finally {
      setLookingUp(false);
    }
  };

  /* ---- import a commercial document: auto-fill product fields ---- */
  const onImportFile = async (f: File | undefined) => {
    if (!f) return;
    setImporting(true);
    setImportMsg("");
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch("/api/public/extract", { method: "POST", body: form });
      const data = await res.json();
      if (!data.ok) {
        setImportMsg(
          t[data.error === "no_text" ? "importNoText" : data.error === "too_big" ? "importTooBig" : "importFail"]
        );
        return;
      }
      if (data.productName) setQuery(data.productName);
      if (data.origin) setOrigin(data.origin);
      if (data.invValue) setValue(String(data.invValue));
      setImportMsg(t.importOk.replace("%N%", String(data.lineCount ?? 1)));
      if (data.hts) {
        const digits = String(data.hts).replace(/[^0-9]/g, "");
        setQuery(data.hts);
        setLookingUp(true);
        try {
          await lookupDirect(digits);
        } finally {
          setLookingUp(false);
        }
      } else if (data.htsCandidates?.length) {
        setCandidates(
          data.htsCandidates.map((c: any) => ({ ...c, rate_text: null, score: 0 }))
        );
        setLookupMsg(t.pickCandidate);
      }
    } catch {
      setImportMsg(t.importFail);
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const resetForm = () => {
    setQuery(""); setHts(""); setHtsDesc(""); setValue("");
    setFreight(""); setInsurance("");
    setOrigin("China"); setMode("ocean"); setEntryDate(todayStr());
    setExclDonation(false); setLookupMsg(""); setCandidates([]);
    setSuggestions([]); setMfnRate(null); setMfnText(""); setMfnSpecific(null); setQty("");
    setSpecialRates([]); setProgram("");
    setMetalSel(""); setMetalWeight(""); setMetalOrigin(""); setUsContent("");
    setImportMsg(""); setCopied(false); setResultValid(false); closeAc();
  };

  const sendResults = async () => {
    if (!resultValid || lookingUp) return;
    const linesTxt = calc.lines
      .map((l) => `${l.code} — ${l.label}: ${l.rate ?? l.rateText ?? ""}% = ${usd(l.amount)}`)
      .join("\n");
    const txt =
      `NIEL COS duty estimate (${entryDate})\n` +
      `HTS ${hts || "—"} · origin ${origin} · value ${usd(calc.v)}\n` +
      `${linesTxt}\n` +
      `Total duties ${usd(calc.duties)} (${calc.totalRate.toFixed(2)}%)\n` +
      (calc.freightAmt > 0 ? `International freight ${usd(calc.freightAmt)}\n` : "") +
      (calc.insuranceAmt > 0 ? `Cargo insurance ${usd(calc.insuranceAmt)}\n` : "") +
      `HMF ${usd(calc.hmf)} · MPF ${usd(calc.mpf)}\n` +
      `Landed cost ${usd(calc.landed)}\n${t.disclaimerShort}`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const inputCls =
    "w-full rounded-xl border border-line bg-white px-4 py-2.5 text-[15px] text-ink placeholder:text-faint focus:border-brand focus:outline-none";
  const lblCls = "mb-1.5 block text-[13.5px] font-semibold text-ink";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* ================= Calculator ================= */}
      <div className="min-w-0 rounded-2xl bg-slate-50/80 p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-ink">{t.calcTitle}</h2>
          <button
            onClick={resetForm}
            className="rounded-lg border border-brand/60 px-4 py-1.5 text-[13.5px] font-semibold text-brand hover:bg-brand-tint"
          >
            {t.resetForm}
          </button>
        </div>

        {/* import document */}
        <div className="mb-6">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="rounded-full border-2 border-dashed border-brand/50 px-5 py-2 text-[13.5px] font-bold text-brand hover:border-brand hover:bg-brand-tint/40 disabled:opacity-50"
          >
            {importing ? t.importing : `📄 ${t.importBtn}`}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.xlsx,.xls,.docx"
            className="hidden"
            onChange={(e) => onImportFile(e.target.files?.[0])}
          />
          <p className="mt-2 text-[12px] text-faint">{t.importHint}</p>
          {importMsg && <p className="mt-1 text-[12.5px] font-medium text-ink-soft">{importMsg}</p>}
        </div>

        <div className="grid gap-5">
          {/* product / HTS search */}
          <div>
            <label className={lblCls}>{t.searchLabel}</label>
            <div
              className="relative"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) closeAc();
              }}
            >
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint">⌕</span>
              <input
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                onKeyDown={onQueryKeyDown}
                placeholder={t.searchPh}
                role="combobox"
                aria-expanded={acOpen}
                aria-controls="hts-autocomplete"
                autoComplete="off"
                className={`${inputCls} pl-10 pr-10`}
              />
              {query && (
                <button
                  onClick={() => { setQuery(""); setCandidates([]); clearResult(); setLookupMsg(""); closeAc(); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                  aria-label={t.clearSearch}
                >
                  ✕
                </button>
              )}
              {acOpen && acItems.length > 0 && (
                <div
                  id="hts-autocomplete"
                  role="listbox"
                  className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-line bg-white shadow-lg"
                >
                  <p className="border-b border-line px-4 py-2 text-[11.5px] font-semibold text-faint">
                    {acSource === "statistical" ? t.acNote10 : t.acNote8}
                  </p>
                  {acItems.map((item, i) => (
                    <button
                      key={item.hts_no}
                      role="option"
                      aria-selected={i === acIndex}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setAcIndex(i)}
                      onClick={() => selectAc(item)}
                      className={`block w-full border-b border-line/60 px-4 py-2.5 text-left text-[13px] leading-snug last:border-b-0 ${
                        i === acIndex ? "bg-brand-tint/70" : "bg-white"
                      }`}
                    >
                      <span className="font-mono font-bold text-brand">{item.hts_no}</span>
                      <span className="text-ink-soft">: {item.description}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={doLookup}
              disabled={lookingUp}
              className="mt-3 rounded-full bg-brand px-5 py-2 text-[13.5px] font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {lookingUp ? t.lookingUp : `🔍 ${t.lookup}`}
            </button>
            {lookupMsg && <p className="mt-2 text-[12.5px] font-medium text-ink-soft">{lookupMsg}</p>}
            {candidates.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {candidates.map((c) => (
                  <button
                    key={c.hts_no}
                    onClick={() => pickCandidate(c)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-left text-[12.5px] shadow-sm hover:bg-brand-tint/60"
                  >
                    <span>
                      <span className="font-mono font-bold text-brand">{c.hts_no}</span>
                      <span className="ml-2 text-ink-soft">{c.description}</span>
                    </span>
                    <span className="shrink-0 font-bold text-ink">
                      {c.rate != null ? `${c.rate}%` : c.rate_text ?? ""}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {htsDesc && (
              <div className="mt-3 rounded-lg bg-white px-4 py-3 text-[13.5px] text-ink shadow-sm">
                {htsDesc}
              </div>
            )}
            {warnings.map((w, i) => (
              <p key={i} className="mt-2 text-[12.5px] font-medium text-amber-700">
                ⚠️ {zh ? w.text_zh || w.note_cn || w.note || w.text : w.text || w.note || w.note_cn || w.text_zh}
              </p>
            ))}
          </div>

          {/* value */}
          <div>
            <label className={lblCls}>{t.valueLabel}</label>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="10000"
              inputMode="decimal"
              className={inputCls}
            />
          </div>

          {/* international freight + insurance (landed cost only) */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={lblCls}>{t.freightLabel}</label>
              <input
                value={freight}
                onChange={(e) => setFreight(e.target.value)}
                placeholder="0"
                inputMode="decimal"
                className={inputCls}
              />
            </div>
            <div>
              <label className={lblCls}>{t.insuranceLabel}</label>
              <input
                value={insurance}
                onChange={(e) => setInsurance(e.target.value)}
                placeholder="0"
                inputMode="decimal"
                className={inputCls}
              />
            </div>
          </div>
          <p className="-mt-3 text-[12px] text-faint">{t.freightHint}</p>

          {mfnSpecific && (
            <div>
              <label className={lblCls}>
                {t.qtyLabel} ({unitLabel(mfnSpecific.unit)})
              </label>
              <input
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder={t.qtyPh}
                inputMode="decimal"
                className={inputCls}
              />
              <p className="mt-1.5 text-[12px] text-faint">
                {t.qtyHint.replace("%RATE%", mfnSpecific.raw)}
              </p>
            </div>
          )}

          {/* origin */}
          <div>
            <label className={lblCls}>{t.originLabel}</label>
            <select
              value={origin}
              onChange={(e) => { setOrigin(e.target.value); setProgram(""); }}
              className={inputCls}
            >
              {ORIGINS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* import program (FTA preference) — offered only when the
              current HTS line grants this origin's program a rate */}
          {programOptions.length > 0 && (
            <div>
              <label className={lblCls}>{t.programLabel}</label>
              <select
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className={inputCls}
              >
                <option value="">{t.programNone}</option>
                {programOptions.map((o) => (
                  <option key={o.spi} value={o.spi}>
                    {t[o.labelKey] || o.spi}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[12px] text-faint">{t.programNote}</p>
            </div>
          )}

          {/* mode */}
          <div>
            <label className={lblCls}>{t.modeLabel}</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "ocean" | "air")}
              className={inputCls}
            >
              <option value="ocean">🚢 {t.modeOcean}</option>
              <option value="air">✈️ {t.modeAir}</option>
            </select>
          </div>

          {/* entry date */}
          <div>
            <label className={lblCls}>{t.entryDateLabel}</label>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Section 232 metals (shown when the HTS touches the regime) */}
          {show232Panel && (
            <div className="rounded-xl border border-line bg-white px-4 py-3">
              <p className={lblCls}>{t.m232Title}</p>
              <div className="grid gap-3">
                <div>
                  <label className={lblCls}>{t.m232Metal}</label>
                  <select
                    value={metalSel}
                    onChange={(e) => setMetalSel(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">{t.m232None}</option>
                    <option value="steel">{t.mSteel}</option>
                    <option value="aluminum">{t.mAluminum}</option>
                    <option value="copper">{t.mCopper}</option>
                  </select>
                </div>
                <div>
                  <label className={lblCls}>{t.m232Weight}</label>
                  <input
                    value={metalWeight}
                    onChange={(e) => setMetalWeight(e.target.value)}
                    placeholder={t.m232WeightPh}
                    inputMode="decimal"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={lblCls}>{t.m232Origin}</label>
                  <select
                    value={metalOrigin}
                    onChange={(e) => setMetalOrigin(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">{t.m232None}</option>
                    {["United States", ...ORIGINS].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {(origin === "Canada" || origin === "Mexico") && (
                  <div>
                    <label className={lblCls}>{t.m232UsContent}</label>
                    <input
                      value={usContent}
                      onChange={(e) => setUsContent(e.target.value)}
                      placeholder={t.m232WeightPh}
                      inputMode="decimal"
                      className={inputCls}
                    />
                  </div>
                )}
              </div>
              <p className="mt-2 text-[12px] text-faint">{t.m232Hint}</p>
            </div>
          )}

          {/* exclusions — only when an actual 301-FL line is present */}
          {has301FL && (
          <div>
            <label className={lblCls}>{t.exclTitle}</label>
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${
                exclDonation ? "border-brand bg-brand-tint/50" : "border-line bg-white"
              }`}
            >
              <input
                type="checkbox"
                checked={exclDonation}
                onChange={(e) => setExclDonation(e.target.checked)}
                className="mt-1 h-4 w-4 accent-brand"
              />
              <span>
                <span className="flex flex-wrap items-center gap-2 font-mono text-[13px] font-bold text-ink">
                  9903.05.91
                  <span
                    className={`rounded-full px-2 py-0.5 font-sans text-[11px] font-bold ${
                      exclDonation ? "bg-brand text-white" : "bg-red-50 text-red-600"
                    }`}
                  >
                    {exclDonation ? t.applied : t.notApplied}
                  </span>
                </span>
                <span className="mt-0.5 block font-sans text-[12.5px] text-ink-soft">
                  {t.exclDonationDesc}
                </span>
              </span>
            </label>
            <p className="mt-1.5 text-[12px] text-faint">{t.exclNote}</p>
          </div>
          )}
        </div>
      </div>

      {/* ================= Results ================= */}
      <div className="min-w-0 rounded-2xl bg-slate-50/80 p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-ink">{t.resultsTitle}</h2>
          <button
            onClick={sendResults}
            disabled={!resultValid || lookingUp}
            className="rounded-lg bg-brand px-4 py-1.5 text-[13.5px] font-bold text-white hover:bg-brand-dark disabled:opacity-40"
          >
            {copied ? `✓ ${t.copied}` : `➤ ${t.sendResults}`}
          </button>
        </div>

        {/* AD/CVD notice — only after a matched HTS/origin lookup */}
        {resultValid && (
        <div className="mb-5 rounded-xl border border-brand/30 bg-white p-4 text-[13px] leading-relaxed text-ink">
          <p className="font-semibold text-brand">ⓘ {t.adTitle}</p>
          <a href={`/${locale}/contact?source=landed-cost&type=quote&service=customs&hts=${encodeURIComponent(hts || query)}&origin=${encodeURIComponent(origin)}`} className="mt-1 inline-block font-semibold text-brand underline">
            {t.adCta}
          </a>
        </div>
        )}

        {/* big rate */}
        <div className="rounded-2xl border border-line bg-white p-6">
          <p className="text-[13.5px] font-medium text-ink-soft">{t.dutyRateLabel}</p>
          {resultValid ? (
            <p className="mt-1 text-[52px] font-bold leading-none tracking-tight text-brand">
              {calc.totalRate.toFixed(2)}
              <span className="text-[28px]">%</span>
            </p>
          ) : (
            <p className="mt-1 text-[28px] font-bold leading-tight text-faint">{t.pending}</p>
          )}
          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-[14px] font-bold text-ink">{t.totalDutiesLabel}</span>
            <span className="text-[18px] font-bold text-brand">{resultValid ? usd(calc.duties) : t.pending}</span>
          </div>
        </div>

        {!resultValid && (
          <p className="mt-4 text-[12.5px] text-faint">{t.resultPending}</p>
        )}
        {/* cost breakdown */}
        <div className="mt-4 rounded-2xl border border-line bg-white p-6">
          <p className="mb-3 text-[13.5px] font-medium text-ink-soft">{t.costTitle}</p>
          <dl className="space-y-2.5 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.baseCost}</dt>
              <dd className="font-semibold text-ink">{usd(calc.v)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.totalDutiesLabel}</dt>
              <dd className="font-semibold text-ink">{resultValid ? usd(calc.duties) : t.pending}</dd>
            </div>
            {mode === "ocean" && (
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t.hmfRow}</dt>
                <dd className="font-semibold text-ink">{resultValid ? usd(calc.hmf) : t.pending}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-soft">
                {t.mpfRow}
                <span className="ml-1 text-[12px] text-faint">({sched.fy})</span>
              </dt>
              <dd className="font-semibold text-ink">{resultValid ? usd(calc.mpf) : t.pending}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2.5">
              <dt className="font-semibold text-ink">{t.preLogistics}</dt>
              <dd className="font-bold text-ink">{resultValid ? usd(calc.preLogistics) : t.pending}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.freightRow}</dt>
              <dd className="font-semibold text-ink">{calc.freightAmt > 0 ? usd(calc.freightAmt) : t.pending}</dd>
            </div>
            {calc.insuranceAmt > 0 && (
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t.insuranceRow}</dt>
                <dd className="font-semibold text-ink">{usd(calc.insuranceAmt)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-3">
              <dt className="font-bold text-ink">{t.landedCost}</dt>
              <dd className="text-[20px] font-bold text-brand">
                {resultValid ? usd(calc.landed) : t.pending}
                {resultValid && calc.freightAmt === 0 && (
                  <span className="ml-1 text-[12px] font-semibold text-faint">+ {t.freightRow}: {t.pending}</span>
                )}
              </dd>
            </div>
          </dl>
        </div>

        {/* line items */}
        {resultValid && calc.lines.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-[14px] font-bold text-ink">{t.lineTitle.replace("%N%", "1")}</p>
              <p className="text-[13px] text-ink-soft">{t.lineValue.replace("%V%", usd(calc.v))}</p>
            </div>
            <div className="space-y-2">
              {calc.lines.map((l, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-xl bg-violet-50/70 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[13px] font-bold text-ink underline decoration-dotted">
                      {l.code}
                    </p>
                    <p className="truncate text-[12.5px] text-ink-soft">{l.label}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-5">
                    <span className="text-[13.5px] font-semibold text-ink">
                      {l.rate != null ? (l.rate === 0 ? t.free : `${l.rate}%`) : l.rateText ?? t.pending}
                    </span>
                    <span className="w-20 text-right text-[13.5px] font-bold text-ink">
                      {usd(l.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="mt-6 rounded-xl bg-amber-50 p-4 text-[12.5px] leading-relaxed text-amber-800">
          {t.disclaimer}
        </p>
        {resultValid && !lookingUp && (
          <FunnelCtas locale={locale} hts={hts} description={query} />
        )}
      </div>
    </div>
  );
}

/* useSearchParams requires a Suspense boundary under the app router. */
export default function DutyEstimator(props: { t: T; locale: string }) {
  return (
    <Suspense>
      <DutyEstimatorInner {...props} />
    </Suspense>
  );
}
