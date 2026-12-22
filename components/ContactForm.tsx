"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

/* Unified inquiry entry: quote / demo / support / API.
   Submits to /api/public/demo-request (stored in demo_requests, operator
   emailed). Accepts prefill params from the free tools, e.g.
   /contact?source=landed-cost&type=quote&service=freight&hts=3924.90.56
   Anti-bot: honeypot + 3s time trap (server) + duplicate-submit guard. */

type InquiryType = "quote" | "demo" | "support" | "api";

const SERVICE_KEYS = [
  ["freight", "svcFreight"],
  ["customs", "svcCustoms"],
  ["drayage", "svcDrayage"],
  ["warehouse", "svcWarehouse"],
  ["insurance", "svcInsurance"],
] as const;

const ENTITY_BY_SERVICE: Record<string, string> = {
  freight: "Niel Supply Chain",
  customs: "Niel Customs (via verified licensed partners)",
  drayage: "JOMA Logistics",
  warehouse: "Niel Supply Chain (warehouse operations)",
  insurance: "Niel Insurance Agency LLC",
};

/* Free-tool source -> default entry + preselected service. */
const SOURCE_MAP: Record<string, { type: InquiryType; service?: string }> = {
  "landed-cost": { type: "quote", service: "freight" },
  "hs-lookup": { type: "quote", service: "customs" },
  "ad-cvd-checker": { type: "quote", service: "customs" },
  tracking: { type: "quote", service: "drayage" },
  insurance: { type: "quote", service: "insurance" },
  bond: { type: "quote", service: "insurance" },
  developers: { type: "api" },
};

export default function ContactForm({ locale = "en" }: { locale?: string }) {
  const t = useTranslations("contact.form");
  const te = useTranslations("contact.entries");
  const [type, setType] = useState<InquiryType>("quote");
  const [services, setServices] = useState<string[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  const [status, setStatus] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [inquiryId, setInquiryId] = useState("");
  const [assigned, setAssigned] = useState("");
  const [context, setContext] = useState("");
  const [source, setSource] = useState("");
  const [prefill, setPrefill] = useState<Record<string, string>>({});
  const startedAtRef = useRef(Date.now());

  /* Prefill from free-tool links (client-side, static page safe). */
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const src = (p.get("source") ?? "").slice(0, 80);
    const mapped = SOURCE_MAP[src];
    const typeParam = p.get("type");
    if (typeParam === "quote" || typeParam === "demo" || typeParam === "support" || typeParam === "api") {
      setType(typeParam);
    } else if (mapped) {
      setType(mapped.type);
    }
    const svc = p.get("service") ?? mapped?.service;
    if (svc && SERVICE_KEYS.some(([k]) => k === svc)) setServices([svc]);
    if (src) setSource(src);
    const ctxParts = [
      src || null,
      p.get("hts") ? `HTS ${p.get("hts")}` : null,
      p.get("product"),
      p.get("cargo"),
      p.get("ref") ?? p.get("container") ?? p.get("mbl"),
      p.get("origin") && p.get("destination")
        ? `${p.get("origin")} → ${p.get("destination")}`
        : null,
    ].filter(Boolean);
    if (ctxParts.length) setContext(ctxParts.join(" · ").slice(0, 300));
    const pf: Record<string, string> = {};
    for (const k of ["origin", "destination", "cargo", "reference"]) {
      const v = p.get(k) ?? (k === "reference" ? p.get("container") ?? p.get("mbl") : null);
      if (v) pf[k] = v.slice(0, 200);
    }
    if (p.get("hts") && !pf.cargo) pf.cargo = `HTS ${p.get("hts")}${p.get("product") ? ` — ${p.get("product")}` : ""}`;
    setPrefill(pf);
  }, []);

  const routedEntities =
    type === "quote" && services.length
      ? [...new Set(services.map((s) => ENTITY_BY_SERVICE[s]))]
      : type === "demo" || type === "api"
        ? ["NIEL COS"]
        : type === "support"
          ? ["NIEL COS Support"]
          : [];

  function toggle(list: string[], set: (v: string[]) => void, v: string) {
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending" || status === "sent") return;
    const fd = new FormData(e.currentTarget);
    if (type === "quote" && services.length === 0) {
      alert(t("requiredService"));
      return;
    }
    const details: Record<string, string> = {};
    for (const k of [
      "origin", "destination", "cargo", "cargoBasics",
      "teamSize", "reference", "issueType", "useCase", "integration",
    ]) {
      const v = fd.get(k);
      if (typeof v === "string" && v.trim()) details[k] = v.trim();
    }
    if (modules.length) details.modules = modules.join(", ");
    if (context) details.context = context;
    setStatus("sending");
    try {
      const res = await fetch("/api/public/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          company: fd.get("company"),
          email: fd.get("email"),
          message: fd.get("message"),
          website: fd.get("website"),
          startedAt: startedAtRef.current,
          locale,
          inquiryType: type,
          services,
          source: source || undefined,
          details,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(`inquiry failed: ${res.status}`);
      setInquiryId(data.inquiryId ?? "");
      setAssigned(data.assignedEntity ?? "");
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  const inputCls =
    "w-full rounded-xl border border-line bg-white px-4 py-3 text-[14.5px] text-ink placeholder:text-faint outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/20";
  const labelCls = "mb-1.5 block text-[12.5px] font-bold text-ink-soft";
  const chipCls = (on: boolean) =>
    `rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-all ${
      on
        ? "border-brand bg-brand text-white"
        : "border-line bg-white text-ink-soft hover:border-brand/50 hover:text-brand"
    }`;

  const entries: { key: InquiryType; title: string; desc: string }[] = [
    { key: "quote", title: te("quoteTitle"), desc: te("quoteDesc") },
    { key: "demo", title: te("demoTitle"), desc: te("demoDesc") },
    { key: "support", title: te("supportTitle"), desc: te("supportDesc") },
    { key: "api", title: te("apiTitle"), desc: te("apiDesc") },
  ];

  if (status === "sent") {
    return (
      <div className="dash-card space-y-4 p-7 text-center sm:p-8">
        <p className="text-xl font-bold tracking-tight text-ink">{t("sent")}</p>
        {inquiryId && (
          <p className="text-[14px] text-muted">
            {t("inquiryId")}:{" "}
            <span className="font-bold text-brand">{inquiryId}</span>
          </p>
        )}
        {assigned && (
          <p className="text-[13.5px] text-muted">
            {t("routedTo")}: {assigned}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setInquiryId("");
            startedAtRef.current = Date.now();
          }}
          className="rounded-full border border-brand/40 bg-white px-5 py-2.5 text-[13.5px] font-bold text-brand hover:bg-brand-tint/50"
        >
          {t("sendAnother")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="dash-card space-y-5 p-7 sm:p-8">
      <div>
        <p className="text-xl font-bold tracking-tight text-ink">{t("title")}</p>
        <p className="mt-1 text-[13.5px] text-muted">{t("sub")}</p>
      </div>

      {/* Four entry cards */}
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("title")}>
        {entries.map((en) => (
          <button
            key={en.key}
            type="button"
            role="radio"
            aria-checked={type === en.key}
            onClick={() => setType(en.key)}
            className={`rounded-2xl border p-4 text-left transition-all ${
              type === en.key
                ? "border-brand bg-brand-tint/40 ring-2 ring-brand/20"
                : "border-line bg-white hover:border-brand/40"
            }`}
          >
            <span className="block text-[14.5px] font-bold text-ink">{en.title}</span>
            <span className="mt-1 block text-[12.5px] leading-relaxed text-muted">{en.desc}</span>
          </button>
        ))}
      </div>

      {context && (
        <p className="rounded-lg bg-brand-tint px-4 py-2.5 text-[13px] font-semibold text-brand">
          {t("contextFrom")}: {context}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>{t("name")}</span>
          <input name="name" required className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>{t("company")}</span>
          <input name="company" required={type === "demo" || type === "api"} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <span className={labelCls}>{t("email")}</span>
        <input name="email" type="email" required className={inputCls} />
      </label>

      {type === "quote" && (
        <>
          <div>
            <span className={labelCls}>{t("services")}</span>
            <div className="flex flex-wrap gap-2">
              {SERVICE_KEYS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={services.includes(k)}
                  onClick={() => toggle(services, setServices, k)}
                  className={chipCls(services.includes(k))}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>{t("origin")}</span>
              <input name="origin" defaultValue={prefill.origin ?? ""} className={inputCls} />
            </label>
            <label className="block">
              <span className={labelCls}>{t("destination")}</span>
              <input name="destination" defaultValue={prefill.destination ?? ""} className={inputCls} />
            </label>
            <label className="block">
              <span className={labelCls}>{t("cargo")}</span>
              <input name="cargo" defaultValue={prefill.cargo ?? ""} className={inputCls} />
            </label>
            <label className="block">
              <span className={labelCls}>{t("cargoBasics")}</span>
              <input name="cargoBasics" className={inputCls} />
            </label>
          </div>
        </>
      )}

      {type === "demo" && (
        <>
          <label className="block">
            <span className={labelCls}>{t("teamSize")}</span>
            <select name="teamSize" className={inputCls} defaultValue="">
              <option value="" disabled>—</option>
              <option value="1-5">{t("team1")}</option>
              <option value="6-20">{t("team2")}</option>
              <option value="21-100">{t("team3")}</option>
              <option value="100+">{t("team4")}</option>
            </select>
          </label>
          <div>
            <span className={labelCls}>{t("modules")}</span>
            <div className="flex flex-wrap gap-2">
              {[
                ["customs", "modCustoms"],
                ["logistics", "modLogistics"],
                ["warehouse", "modWarehouse"],
                ["insurance", "modInsurance"],
                ["api", "modApi"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={modules.includes(k)}
                  onClick={() => toggle(modules, setModules, k)}
                  className={chipCls(modules.includes(k))}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {type === "support" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelCls}>{t("reference")}</span>
            <input name="reference" defaultValue={prefill.reference ?? ""} className={inputCls} />
          </label>
          <label className="block">
            <span className={labelCls}>{t("issueType")}</span>
            <select name="issueType" className={inputCls} defaultValue="order">
              <option value="order">{t("issueOrder")}</option>
              <option value="technical">{t("issueTech")}</option>
              <option value="billing">{t("issueBilling")}</option>
              <option value="other">{t("issueOther")}</option>
            </select>
          </label>
        </div>
      )}

      {type === "api" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelCls}>{t("integration")}</span>
            <select name="integration" className={inputCls} defaultValue="api">
              <option value="api">{t("intApi")}</option>
              <option value="edi">{t("intEdi")}</option>
              <option value="erp-tms-wms">{t("intErp")}</option>
              <option value="ecommerce">{t("intEcom")}</option>
              <option value="partnership">{t("intPartner")}</option>
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>{t("useCase")}</span>
            <input name="useCase" className={inputCls} />
          </label>
        </div>
      )}

      <label className="block">
        <span className={labelCls}>{t("message")}</span>
        <textarea
          name="message"
          rows={4}
          required={type !== "quote"}
          placeholder={
            type === "quote"
              ? t("messageQuote")
              : type === "demo"
                ? t("messageDemo")
                : type === "support"
                  ? t("messageSupport")
                  : t("messageApi")
          }
          className={`${inputCls} resize-none`}
        />
      </label>

      {routedEntities.length > 0 && (
        <p className="rounded-lg bg-slate-50 px-4 py-2.5 text-[12.5px] leading-relaxed text-muted">
          {t("routedTo")}: <span className="font-semibold text-ink">{routedEntities.join(" · ")}</span>
          <br />
          {t("routingNote")}
        </p>
      )}

      {/* Honeypot: hidden from humans, bots fill it and get a fake success. */}
      <div aria-hidden="true" className="pointer-events-none absolute h-0 overflow-hidden opacity-0">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <button
        type="submit"
        disabled={status === "sending"}
        className="w-full rounded-xl bg-brand py-3.5 text-[15px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.8)] transition-all hover:-translate-y-px hover:bg-brand-deep disabled:opacity-60 disabled:hover:translate-y-0"
      >
        {status === "sending" ? t("sending") : t("submit")}
      </button>
      {status === "error" && (
        <p className="rounded-lg bg-red-50 px-4 py-2.5 text-center text-[13px] font-semibold text-red-700">
          {t("fallback")}{" "}
          <a href="mailto:sales@nielcos.ai" className="underline">sales@nielcos.ai</a>
        </p>
      )}
      <p className="text-[12px] leading-relaxed text-faint">{t("privacy")}</p>
      <p className="text-center text-[12.5px] text-faint">{t("note")}</p>
    </form>
  );
}
