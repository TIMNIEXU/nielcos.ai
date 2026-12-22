import Link from "next/link";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CtaBand } from "@/components/Section";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/* Platform P0 rebuild (2026-12-21): product-UI panels built in code with
   labeled sample data instead of stock photos; no Reveal wrappers, so
   content is visible immediately (no threshold invisibility). Strings are
   inline per locale group (en / zh-CN / zh-TW; ja/ko/vi fall back to en)
   to avoid churn in the shared message files. */

type Loc = "en" | "zhCN" | "zhTW";
const pick = (locale: string): Loc =>
  locale === "zh-CN" ? "zhCN" : locale === "zh-TW" ? "zhTW" : "en";

const S = {
  en: {
    eyebrow: "The platform",
    titleA: "One system of record",
    titleB: "for global trade.",
    lead: "One System of Record for Global Trade",
    sub: "Manage products, orders, customs, freight, warehousing, insurance and payments in one connected operating system.",
    ctaDemo: "Explore Interactive Demo",
    ctaRequest: "Request a Demo",
    ctaOrder: "Start a Service Order",
    sample: "Sample Data",
    flowTitle: "Trade-to-Cash, end to end",
    flow: ["Product & Supplier", "Order", "Compliance", "Freight & Customs", "Delivery & Warehouse", "Billing & Payment", "Close"],
    flowNote: "One GTTID, document evidence, permissions, AI assistance and audit records run through every step. Enter at any point — customs-only, drayage-only or warehouse-only — without completing the steps before it.",
    featTitle: "Six connected capabilities",
    featSub: "Each capability links to a real tool, workspace or service entry. Maturity labels state what is actually available today.",
    features: [
      { t: "Unified Trade & Order Management", d: "Every trade carries one Global Trade Transaction ID (GTTID) from PO to proof of delivery. Split or merge shipments and entries without losing the thread.", badge: "Live", cta: "Open workspace", href: "/app/trades", rows: [["GTTID", "NIEL-2026-000123"], ["POs linked", "3"], ["Shipments", "2 · 4 containers"], ["Entries", "2"]] },
      { t: "Trade Intelligence & Classification", d: "HTS candidates with duty stacking (MFN + Section 301/232 layers), AD/CVD screening and regulatory radar — candidates to confirm before filing, not silent answers.", badge: "Live", cta: "Try HS Lookup", href: "/hs-code", rows: [["HTS candidate", "3924.90.56"], ["Duty stack", "3.4 + 7.5 + 12.5%"], ["AD/CVD screen", "No match found"], ["Basis", "Rev 24 schedule"]] },
      { t: "Customs & Regulatory Compliance", d: "ISF, entry data, PGA flags and document checks against every shipment. Exceptions arrive with the missing item named, and a licensed broker partner files.", badge: "Live", cta: "AD/CVD Checker", href: "/ad-cvd-checker", rows: [["ISF", "Filed · matched"], ["PGA flags", "FDA prior notice"], ["Documents", "8 / 9 verified"], ["Broker review", "Pending human"]] },
      { t: "Logistics, Warehouse & Execution", d: "Ocean, air, drayage and warehouse milestones in one view, with pickup readiness and LFD risk — customs release alone never reads as ready to pick up.", badge: "Beta", cta: "Track a container", href: "/track", rows: [["Container", "MSKU1234565"], ["Customs", "Released"], ["Terminal", "Available"], ["LFD", "Dec 24 · risk"]] },
      { t: "Insurance, Landed Cost & Settlement", d: "True landed cost per SKU with freight, duty, MPF/HMF; cargo insurance and customs bond arranged by Niel Insurance Agency LLC. Payments settle offline against payables — no in-platform money movement.", badge: "Live", cta: "Landed Cost", href: "/landed-cost", rows: [["Goods", "$2,330.00"], ["Duty + fees", "$582.71"], ["Freight", "$1,040.00"], ["Landed", "$3,952.71"]] },
      { t: "API, EDI & Enterprise Integration", d: "Authenticated read API, webhooks and EDI 850/856/810 parsing today, with a sandbox test key. Write API is not yet available.", badge: "Beta", cta: "Developer portal", href: "/developers", rows: [["Read API", "Live · 120/min"], ["Webhooks", "3 events"], ["EDI 850/856/810", "Beta"], ["Write API", "Coming Soon"]] },
    ],
    gttidTitle: "GTTID Explorer",
    gttidSub: "One trade transaction, many moving parts — and independent service orders, each with its own legal entity, contract, invoice and payment status.",
    gttidTrade: "Trade transaction",
    gttidLinked: "Linked records",
    gttidOrders: "Service orders (independent)",
    gttidDrill: "Drill-down evidence",
    linked: [["Purchase orders", "PO-1021 · PO-1022 · PO-1040"], ["Shipments", "SHP-881 Shanghai→LA · SHP-882 Shenzhen→NY"], ["Containers", "MSKU1234565 · TCLU7654321 · +2"], ["Customs entries", "ENT-5501 · ENT-5502 (broker partner)"]],
    orders: [
      ["SO-3001 · Customs only", "Niel Supply Chain LLC · broker partner files", "Invoice INV-901 · Paid"],
      ["SO-3002 · Drayage only", "Joma Logistics Inc", "Invoice INV-902 · Open"],
      ["SO-3003 · Insurance + Bond", "Niel Insurance Agency LLC", "Bound · Active"],
    ],
    drill: ["Quote Q-4471 → accepted rate", "Pickup appointment · PU confirmed", "POD signed Dec 20 14:32", "EIR empty return Dec 21", "Charges: linehaul + chassis 2d", "Invoice audit: matched / disputed"],
    splitNote: "Split one PO across two vessels or merge three POs into one entry — the GTTID keeps every child record traceable to its origin.",
    ctaTitle: "See the platform on your freight.",
    ctaSub: "Bring one lane, one product, one headache — we'll show you what NIEL COS does with it.",
    ctaB1: "Request a demo",
    ctaB2: "View modules",
  },
  zhCN: {
    eyebrow: "平台",
    titleA: "全球贸易的",
    titleB: "唯一真实数据源。",
    lead: "全球贸易的唯一真实数据源",
    sub: "在一个互联的操作系统里管理产品、订单、清关、货运、仓储、保险与付款。",
    ctaDemo: "体验交互演示",
    ctaRequest: "预约演示",
    ctaOrder: "开始服务订单",
    sample: "示例数据",
    flowTitle: "Trade-to-Cash 全流程",
    flow: ["产品与供应商", "订单", "合规", "货运与清关", "交付与仓储", "账单与付款", "结案"],
    flowNote: "一个 GTTID、单证证据、权限、AI 辅助与审计记录贯穿每一步。可从任意环节进入——仅清关、仅拖柜或仅仓储——无需先完成前置环节。",
    featTitle: "六大互联能力",
    featSub: "每项能力都链接真实工具、工作台或服务入口；成熟度标签如实标注当前可用范围。",
    features: [
      { t: "统一贸易与订单管理", d: "每笔贸易一个全球贸易交易 ID（GTTID），从 PO 到 POD。货件与报关可拆分合并，不断链。", badge: "Live", cta: "打开工作台", href: "/app/trades", rows: [["GTTID", "NIEL-2026-000123"], ["关联 PO", "3"], ["货件", "2 · 4 柜"], ["报关记录", "2"]] },
      { t: "贸易情报与归类", d: "HTS 候选 + 关税层叠（MFN + 301/232）、AD/CVD 筛查与法规雷达——候选供申报前确认，不给沉默答案。", badge: "Live", cta: "HS 查询", href: "/hs-code", rows: [["HTS 候选", "3924.90.56"], ["关税层叠", "3.4 + 7.5 + 12.5%"], ["AD/CVD 筛查", "未发现匹配"], ["依据", "Rev 24 税则"]] },
      { t: "海关与法规合规", d: "ISF、报关数据、PGA 标记与单证核查逐票运行；异常会点名缺什么，由持牌合作报关行申报。", badge: "Live", cta: "AD/CVD 检查", href: "/ad-cvd-checker", rows: [["ISF", "已申报 · 匹配"], ["PGA 标记", "FDA 事先通知"], ["单证", "8 / 9 已核"], ["报关行审核", "待人工"]] },
      { t: "物流、仓储与执行", d: "海运、空运、拖柜与仓储节点一屏可见，含提柜就绪与 LFD 风险——海关放行绝不等于可提柜。", badge: "Beta", cta: "柜况查询", href: "/track", rows: [["柜号", "MSKU1234565"], ["海关", "已放行"], ["码头", "可提"], ["LFD", "12/24 · 风险"]] },
      { t: "保险、到岸成本与结算", d: "按 SKU 的真实到岸成本（运费+关税+MPF/HMF）；货运保险与海关保证金由 Niel Insurance Agency LLC 安排。付款走应付账款线下结算，平台内不走资金。", badge: "Live", cta: "到岸成本", href: "/landed-cost", rows: [["货值", "$2,330.00"], ["关税+费用", "$582.71"], ["运费", "$1,040.00"], ["到岸", "$3,952.71"]] },
      { t: "API、EDI 与企业集成", d: "已上线认证只读 API、Webhook 与 EDI 850/856/810 解析，含沙箱测试 Key。Write API 尚未推出。", badge: "Beta", cta: "开发者门户", href: "/developers", rows: [["只读 API", "Live · 120/分钟"], ["Webhook", "3 事件"], ["EDI 850/856/810", "Beta"], ["Write API", "Coming Soon"]] },
    ],
    gttidTitle: "GTTID Explorer",
    gttidSub: "一笔贸易交易，多个组成部分——以及相互独立的服务订单，各有法人、合同、发票与付款状态。",
    gttidTrade: "贸易交易",
    gttidLinked: "关联记录",
    gttidOrders: "服务订单（独立）",
    gttidDrill: "下钻证据",
    linked: [["采购订单", "PO-1021 · PO-1022 · PO-1040"], ["货件", "SHP-881 上海→洛杉矶 · SHP-882 深圳→纽约"], ["集装箱", "MSKU1234565 · TCLU7654321 · +2"], ["报关记录", "ENT-5501 · ENT-5502（合作报关行）"]],
    orders: [
      ["SO-3001 · 仅清关", "Niel Supply Chain LLC · 合作报关行申报", "发票 INV-901 · 已付"],
      ["SO-3002 · 仅拖柜", "Joma Logistics Inc", "发票 INV-902 · 待付"],
      ["SO-3003 · 保险 + 保证金", "Niel Insurance Agency LLC", "已生效 · Active"],
    ],
    drill: ["报价 Q-4471 → 已接受费率", "提柜预约 · PU 已确认", "POD 12/20 14:32 签收", "EIR 空柜归还 12/21", "费用：干线 + 车架 2 天", "发票核对：匹配 / 争议"],
    splitNote: "一个 PO 拆两条船、三个 PO 合并一票报关——GTTID 让每条子记录都可追溯到源头。",
    ctaTitle: "用你的货看平台。",
    ctaSub: "带一条线路、一个产品、一个难题来——我们演示 NIEL COS 怎么处理。",
    ctaB1: "预约演示",
    ctaB2: "查看模块",
  },
  zhTW: {
    eyebrow: "平臺",
    titleA: "全球貿易的",
    titleB: "唯一真實資料源。",
    lead: "全球貿易的唯一真實資料源",
    sub: "在一個互聯的操作系統裡管理產品、訂單、清關、貨運、倉儲、保險與付款。",
    ctaDemo: "體驗互動演示",
    ctaRequest: "預約演示",
    ctaOrder: "開始服務訂單",
    sample: "範例資料",
    flowTitle: "Trade-to-Cash 全流程",
    flow: ["產品與供應商", "訂單", "合規", "貨運與清關", "交付與倉儲", "帳單與付款", "結案"],
    flowNote: "一個 GTTID、單證證據、權限、AI 輔助與審計記錄貫穿每一步。可從任意環節進入——僅清關、僅拖櫃或僅倉儲——無需先完成前置環節。",
    featTitle: "六大互聯能力",
    featSub: "每項能力都連結真實工具、工作台或服務入口；成熟度標籤如實標註目前可用範圍。",
    features: [
      { t: "統一貿易與訂單管理", d: "每筆貿易一個全球貿易交易 ID（GTTID），從 PO 到 POD。貨件與報關可拆分合併，不斷鏈。", badge: "Live", cta: "打開工作台", href: "/app/trades", rows: [["GTTID", "NIEL-2026-000123"], ["關聯 PO", "3"], ["貨件", "2 · 4 櫃"], ["報關記錄", "2"]] },
      { t: "貿易情報與歸類", d: "HTS 候選 + 關稅層疊（MFN + 301/232）、AD/CVD 篩查與法規雷達——候選供申報前確認，不給沉默答案。", badge: "Live", cta: "HS 查詢", href: "/hs-code", rows: [["HTS 候選", "3924.90.56"], ["關稅層疊", "3.4 + 7.5 + 12.5%"], ["AD/CVD 篩查", "未發現匹配"], ["依據", "Rev 24 稅則"]] },
      { t: "海關與法規合規", d: "ISF、報關資料、PGA 標記與單證核查逐票運行；異常會點名缺什麼，由持牌合作報關行申報。", badge: "Live", cta: "AD/CVD 檢查", href: "/ad-cvd-checker", rows: [["ISF", "已申報 · 匹配"], ["PGA 標記", "FDA 事先通知"], ["單證", "8 / 9 已核"], ["報關行審核", "待人工"]] },
      { t: "物流、倉儲與執行", d: "海運、空運、拖櫃與倉儲節點一屏可見，含提櫃就緒與 LFD 風險——海關放行絕不等於可提櫃。", badge: "Beta", cta: "櫃況查詢", href: "/track", rows: [["櫃號", "MSKU1234565"], ["海關", "已放行"], ["碼頭", "可提"], ["LFD", "12/24 · 風險"]] },
      { t: "保險、到岸成本與結算", d: "按 SKU 的真實到岸成本（運費+關稅+MPF/HMF）；貨運保險與海關保證金由 Niel Insurance Agency LLC 安排。付款走應付帳款線下結算，平臺內不走資金。", badge: "Live", cta: "到岸成本", href: "/landed-cost", rows: [["貨值", "$2,330.00"], ["關稅+費用", "$582.71"], ["運費", "$1,040.00"], ["到岸", "$3,952.71"]] },
      { t: "API、EDI 與企業整合", d: "已上線認證唯讀 API、Webhook 與 EDI 850/856/810 解析，含沙箱測試 Key。Write API 尚未推出。", badge: "Beta", cta: "開發者門戶", href: "/developers", rows: [["唯讀 API", "Live · 120/分鐘"], ["Webhook", "3 事件"], ["EDI 850/856/810", "Beta"], ["Write API", "Coming Soon"]] },
    ],
    gttidTitle: "GTTID Explorer",
    gttidSub: "一筆貿易交易，多個組成部分——以及相互獨立的服務訂單，各有法人、合約、發票與付款狀態。",
    gttidTrade: "貿易交易",
    gttidLinked: "關聯記錄",
    gttidOrders: "服務訂單（獨立）",
    gttidDrill: "下鑽證據",
    linked: [["採購訂單", "PO-1021 · PO-1022 · PO-1040"], ["貨件", "SHP-881 上海→洛杉磯 · SHP-882 深圳→紐約"], ["貨櫃", "MSKU1234565 · TCLU7654321 · +2"], ["報關記錄", "ENT-5501 · ENT-5502（合作報關行）"]],
    orders: [
      ["SO-3001 · 僅清關", "Niel Supply Chain LLC · 合作報關行申報", "發票 INV-901 · 已付"],
      ["SO-3002 · 僅拖櫃", "Joma Logistics Inc", "發票 INV-902 · 待付"],
      ["SO-3003 · 保險 + 保證金", "Niel Insurance Agency LLC", "已生效 · Active"],
    ],
    drill: ["報價 Q-4471 → 已接受費率", "提櫃預約 · PU 已確認", "POD 12/20 14:32 簽收", "EIR 空櫃歸還 12/21", "費用：幹線 + 車架 2 天", "發票核對：匹配 / 爭議"],
    splitNote: "一個 PO 拆兩條船、三個 PO 合併一票報關——GTTID 讓每條子記錄都可追溯到源頭。",
    ctaTitle: "用你的貨看平臺。",
    ctaSub: "帶一條線路、一個產品、一個難題來——我們演示 NIEL COS 怎麼處理。",
    ctaB1: "預約演示",
    ctaB2: "查看模組",
  },
} as const;

function SampleTag({ label }: { label: string }) {
  return (
    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
      {label}
    </span>
  );
}

function Badge({ label }: { label: string }) {
  const tone =
    label === "Live"
      ? "bg-ok-tint text-ok"
      : label === "Beta"
        ? "bg-warn-tint text-warn"
        : "bg-brand-tint text-brand";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${tone}`}>
      {label}
    </span>
  );
}

/** Code-built product UI panel (sample data), used in hero. */
function HeroPanel({ s }: { s: (typeof S)[Loc] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white text-left shadow-pop">
      <div className="flex items-center gap-2 border-b border-line bg-card-soft px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 rounded-md bg-white px-3 py-1 text-[10px] font-medium text-faint ring-1 ring-line">
          app.nielcos.ai/trades/NIEL-2026-000123
        </span>
        <span className="ml-auto"><SampleTag label={s.sample} /></span>
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-3">
        {s.features.slice(0, 3).map((f) => (
          <div key={f.t} className="rounded-xl border border-line bg-canvas/60 p-3">
            <p className="truncate text-[11px] font-bold text-ink">{f.t}</p>
            {f.rows.slice(0, 3).map(([k, v]) => (
              <p key={k} className="mt-1.5 flex justify-between gap-2 text-[10.5px]">
                <span className="text-muted">{k}</span>
                <span className="font-semibold text-ink">{v}</span>
              </p>
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-3">
        {s.flow.map((step, i) => (
          <span key={step} className="flex items-center gap-1.5">
            <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ${i <= 3 ? "bg-brand text-white" : "bg-brand-tint-soft text-muted"}`}>
              {step}
            </span>
            {i < s.flow.length - 1 && <span className="text-faint">→</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

export default async function PlatformPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = S[pick(locale)];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="dotgrid absolute inset-0 opacity-60" />
        <div className="absolute -top-32 left-1/2 h-80 w-[52rem] -translate-x-1/2 rounded-full bg-brand-tint blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pt-14 pb-12 lg:grid-cols-2 lg:px-8 lg:pt-20">
          <div>
            <p className="eyebrow">{s.eyebrow}</p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.2rem] lg:leading-[1.08]">
              {s.titleA}
              <br />
              <span className="text-brand">{s.titleB}</span>
            </h1>
            <p className="mt-5 text-[17px] font-bold text-ink">{s.lead}</p>
            <p className="mt-2 max-w-xl text-[16px] leading-relaxed text-muted">{s.sub}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={`/${locale}/import`} className="rounded-full bg-brand px-5 py-2.5 text-[14.5px] font-bold text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,0.8)] transition-all hover:-translate-y-px hover:bg-brand-deep">
                {s.ctaDemo}
              </Link>
              <Link href={`/${locale}/contact`} className="rounded-full border border-line bg-white px-5 py-2.5 text-[14.5px] font-bold text-ink transition-colors hover:border-brand hover:text-brand">
                {s.ctaRequest}
              </Link>
              <Link href={`/${locale}/quote`} className="rounded-full border border-line bg-white px-5 py-2.5 text-[14.5px] font-bold text-ink transition-colors hover:border-brand hover:text-brand">
                {s.ctaOrder}
              </Link>
            </div>
          </div>
          <HeroPanel s={s} />
        </div>
      </section>

      {/* TRADE-TO-CASH FLOW */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-ink">{s.flowTitle}</h2>
          <ol className="mt-6 flex flex-wrap items-stretch gap-2">
            {s.flow.map((step, i) => (
              <li key={step} className="flex items-center gap-2">
                <span className="rounded-xl border border-line bg-canvas/60 px-3.5 py-2.5 text-[13.5px] font-bold text-ink">
                  <span className="mr-1.5 text-brand">{i + 1}</span>{step}
                </span>
                {i < s.flow.length - 1 && <span aria-hidden className="font-bold text-faint">→</span>}
              </li>
            ))}
          </ol>
          <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-muted">{s.flowNote}</p>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight text-ink">{s.featTitle}</h2>
        <p className="mt-2 max-w-2xl text-[14.5px] text-muted">{s.featSub}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {s.features.map((f) => (
            <article key={f.t} className="dash-card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[16px] font-bold leading-snug text-ink">{f.t}</h3>
                <Badge label={f.badge} />
              </div>
              {/* mini UI panel */}
              <div className="mt-4 rounded-xl border border-line bg-canvas/60 p-3">
                <div className="mb-2 flex justify-end"><SampleTag label={s.sample} /></div>
                {f.rows.map(([k, v]) => (
                  <p key={k} className="flex justify-between gap-3 border-b border-line-soft py-1.5 text-[12px] last:border-0">
                    <span className="text-muted">{k}</span>
                    <span className="text-right font-semibold text-ink">{v}</span>
                  </p>
                ))}
              </div>
              <p className="mt-4 flex-1 text-[13.5px] leading-relaxed text-muted">{f.d}</p>
              <Link href={`/${locale}${f.href}`} className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-brand hover:gap-2.5 transition-all">
                {f.cta} →
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* GTTID EXPLORER */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-ink">{s.gttidTitle}</h2>
            <SampleTag label={s.sample} />
          </div>
          <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-muted">{s.gttidSub}</p>

          <div className="mt-8 rounded-2xl border border-line bg-canvas/60 p-5">
            <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{s.gttidTrade}</p>
            <p className="mt-1 font-mono text-[18px] font-bold text-brand">GTTID NIEL-2026-000123</p>
            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{s.gttidLinked}</p>
                {s.linked.map(([k, v]) => (
                  <div key={k} className="border-b border-line-soft py-2.5 last:border-0">
                    <p className="text-[12px] font-bold text-ink">{k}</p>
                    <p className="mt-0.5 text-[12.5px] text-muted">{v}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{s.gttidOrders}</p>
                {s.orders.map(([a, b, c]) => (
                  <div key={a} className="border-b border-line-soft py-2.5 last:border-0">
                    <p className="text-[12.5px] font-bold text-ink">{a}</p>
                    <p className="mt-0.5 text-[12.5px] text-muted">{b}</p>
                    <p className="mt-0.5 text-[12px] font-semibold text-brand">{c}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{s.gttidDrill}</p>
                <ul className="mt-1">
                  {s.drill.map((d) => (
                    <li key={d} className="flex gap-2 border-b border-line-soft py-2 text-[12.5px] text-ink last:border-0">
                      <span aria-hidden className="text-ok">✓</span>{d}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-5 text-[13.5px] leading-relaxed text-muted">{s.splitNote}</p>
          </div>
        </div>
      </section>

      <div className="pt-20">
        <CtaBand
          title={s.ctaTitle}
          sub={s.ctaSub}
          b1={s.ctaB1}
          b1Href={`/${locale}/contact`}
          b2={s.ctaB2}
          b2Href={`/${locale}/modules`}
        />
      </div>
    </>
  );
}
