"use client";

import { useEffect, useMemo, useState } from "react";
import Reveal from "./Reveal";

type Update = {
  id: string;
  title: string;
  title_zh: string | null;
  body: string;
  body_zh: string | null;
  source: string | null;
  url: string | null;
  fr_document_number: string | null;
  published_date: string | null;
  effective_date: string | null;
  applicability_start: string | null;
  applicability_end: string | null;
  expiration_date: string | null;
  comment_deadline: string | null;
  status: string | null;
  kind: string | null;
  agency: string | null;
  pdf_url: string | null;
  affected_hts: string[];
  chapter99: string[];
  origins: string[];
  duty_change: string | null;
  required_action: string | null;
};

export type RegLabels = {
  empty: string; expand: string; collapse: string; official: string;
  effectiveOn: string; updatedWeekly: string; disclaimer: string;
  publishedOn: string; applicability: string; commentDeadline: string;
  expiration: string; unknown: string; lastSync: string; latestImport: string;
  searchPlaceholder: string; allStatuses: string; allAgencies: string;
  legalChange: string; advisory: string; officialPdf: string;
  loadingFullText: string; fullTextFailed: string;
  affectedHts: string; chapter99: string; origins: string;
  dutyChange: string; requiredAction: string; status: Record<string, string>;
};

const STATUS_STYLE: Record<string, string> = {
  Effective: "bg-emerald-100 text-emerald-800",
  Final: "bg-blue-100 text-blue-800",
  Proposed: "bg-amber-100 text-amber-800",
  Investigation: "bg-purple-100 text-purple-800",
  Suspended: "bg-orange-100 text-orange-800",
  Expired: "bg-gray-200 text-gray-600",
};

export default function RegulatoryList({ t, locale }: { t: RegLabels; locale: string }) {
  const [items, setItems] = useState<Update[] | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [lastSyncExact, setLastSyncExact] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [fullText, setFullText] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("");

  useEffect(() => {
    fetch("/api/public/compliance-updates")
      .then((r) => r.json())
      .then((j) => {
        setItems(j.updates ?? []);
        setLastSync(j.last_sync ?? null);
        setLastSyncExact(!!j.last_sync_exact);
      })
      .catch(() => setItems([]));
  }, []);

  const preferZh = locale.startsWith("zh");
  const agencies = useMemo(
    () => [...new Set((items ?? []).map((u) => u.agency).filter(Boolean))] as string[],
    [items],
  );
  const statuses = useMemo(
    () => [...new Set((items ?? []).map((u) => u.status).filter(Boolean))] as string[],
    [items],
  );
  const filtered = (items ?? []).filter((u) => {
    if (statusFilter && u.status !== statusFilter) return false;
    if (agencyFilter && u.agency !== agencyFilter) return false;
    if (query) {
      const hay = `${u.title} ${u.title_zh ?? ""} ${u.body} ${u.affected_hts.join(" ")} ${u.origins.join(" ")}`.toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  async function toggle(u: Update) {
    if (openId === u.id) { setOpenId(null); return; }
    setOpenId(u.id);
    if (u.fr_document_number && !fullText[u.id]) {
      setLoadingId(u.id);
      try {
        const r = await fetch(`/api/public/compliance-updates/fulltext?doc=${u.fr_document_number}`);
        const j = await r.json();
        setFullText((m) => ({ ...m, [u.id]: j.text ?? "" }));
      } catch {
        setFullText((m) => ({ ...m, [u.id]: "" }));
      } finally {
        setLoadingId(null);
      }
    }
  }

  if (items === null) {
    return (
      <div className="mx-auto mt-12 max-w-4xl space-y-4" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="dash-card animate-pulse p-6">
            <div className="h-4 w-2/3 rounded bg-line-soft" />
            <div className="mt-3 h-3 w-full rounded bg-line-soft" />
          </div>
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return <p className="py-16 text-center text-[15px] text-muted">{t.empty}</p>;
  }

  const dateRow = (label: string, value: string | null) => (
    <div className="flex gap-2">
      <dt className="shrink-0 font-semibold text-ink-soft">{label}:</dt>
      <dd className={value ? "text-muted" : "text-faint italic"}>{value ?? t.unknown}</dd>
    </div>
  );

  return (
    <div className="mx-auto mt-12 max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-1.5 text-[12.5px] font-semibold text-ink-soft shadow-card">
          <span className="pulse-dot h-2 w-2 rounded-full bg-ok" />
          {lastSync
            ? `${lastSyncExact ? t.lastSync : t.latestImport}: ${new Date(lastSync).toLocaleString(locale)} · Federal Register`
            : t.updatedWeekly}
        </p>
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="min-w-52 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-[13.5px]"
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-line bg-white px-3 py-2 text-[13.5px]">
          <option value="">{t.allStatuses}</option>
          {statuses.map((s) => <option key={s} value={s}>{t.status[s] ?? s}</option>)}
        </select>
        <select value={agencyFilter} onChange={(e) => setAgencyFilter(e.target.value)}
          className="rounded-lg border border-line bg-white px-3 py-2 text-[13.5px]">
          <option value="">{t.allAgencies}</option>
          {agencies.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div className="space-y-4">
        {filtered.map((u, i) => {
          const title = preferZh && u.title_zh ? u.title_zh : u.title;
          const body = preferZh && u.body_zh ? u.body_zh : u.body;
          const isOpen = openId === u.id;
          const applicability = u.applicability_start
            ? u.applicability_end
              ? `${u.applicability_start} – ${u.applicability_end}`
              : `from ${u.applicability_start}`
            : null;
          return (
            <Reveal key={u.id} delay={Math.min(i, 5) * 60}>
              <article className="dash-card p-6 sm:p-7">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {u.status && (
                    <span className={`rounded-full px-2.5 py-1 font-bold ${STATUS_STYLE[u.status] ?? "bg-brand-tint text-brand"}`}>
                      {t.status[u.status] ?? u.status}
                    </span>
                  )}
                  {u.kind && (
                    <span className="rounded-full border border-line px-2.5 py-1 font-semibold text-ink-soft">
                      {u.kind === "legal_change" ? t.legalChange : t.advisory}
                    </span>
                  )}
                  {u.agency && <span className="font-medium text-faint">{u.agency}</span>}
                  {u.fr_document_number && <span className="text-faint">FR {u.fr_document_number}</span>}
                </div>
                <h3 className="mt-3 text-[17px] font-bold leading-snug text-ink">{title}</h3>
                <dl className="mt-3 grid gap-x-6 gap-y-1 text-[12.5px] sm:grid-cols-2">
                  {dateRow(t.publishedOn, u.published_date)}
                  {dateRow(t.effectiveOn, u.effective_date)}
                  {dateRow(t.applicability, applicability)}
                  {u.comment_deadline && dateRow(t.commentDeadline, u.comment_deadline)}
                  {u.expiration_date && dateRow(t.expiration, u.expiration_date)}
                </dl>
                {body && <p className="mt-3 text-[14px] leading-relaxed text-muted">{body}</p>}
                {(u.affected_hts.length > 0 || u.chapter99.length > 0 || u.origins.length > 0 || u.duty_change || u.required_action) && (
                  <dl className="mt-3 space-y-1 border-t border-line-soft pt-3 text-[12.5px]">
                    {u.affected_hts.length > 0 && dateRow(t.affectedHts, u.affected_hts.join(", "))}
                    {u.chapter99.length > 0 && dateRow(t.chapter99, u.chapter99.join(", "))}
                    {u.origins.length > 0 && dateRow(t.origins, u.origins.join(", "))}
                    {u.duty_change && dateRow(t.dutyChange, u.duty_change)}
                    {u.required_action && dateRow(t.requiredAction, u.required_action)}
                  </dl>
                )}
                {isOpen && (
                  <div className="mt-4 max-h-[32rem] overflow-auto rounded-lg bg-gray-50 p-4">
                    {loadingId === u.id ? (
                      <p className="text-[13px] text-muted">{t.loadingFullText}</p>
                    ) : fullText[u.id] ? (
                      <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-ink-soft">{fullText[u.id]}</pre>
                    ) : (
                      <p className="text-[13px] text-muted">{t.fullTextFailed}</p>
                    )}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <button type="button" onClick={() => toggle(u)}
                    className="text-[13.5px] font-bold text-brand hover:underline">
                    {isOpen ? t.collapse : t.expand} {isOpen ? "↑" : "↓"}
                  </button>
                  {u.url && (
                    <a href={u.url} target="_blank" rel="noopener noreferrer"
                      className="text-[13.5px] font-bold text-ink-soft hover:text-brand">
                      {t.official} ↗
                    </a>
                  )}
                  {u.pdf_url && (
                    <a href={u.pdf_url} target="_blank" rel="noopener noreferrer"
                      className="text-[13.5px] font-bold text-ink-soft hover:text-brand">
                      {t.officialPdf} ↗
                    </a>
                  )}
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
      <p className="mx-auto mt-10 max-w-2xl text-center text-[12.5px] leading-relaxed text-faint">
        {t.disclaimer}
      </p>
    </div>
  );
}
