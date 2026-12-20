import { NextResponse } from "next/server";

/**
 * Welcome email after signup (Resend). Anti-abuse: honeypot + 3s trap +
 * per-IP rate limit, same pattern as other public endpoints. Only sends
 * the fixed welcome template to the supplied address.
 */
const hits = new Map<string, number[]>();

const COPY = {
  en: {
    subject: "Welcome to NIEL COS — your trade workspace is ready",
    hi: (n: string) => `Hi ${n},`,
    intro:
      "Welcome aboard. Your NIEL COS workspace is ready — customs intelligence, duty calculation, AD/CVD screening and logistics in one place.",
    cta: "Open your workspace",
    stepsTitle: "Start with three quick wins:",
    steps: [
      ["1. Check a duty rate", "Enter an HTS code and origin to see every duty layer stacked — MFN, Section 301, Section 232 and more."],
      ["2. Screen AD/CVD risk", "Search 850+ active antidumping and countervailing duty orders before you commit to a supplier."],
      ["3. Build your product library", "Save products with their HTS codes so quotes, bookings and compliance checks reuse them."],
    ],
    outro: "Questions? Just reply to this email — a real person reads it.",
    sign: "The NIEL COS Team",
    entity: "NIEL COS is operated by Niel Supply Chain LLC. Customs filings are handled by licensed partner brokers.",
  },
  zh: {
    subject: "欢迎来到 NIEL COS — 您的工作台已就绪",
    hi: (n: string) => `${n} 您好，`,
    intro:
      "欢迎加入。您的 NIEL COS 工作台已就绪——关税测算、AD/CVD 风险筛查、海关情报与物流服务，一个账号全搞定。",
    cta: "打开我的工作台",
    stepsTitle: "先做三件小事：",
    steps: [
      ["1. 查一个关税税率", "输入 HTS 税号和原产国，看清每一层税：MFN、301、232 等逐层叠加。"],
      ["2. 筛查 AD/CVD 风险", "下单前先查 850+ 现行反倾销/反补贴令，避免整票货的保证金风险。"],
      ["3. 建您的产品库", "把产品和税号存下来，报价、订舱、合规筛查直接复用。"],
    ],
    outro: "有问题直接回复这封邮件，真人回复。",
    sign: "NIEL COS 团队",
    entity: "NIEL COS 由 Niel Supply Chain LLC 运营；报关申报由持牌合作报关行办理。",
  },
} as const;

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (arr.length >= 5) return NextResponse.json({ ok: false }, { status: 429 });
  arr.push(now);
  hits.set(ip, arr);

  let body: { name?: string; email?: string; locale?: string; website?: string; startedAt?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ ok: true }); // honeypot fake success
  if (!body.startedAt || now - body.startedAt < 3000) return NextResponse.json({ ok: true });
  const email = (body.email ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ ok: false }, { status: 400 });
  const name = (body.name ?? "").trim().slice(0, 60) || "there";
  const zh = (body.locale ?? "").startsWith("zh");
  const c = zh ? COPY.zh : COPY.en;
  const loc = zh ? "zh-CN" : "en";

  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ ok: true, skipped: true });

  const stepsHtml = c.steps
    .map(([t, d]) => `<p style="margin:0 0 14px"><strong>${t}</strong><br/><span style="color:#475569">${d}</span></p>`)
    .join("");
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#0f172a">
<p style="font-size:15px;margin:0 0 16px">${c.hi(name)}</p>
<p style="font-size:15px;line-height:1.6;margin:0 0 24px">${c.intro}</p>
<p style="text-align:center;margin:0 0 28px"><a href="https://www.nielcos.ai/${loc}/app" style="display:inline-block;background:#092546;color:#fff;text-decoration:none;font-weight:600;padding:13px 30px;border-radius:12px">${c.cta}</a></p>
<p style="font-size:15px;font-weight:700;margin:0 0 12px">${c.stepsTitle}</p>
${stepsHtml}
<p style="font-size:15px;margin:20px 0 4px">${c.outro}</p>
<p style="font-size:15px;margin:0 0 28px">${c.sign}</p>
<p style="font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:14px;margin:0">${c.entity}</p>
</div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.WELCOME_FROM || "NIEL COS <notifications@nielcos.ai>",
        to: email,
        reply_to: "support@nielcos.ai",
        subject: c.subject,
        html,
      }),
    });
    if (!res.ok) console.error("welcome email failed:", res.status, await res.text());
  } catch (e) {
    console.error("welcome email error:", e);
  }
  return NextResponse.json({ ok: true });
}
