// PageForge API — Autonomous Business Selection, Plan & MVP Execution Report
// English formal report. Cover recipe R1 + DS-1 palette per docx skill design-system.
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, SectionType, TableOfContents,
} = require("docx");
const fs = require("fs");

// ---------- palette (DS-1 Deep Sea, per design-system.md) ----------
const PAL = {
  bg: "0B1C2C", accent: "529286",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "529286", headerText: "FFFFFF", accentLine: "529286", innerLine: "BECFCC", surface: "E8ECEB" },
  primary: "0A1628", body: "000000", secondary: "687078",
};
const FONT = { ascii: "Times New Roman", eastAsia: "SimSun" };
const FONT_H = { ascii: "Times New Roman", eastAsia: "SimHei" };

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

// ---------- cover helpers (from design-system.md, width-aware for English) ----------
function estimateTextWidth(text, pt) {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    const isCJK = (code >= 0x4E00 && code <= 0x9FFF) || (code >= 0x3400 && code <= 0x4DBF) ||
      (code >= 0x3000 && code <= 0x303F) || (code >= 0xFF00 && code <= 0xFFEF) ||
      (code >= 0x2E80 && code <= 0x2EFF);
    width += isCJK ? pt * 20 : pt * 11;
  }
  return width;
}
function splitTitleLinesByWidth(title, pt, maxWidthTwips) {
  const words = title.split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    const attempt = current ? current + " " + w : w;
    if (estimateTextWidth(attempt, pt) <= maxWidthTwips || !current) current = attempt;
    else { lines.push(current); current = w; }
  }
  if (current) lines.push(current);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += " " + last;
  }
  return lines;
}
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  let titlePt = preferredPt, lines;
  while (titlePt >= minPt) {
    lines = splitTitleLinesByWidth(title, titlePt, maxWidthTwips);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitTitleLinesByWidth(title, minPt, maxWidthTwips); titlePt = minPt; }
  return { titlePt, titleLines: lines };
}
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const safeRemaining = Math.max(usableHeight - contentHeight, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}
function buildCoverR1(config) {
  const P = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "), size: 18, color: P.accent,
        font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: P.cover.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.cover.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.cover.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: P.cover.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: P.cover.footerColor, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
        verticalAlign: "top",
        children,
      })],
    })],
  })];
}

// ---------- body helpers ----------
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160, line: 380, lineRule: "atLeast" },
    children: [new TextRun({ text, bold: true, size: 32, color: PAL.primary, font: FONT_H })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120, line: 340, lineRule: "atLeast" },
    children: [new TextRun({ text, bold: true, size: 28, color: PAL.primary, font: FONT_H })],
  });
}
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: opts.after === undefined ? 120 : opts.after },
    children: [new TextRun({ text, size: 24, color: PAL.body, font: FONT, bold: !!opts.bold })],
  });
}
function bodyRuns(runs) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED, spacing: { line: 312, after: 120 },
    children: runs.map(r => new TextRun({ text: r.t, bold: !!r.b, size: 24, color: r.c || PAL.body, font: FONT })),
  });
}
function bullet(text, bold0) {
  const idx = bold0 ? text.indexOf(bold0) : -1;
  const runs = [];
  if (idx >= 0) {
    if (idx > 0) runs.push(new TextRun({ text: text.slice(0, idx), size: 24, color: PAL.body, font: FONT }));
    runs.push(new TextRun({ text: bold0, bold: true, size: 24, color: PAL.body, font: FONT }));
    runs.push(new TextRun({ text: text.slice(idx + bold0.length), size: 24, color: PAL.body, font: FONT }));
  } else {
    runs.push(new TextRun({ text, size: 24, color: PAL.body, font: FONT }));
  }
  return new Paragraph({ bullet: { level: 0 }, spacing: { line: 312, after: 60 }, children: runs });
}
function caption(text) {
  return new Paragraph({
    keepNext: true, spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: PAL.primary, font: FONT })],
  });
}
function figCaption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200, line: 312 },
    children: [new TextRun({ text, size: 21, color: PAL.secondary, font: FONT })],
  });
}
function cell(text, opts = {}) {
  return new TableCell({
    width: { size: opts.w || 20, type: WidthType.PERCENTAGE },
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    shading: opts.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
    verticalAlign: "top",
    children: [new Paragraph({
      alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { line: 276 },
      children: [new TextRun({ text: String(text), bold: !!opts.bold, size: 20,
        color: opts.color || PAL.body, font: FONT })],
    })],
  });
}
function table(headers, widths, rows) {
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((t, i) => cell(t, { w: widths[i], fill: PAL.table.headerBg, color: PAL.table.headerText, bold: true, center: true })),
  });
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((t, i) => cell(t, { w: widths[i], fill: ri % 2 === 1 ? PAL.table.surface : undefined })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: PAL.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: PAL.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine },
      insideVertical: NB,
    },
    rows: [headerRow, ...dataRows],
  });
}
function figure(path, widthPx) {
  const buf = fs.readFileSync(path);
  // charts are 2000x1120 px (10 x 5.6 in at 200 dpi)
  const w = widthPx || 560;
  const h = Math.round(w * (5.6 / 10));
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 120 },
    children: [new ImageRun({ data: buf, transformation: { width: w, height: h }, type: "png" })],
  });
}
function pageFooter(italic) {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: FONT, italics: !!italic })],
    })],
  });
}
function pageHeader() {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.RIGHT,
      border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine, space: 4 } },
      children: [new TextRun({ text: "PageForge API - Business Selection, Plan and MVP Execution Report", size: 16, color: "888888", font: FONT })],
    })],
  });
}

// ================= CONTENT =================
const CH = [];

// ---- 1. Executive Summary ----
CH.push(h1("1. Executive Summary"));
CH.push(body("This report documents the complete first mission of the autonomous business-building program: independent discovery of online business opportunities, evidence-based selection of one business, a full business and financial plan, and the actual implementation and verification of a working minimum viable product (MVP). Twenty opportunities across SaaS, AI tools, developer products, content businesses, marketplaces and e-commerce were researched and scored against the agreed seven-criterion weighted rubric. The top five were shortlisted, the top three were taken into a verification deep-dive, and one business was selected: PageForge API, a developer-first rendering API that converts HTML to PDF and captures URL screenshots in a single API."));
CH.push(body("The selection rests on verified evidence rather than enthusiasm. The niche has a documented solo-founder success story (ScreenshotOne, publicly reported at USD 25,000+ monthly recurring revenue with 800+ paying customers), a verified competitor pricing ladder from USD 7 to USD 999 per month, near-zero marginal cost per render, fully self-serve customer acquisition, and a build time of weeks rather than months for a capable full-stack engineer. Unit economics are strong: blended average revenue per user of USD 14.75, gross margin of approximately 96.6 percent, lifetime value of USD 237 against an assumed blended acquisition cost of USD 50, and cash break-even between month 2 and month 5 depending on scenario."));
CH.push(body("Execution has already begun. The MVP is built, running and verified in this workspace: production Next.js build passes, the live renderer produced real PDFs and PNG screenshots in end-to-end tests, authentication, API keys, quotas, rate limiting and SSRF protection all behaved correctly, and the preview reports status ready. Nothing has been published publicly and no money has been spent; the launch checklist in Chapter 14 lists the specific approvals required from you (domain, payment gateway activation, email service, public deployment). Revenue projections in this report are transparent assumptions, not guarantees; the estimated probability of reaching USD 500 MRR within 12 months is 30 to 35 percent, with reasoning documented in Chapter 8."));

// ---- 2. Mission Approach ----
CH.push(h1("2. Mission Approach, Constraints and Method"));
CH.push(h2("2.1 Constraints and evaluation lens"));
CH.push(body("Every opportunity was evaluated against the mission constraints: a solo software engineer based in India, initial capital under approximately INR 25,000 (USD 300), high automation with minimal daily manual operations, recurring revenue preference, and self-serve customer acquisition without a sales team. The technical advantage (full-stack development, APIs, AI tooling) was treated as a multiplier, not a constraint: non-software opportunities were also evaluated and scored honestly, including content businesses and e-commerce."));
CH.push(h2("2.2 Asset scan result"));
CH.push(body("The workspace was scanned for existing projects and reusable assets before research began. The upload directory is empty and the project directory contains only environment scaffolding; no pre-existing products, codebases or audiences were found. The mission therefore proceeded as a greenfield build. If you have private repositories or past projects not present in this workspace, they can be re-evaluated as add-on revenue streams later; nothing in the current plan depends on them."));
CH.push(h2("2.3 Research method and verification discipline"));
CH.push(body("Research proceeded in three passes. First, two parallel research tracks covered software and AI opportunities (10 categories) and content, directory, service and e-commerce opportunities (10 categories), each returning demand signals, competitor pricing and risks with source URLs. Second, every claim that materially affected the decision was re-verified directly: competitor pricing pages for PDFShift, ScreenshotOne and ApiFlash were fetched and read, and the ScreenshotOne revenue evidence was confirmed through its own blog and an Indie Hackers post. Third, all arithmetic was computed in code (a live Excel model and the projection script agree to within rounding). One competitor pricing page (DocRaptor) returned a 404 on direct fetch and is explicitly marked unverified rather than estimated. Sources are listed in the accompanying workbook and summarized in Appendix A of this report."));

// ---- 3. Opportunity Landscape ----
CH.push(h1("3. Opportunity Landscape: 20 Opportunities Scanned"));
CH.push(body("The table below condenses the full opportunity scan. Complete scoring detail, demand evidence, competitor anchors and sources are in the accompanying workbook (opportunity-scoring-and-financial-model.xlsx), where the weighted score is a live formula you can re-weight."));
CH.push(caption("Table 1: All 20 opportunities, ranked by weighted score (weights per mission rubric)"));
CH.push(table(
  ["#", "Opportunity", "Category", "Score", "Stage"],
  [6, 44, 20, 12, 18],
  [
    ["1", "Developer rendering API (HTML-to-PDF + URL screenshot)", "B2D API / micro-SaaS", "76.0", "Top 3 deep-dive"],
    ["2", "Invoice/receipt OCR and data-extraction API (India GST wedge)", "B2B API", "74.0", "Top 3 deep-dive"],
    ["3", "Cron-job / uptime monitoring SaaS", "B2D SaaS", "70.3", "Top 3 deep-dive"],
    ["4", "Productized AI audit services (SEO/GEO visibility reports)", "Automated service", "69.8", "Shortlist top 5"],
    ["5", "Niche job board (India fresher / remote tech)", "Media / marketplace", "68.0", "Shortlist top 5"],
    ["6", "GST e-invoicing / compliance middleware (India)", "India B2B API", "66.5", "Scored"],
    ["7", "Websites-as-a-Service for local Indian SMBs", "Automated service", "66.0", "Scored"],
    ["8", "Niche Chrome extensions with paid upgrades", "B2C extension", "65.0", "Scored"],
    ["9", "AI ATS resume checker / resume scanner", "B2C AI tool", "61.8", "Scored"],
    ["10", "AI chatbot / FAQ widget builder for SMB sites", "SMB SaaS", "61.5", "Scored"],
    ["11", "AI mock-interview / interview-prep copilot", "B2C AI tool", "61.3", "Scored"],
    ["12", "Programmatic-SEO directories (AI tools / coaching / D2C)", "Media / directory", "60.8", "Scored"],
    ["13", "Paid communities / Telegram-Discord subscription bots", "Community", "58.5", "Scored"],
    ["14", "WhatsApp Business API automation for Indian SMBs", "SMB SaaS", "56.0", "Scored"],
    ["15", "AI content repurposing and social scheduling for creators", "Creator tool", "53.8", "Scored"],
    ["16", "Digital products (Notion/spreadsheet templates, UI kits)", "Digital products", "53.0", "Scored"],
    ["17", "Info products (online courses, ebooks, paid newsletters)", "Education / media", "52.3", "Scored"],
    ["18", "Affiliate content sites / programmatic affiliate", "Content / affiliate", "44.0", "Scored"],
    ["19", "Print-on-demand merchandise", "E-commerce", "40.3", "Scored"],
    ["20", "Dropshipping / generic e-commerce", "E-commerce", "35.8", "Scored"],
  ]
));
CH.push(body("Several patterns in the rejected categories are worth recording because they will not change quickly. Content businesses that depend on Google informational queries are structurally impaired: Google AI Overviews were reported to cut organic click-through by roughly 61 percent on informational queries, and Amazon cut affiliate commissions by up to 50 percent in 2026. Video-AI creator tools carry heavy compute cost of goods sold against funded competitors. WhatsApp Business automation has enormous Indian demand but stacks Meta policy risk and a price war with funded business solution providers. Dropshipping and print-on-demand fail the recurring-revenue and automation tests outright. The strongest cluster that survived scoring is developer-facing infrastructure: APIs with usage-based pricing, near-zero marginal cost, and self-serve distribution."));

// ---- 4. Scoring Methodology ----
CH.push(h1("4. Scoring Methodology and Weighted Results"));
CH.push(body("Each opportunity was scored 0-100 on seven criteria and combined with the mission-defined weights. Scores were synthesized from the research evidence (demand anchors, verified pricing, build-effort estimates, automation analysis) and are documented per criterion in the workbook so any score can be challenged and re-computed."));
CH.push(caption("Table 2: Scoring rubric weights (as specified in the mission brief)"));
CH.push(table(
  ["Criterion", "Weight", "What it measures"],
  [30, 12, 58],
  [
    ["Market demand", "20%", "Search demand, market size, urgency of the pain, willingness to pay"],
    ["Profit potential", "20%", "Price points, gross margin, realistic revenue ceiling for a solo founder"],
    ["Competitive advantage", "15%", "Defensible differentiation available to a solo engineer (execution-grade moats count)"],
    ["Automation potential", "15%", "Share of operations that runs without a human after setup"],
    ["Low initial investment", "10%", "Capital required before first revenue (lower is better)"],
    ["Recurring revenue", "10%", "Share of revenue that recurs without re-selling"],
    ["CAC feasibility", "10%", "Feasibility of cheap, self-serve customer acquisition (SEO, communities, directories)"],
  ]
));
CH.push(figure("/home/z/my-project/scripts/docxgen/chart_scores.png", 560));
CH.push(figCaption("Figure 1: Top 10 of 20 opportunities by weighted score (full 20 in the workbook)"));
CH.push(body("The weighted result is robust to modest score changes: the developer rendering API leads by a 2-point margin over invoice OCR and by 5.75 points over cron monitoring. The top four share one property that the rest of the field lacks - the customer is a developer or a business paying for infrastructure or outcomes, not a consumer buying a one-off digital good, which is what makes recurring revenue and automation actually achievable."));

// ---- 5. Shortlist and Deep-Dive ----
CH.push(h1("5. Shortlist of Five and Deep-Dive of the Top Three"));
CH.push(body("The shortlist of five is: developer rendering API, invoice OCR API, cron monitoring, productized AI audit services, and a niche India job board. The productized AI audit service and the job board were cut at the shortlist stage for identified structural risks: the audit space already has a USD 9.99 one-time incumbent and depends on scraping third-party sites (terms-of-service risk), and the job board faces a cold-start chicken-and-egg problem on both supply and demand sides with weak early recurring revenue. The remaining three were deep-dived."));
CH.push(caption("Table 3: Deep-dive comparison of the top three (evidence from Dec 2026 research)"));
CH.push(table(
  ["Dimension", "Developer rendering API", "Invoice OCR API (GST wedge)", "Cron/uptime monitoring"],
  [16, 28, 28, 28],
  [
    ["Demand evidence", "ScreenshotOne: USD 25k+ MRR, 800+ paying customers (public); active 2026 comparison ecosystem", "Market USD 2.11B (2026) to USD 11.43B (2035), 20.5% CAGR; Veryfi enforces USD 500/mo minimum", "Healthchecks.io: USD 14,043 MRR, 652 customers after 9 years solo"],
    ["Verified pricing anchors", "PDFShift $9-$999/mo; ScreenshotOne $17-$259/mo; ApiFlash $7-$180/mo (all fetched directly)", "Veryfi $0.16/invoice + $500/mo minimum; Mindee free 250 pages then from EUR 44/mo", "Healthchecks $5/mo; Cronitor ~$2/monitor + $5/user; 10x price spread for identical heartbeats"],
    ["Solo build effort", "Weeks (headless Chromium pipeline + billing + dashboard)", "1-3 months (OCR/LLM pipeline, eval harness, accuracy liability)", "Days-weeks (open-source exists to fork)"],
    ["Marginal cost", "Near-zero (CPU-seconds on a VPS)", "Material (LLM tokens per page; accuracy trade-offs)", "Near-zero"],
    ["Key risks", "Commoditization; free-tier abuse; infra spikes", "Accuracy liability; hallucinated fields; incumbents add India support", "Slow-growth ceiling; open-source price pressure"],
    ["Verdict", "Selected: strongest demand proof per unit of build effort; two endpoints (PDF + screenshot) share one engine", "Strong runner-up; better moat but slower to revenue and riskier accuracy; natural expansion after cashflow", "Viable but low ceiling; better as a free side-product for developer goodwill than as the main business"],
  ]
));
CH.push(body("The deep-dive conclusion: the rendering API converts the founder's engineering advantage into revenue fastest, with the least regulatory or accuracy liability, and with the best-documented solo playbook in the field. Invoice OCR with India-specific GST field extraction is designated the first expansion candidate once the rendering API has paying customers, because it reuses the same API infrastructure, billing and distribution machinery."));

// ---- 6. Final Selection ----
CH.push(h1("6. Final Selection: PageForge API and Rationale"));
CH.push(body("The selected business is PageForge API (working brand; domain purchase pending your approval): one API that turns HTML into pixel-perfect PDFs and captures screenshots of any public URL. Developers embed it for invoices, reports, receipts, archived pages, OG-images and PDF export features instead of operating their own headless-Chromium infrastructure."));
CH.push(body("The decision logic follows directly from the evidence. First, demand is proven by a public solo-founder case study: ScreenshotOne grew from zero to USD 25,000+ MRR with 800+ paying customers as a one-person company, and publishes its playbook openly. Second, willingness to pay spans a wide ladder: verified competitor plans run from USD 7 (ApiFlash Lite, 1,000 screenshots) through USD 24 (PDFShift Boost, 2,500 credits) to USD 259-999 at scale, so there is room to enter at USD 9 with double the volume of the nearest-priced competitor and grow with customers. Third, the business fits the mission constraints almost perfectly: buildable in weeks by its founder, nearly 100 percent automated after setup, genuinely recurring, acquired through SEO and developer communities rather than a sales team, and sellable globally in USD from India. Fourth, honesty about the weakness: the competitive moat is execution-grade, not structural - anyone can build a rendering API. The defense is speed of iteration, superior error messages and onboarding support, transparent per-render pricing (competitors use credit abstractions such as PDFShift's 1 credit per 5 MB rule), and a combined PDF-plus-screenshot surface that single-purpose competitors do not offer."));

// ---- 7. Business Plan ----
CH.push(h1("7. Business Plan: Model, Customers and Pricing"));
CH.push(h2("7.1 Value proposition and revenue model"));
CH.push(body("PageForge sells rendering as infrastructure: a single POST request with HTML or a URL returns a finished PDF or screenshot. The value proposition is time and reliability - customers avoid installing, scaling, updating and debugging headless browsers, fonts and concurrency themselves. Revenue is usage-based subscription: a permanently free tier (100 renders per month) for evaluation and light use, and paid tiers that scale with volume. Failed renders (4xx/5xx) are never counted against quota, which is both fair and a deliberate trust signal in a market where billing opacity is a common complaint."));
CH.push(caption("Table 4: Pricing ladder vs verified competitors (Dec 2026)"));
CH.push(table(
  ["Plan (PageForge)", "Price/mo", "Includes", "Nearest competitor anchor"],
  [24, 12, 30, 34],
  [
    ["Free", "$0", "100 renders/mo, PDF + screenshot, A4/Letter", "PDFShift free 50 credits; ScreenshotOne and ApiFlash free 100"],
    ["Starter", "$9", "1,000 renders/mo, template variables, custom margins", "PDFShift $9 = 500 credits (we give 2x); ApiFlash $7 = 1,000 screenshots"],
    ["Growth", "$24", "5,000 renders/mo, priority queue, PNG/JPEG", "PDFShift $24 = 2,500 credits; ScreenshotOne $17 = 2,000 screenshots"],
    ["Scale", "$49", "20,000 renders/mo, highest rate limits, priority support", "ScreenshotOne $79 = 10,000; ApiFlash $35 = 10,000"],
  ]
));
CH.push(h2("7.2 Target customers and personas"));
CH.push(body("Three personas drive the plan. The indie SaaS developer (primary) needs PDF export for invoices, receipts or reports and will choose the fastest API that renders correctly on the first try; they find us through Google, GitHub and free-tool pages. The automation-focused agency or no-code builder (secondary) pipelines web-page captures and report PDFs on behalf of clients and values stability plus volume pricing; they convert from comparison content and directories. The SMB software integrator in India (tertiary) builds GST invoice or ledger PDFs into local products and values INR billing via Razorpay and responsive support; they arrive through Indian developer communities. All three are self-serve, which keeps acquisition cost near zero in the early phase."));
CH.push(h2("7.3 Revenue channels"));
CH.push(body("The core channel is subscriptions with monthly overage. Two complement channels are planned only when they reinforce the core: an annual prepay discount (improves cashflow and reduces churn), and later, template packs (invoice, report and letterhead templates rendered through the API) as a low-touch upsell. Nothing else - no ads, no consulting, no marketplace at launch - to keep operations automated and focus intact."));

// ---- 8. Financial Plan ----
CH.push(h1("8. Financial Plan and 12-Month Projections"));
CH.push(h2("8.1 Costs and initial investment"));
CH.push(caption("Table 5: Startup and operating cost structure"));
CH.push(table(
  ["Item", "One-time (INR)", "Monthly (USD)", "Notes"],
  [28, 18, 18, 36],
  [
    ["Domain (pageforge.dev or similar)", "800-1,200/yr", "-", "Pending your approval; brand availability checked at purchase time"],
    ["VPS hosting (2-4 GB, headless Chromium)", "-", "$12 initial tier", "Scales: $30 at 25+ paying subs, $70 at 100+; modeled in workbook"],
    ["Payment collection", "-", "2% + GST on revenue", "Razorpay (INR/UPI); Paddle or Lemon Squeezy as merchant of record for USD later"],
    ["Transactional email", "-", "$0 initially", "Resend/SMTP free tiers cover the first months"],
    ["Monitoring and analytics", "-", "$0 initially", "Built-in admin stats now; self-hosted Uptime Kuma later"],
    ["AI/OCR costs", "-", "$0", "None in v1; the product is deterministic rendering, not generative AI"],
    ["Total to first revenue", "About 1,000-2,000", "$12-25", "Well inside the INR 25,000 capital constraint"],
  ]
));
CH.push(h2("8.2 Unit economics"));
CH.push(caption("Table 6: Unit economics (from the live model; ARPU from plan mix 70/25/5)"));
CH.push(table(
  ["Metric", "Value", "Basis"],
  [30, 18, 52],
  [
    ["Blended ARPU", "$14.75 / mo", "SUMPRODUCT of $9/$24/$49 prices and 70/25/5 plan mix"],
    ["Monthly churn (assumption)", "6%", "Developer tool on monthly plans; annual plans would reduce it later"],
    ["Gross margin", "96.6%", "1 minus render compute and payment fees over ARPU"],
    ["Customer lifetime value", "$237", "ARPU x gross margin / churn"],
    ["Blended CAC (assumption)", "$50", "SEO/content-led; includes allowance for small paid experiments"],
    ["LTV:CAC", "4.7x", "LTV / CAC; healthy above 3x"],
    ["CAC payback", "3.5 months", "CAC / (ARPU x gross margin)"],
    ["Marginal cost per render", "About $0.0004", "VPS CPU-second amortization at modelled volumes"],
  ]
));
CH.push(h2("8.3 Scenarios, break-even and honest probability"));
CH.push(body("Three scenarios model 12 months of visitor growth compounding from a zero-audience start (monthly growth 25/35/40 percent from bases of 400/600/800 visitors), 2.5 percent visit-to-signup conversion, and 4 percent of new signups choosing a paid plan. These are deliberately modest for a bootstrapped API entering a competitive niche through SEO. The workbook lets you edit every assumption."));
CH.push(caption("Table 7: 12-month outcomes by scenario (MRR in USD; payers are expected values)"));
CH.push(table(
  ["Metric", "Conservative", "Realistic", "Optimistic"],
  [34, 22, 22, 22],
  [
    ["Visitors, month 12", "About 4,700/mo", "About 15,400/mo", "About 32,600/mo"],
    ["Paying subscribers, month 12", "18.2", "52.9", "97.8"],
    ["MRR month 3", "$21.4", "$35.2", "$49.1"],
    ["MRR month 6", "$59.5", "$115.8", "$175.5"],
    ["MRR month 12", "$267.9", "$780.7", "$1,442.1"],
    ["Realistic run-rate in INR (month 12)", "-", "About 70,000/mo", "-"],
    ["Cash break-even month (direct costs)", "Month 5", "Month 3", "Month 2"],
  ]
));
CH.push(figure("/home/z/my-project/scripts/docxgen/chart_mrr.png", 560));
CH.push(figCaption("Figure 2: 12-month MRR projection by scenario; every input is editable in the workbook"));
CH.push(body("Break-even here means direct cash costs (hosting, fees, email) are covered by revenue; it excludes founder time, which is treated as an investment rather than a cost in year one. The honest success estimate: a 30 to 35 percent probability of reaching USD 500 MRR within 12 months. The reasoning: the niche has proven solo demand, but distribution is the bottleneck for a new entrant without an audience, SEO compounds over 3-6 months rather than weeks, and the incumbent set is competent. The failure mode is not building the wrong product - it is failing to earn attention. Chapters 9 and 14 exist precisely to manage that risk, and Chapter 13 defines measurable kill/pivot criteria so that failure, if it comes, is cheap and fast rather than slow and demoralizing."));

// ---- 9. Go-to-Market ----
CH.push(h1("9. Go-to-Market and Customer Acquisition"));
CH.push(h2("9.1 SEO keyword map and content plan"));
CH.push(body("Acquisition is SEO-led because developer intent queries convert self-serve and compound over time. Only two volumes were verifiable from public sources (html to pdf at 33,100 per month and convert html to pdf at 1,300 per month, per SemRush data for html2pdf.com); all other volumes are marked unverified in the workbook rather than guessed. Competitors already farm comparison queries (PDFShift publishes per-competitor alternative pages; ScreenshotOne publishes best-of lists), which validates commercial intent for the alternative-keyword cluster."));
CH.push(caption("Table 8: Priority keyword targets and landing pages"));
CH.push(table(
  ["Keyword / cluster", "Volume", "Intent", "Landing target"],
  [34, 16, 16, 34],
  [
    ["html to pdf / convert html to pdf", "33,100 / 1,300 (verified)", "Tool", "Free no-signup converter page funneling to the API"],
    ["html to pdf api / url to pdf api", "Not verified", "Build", "Homepage and docs quickstart"],
    ["html to pdf nodejs / python / javascript", "Not verified", "Build", "Tutorial articles with working code"],
    ["playwright pdf generation / puppeteer html to pdf", "Not verified", "Build", "Self-host vs API comparison tutorial"],
    ["wkhtmltopdf alternative", "Not verified", "Migrate", "Migration guide (wkhtmltopdf is archived/unmaintained)"],
    ["best html to pdf api / best screenshot api", "Not verified", "Compare", "Honest comparison page including ourselves"],
    ["pdfshift / screenshotone / docraptor alternative", "Not verified", "Buy", "Per-competitor alternative pages"],
  ]
));
CH.push(body("Six content assets are planned for the first 60 days: the free converter tool page; an honest per-render pricing comparison of HTML-to-PDF APIs; a wkhtmltopdf migration guide; a Node.js methods benchmark (Puppeteer, Playwright, WeasyPrint, API); a Playwright self-host versus API tutorial; and a URL-to-PDF pipeline tutorial. Cross-posting to Dev.to, Hashnode and Medium with canonical URLs accelerates indexing and adds profile backlinks. The free tool page is the cornerstone: a ScreenshotOne founder note credits free tools for its SEO growth, and one founder publicly reported 20-30 new customers per month from exactly this developer-SEO funnel."));
CH.push(h2("9.2 Distribution channels ranked for a zero budget"));
CH.push(caption("Table 9: Distribution channels, ranked by expected cost-per-result at $0 spend"));
CH.push(table(
  ["Channel", "Action", "Policy notes (verified Dec 2026)"],
  [22, 40, 38],
  [
    ["Free-tool SEO funnel", "Ship the converter page; submit to Search Console", "Low risk; keep it genuinely useful to avoid thin-content filtering"],
    ["GitHub", "Public repo with SDK examples; PR curated lists", "public-apis/public-apis (506k stars) and public-api-lists exist; lead with the 100 free/mo tier"],
    ["API directories", "Submit: publicapis.dev, free-apis.github.io, publicapi.dev, apis.io", "RapidAPI still relevant in 2026 (Nokia spun it back independent, Dec 2026); free OpenAPI import"],
    ["Reddit", "r/SideProject launch (self-promo allowed); r/webdev only in Showoff Saturday; r/InternetIsBeautiful for the free tool", "r/webdev enforces 9:1 self-promotion ratio; disclose ownership to avoid bans"],
    ["Dev.to / Hashnode / Medium", "Cross-post all articles, canonical to our blog", "Low traffic value; indexing speed and backlinks are the point"],
    ["Hacker News (Show HN)", "One Show HN post, Tue-Thu morning ET, be in comments all day", "Self-promotion tolerated via Show HN only; expect 100-1,000 visits if it lands, zero if not (estimate)"],
    ["Product Hunt", "Single launch in week 3-4 with prepared assets", "Mixed returns in 2026; do it once for the durable backlink and badge"],
  ]
));
CH.push(h2("9.3 Onboarding and conversion funnel"));
CH.push(body("The funnel is: search or community visit, free converter or landing page, signup (email only), first render within minutes (the activation moment), quota nudge at day 3, upgrade decision at day 7. Three onboarding emails are drafted and ready (a 3-line quickstart immediately after signup, a tips-and-tricks nudge at day 3, and a transparent upgrade email at day 7 that states plainly what happens when the free quota runs out). Activation - the first successful render - is the single metric that predicts conversion, so the first-render experience is engineered into the landing page itself with a no-signup demo."));

// ---- 10. Architecture ----
CH.push(h1("10. Product Design and Technical Architecture"));
CH.push(h2("10.1 System architecture"));
CH.push(body("The MVP is a single Next.js 16 application (App Router, TypeScript, Tailwind, shadcn/ui) serving the marketing site, documentation, dashboard and the public API from one origin. Persistence is Prisma over SQLite for the MVP (a one-command migration to PostgreSQL is planned when concurrency requires it). Rendering uses a Playwright-managed Chromium instance pool with per-request browser contexts: page.pdf() for documents and page.screenshot() for captures. A long-lived browser process with short-lived contexts keeps render latency around one second while isolating requests."));
CH.push(caption("Table 10: Core data model (Prisma)"));
CH.push(table(
  ["Model", "Key fields", "Purpose"],
  [18, 42, 40],
  [
    ["User", "email, passwordHash, plan, planResetsAt", "Accounts; plan determines monthly quota"],
    ["ApiKey", "prefix, hash (sha256), name, lastUsedAt, revokedAt", "Bearer auth; raw keys are shown once and never stored"],
    ["UsageEvent", "endpoint, status, bytes, durationMs", "Metering, quotas, per-day usage analytics"],
    ["RazorpayOrder", "orderId, amount, status", "Test-mode order lifecycle; activation on verified payment"],
  ]
));
CH.push(h2("10.2 Security and abuse controls"));
CH.push(body("Security controls are implemented, not aspirational: API keys are stored only as SHA-256 hashes with display prefixes; passwords are bcrypt-hashed; sessions are HttpOnly cookies; request bodies are capped at 2 MB with a 30-second render timeout; per-key rate limiting (10 requests per minute) and per-IP demo limiting (5 per minute) are active; and the URL endpoints enforce an SSRF guard that rejects localhost, private ranges, link-local and metadata addresses and allows only ports 80 and 443. Quota enforcement returns HTTP 402 with a clear message, and 4xx/5xx renders are never counted, so customers are never billed for our failures."));
CH.push(h2("10.3 Scalability path"));
CH.push(body("The scaling plan follows observed load, not speculation: first a bigger VPS and a render queue; then splitting the renderer into a dedicated worker service behind the same API surface; then PostgreSQL and object storage for high-volume customers; and finally regional renderer instances if international latency justifies it. Cost growth is stepwise (the workbook models USD 12, 30 and 70 infrastructure tiers at 0-24, 25-99 and 100+ paying subscribers) and remains under 10 percent of revenue in every modeled scenario."));

// ---- 11. MVP Implementation Report ----
CH.push(h1("11. MVP Implementation Report and Verification Evidence"));
CH.push(body("The MVP was implemented in this workspace at /home/z/my-project/pageforge and is running in production mode on the preview. It includes the complete storefront and the complete API surface: landing page with a no-signup live demo, pricing page, API documentation, signup/login, dashboard with API key management and usage analytics, an authenticated playground, an admin stats endpoint, Razorpay test-mode order flow with an explicitly labeled demo activation (no payment keys are configured - real payments remain gated on your approval), and both public render endpoints."));
CH.push(caption("Table 11: Verification evidence (all tests executed Dec 26, 2026)"));
CH.push(table(
  ["Check", "Result", "Evidence"],
  [34, 18, 48],
  [
    ["Production build", "PASS", "next build completed; next start serving on port 3000"],
    ["Preview gate", "PASS", "preview-check reports {\"status\":\"ready\",\"port\":3000,\"httpStatus\":200}"],
    ["Public pages", "PASS", "GET /, /pricing, /docs, /login, /signup, /privacy, /terms all HTTP 200"],
    ["Signup and key creation", "PASS", "POST /api/auth/signup 201; POST /api/keys 201 with key returned once"],
    ["Authenticated PDF render", "PASS", "POST /api/v1/pdf returned 200, application/pdf, 14,433 bytes, valid PDF-1.4, 1 page"],
    ["Public demo render", "PASS", "POST /api/demo/pdf returned 200, application/pdf, 13,997 bytes"],
    ["URL screenshot", "PASS", "POST /api/v1/screenshot of example.com returned 200, image/png, 71,788 bytes, 1280x720"],
    ["Missing API key", "PASS", "401 with structured invalid_api_key error"],
    ["SSRF guard", "PASS", "Screenshot of http://127.0.0.1:3000/admin rejected with 422 bad_request"],
    ["Demo rate limit", "PASS", "7 rapid demo calls: calls 1-4 HTTP 200, calls 5-7 HTTP 429"],
    ["Admin stats", "PASS", "200 with live totals (users, keys, renders this month, revenue USD 0)"],
    ["Database", "PASS", "Prisma schema pushed and seeded; note: the runtime resolves DATABASE_URL to /home/z/my-project/db/custom.db"],
  ]
));
CH.push(body("Honest scope statement: everything listed above was executed and observed, not assumed. What remains demo-mode is payments (Razorpay keys intentionally unset; the pricing page discloses that activation is demo-only until you approve real payment setup) and public hosting (the app runs in this sandbox preview; deployment to a public domain is an approval gate). Owner-only testing credentials seeded for verification are demo@pageforge.dev / demo1234 and they are not displayed anywhere in the public UI."));

// ---- 12. Automation map ----
CH.push(h1("12. Automated Revenue System and Passive-Operations Map"));
CH.push(body("The business receives money through a single self-serve loop: a developer finds PageForge through search, a directory, GitHub or a community post; tries the no-signup demo; signs up; renders successfully within minutes; hits the free quota in real use; and upgrades through checkout. Payments then recur monthly without any human touch. This loop is exactly what was built in the MVP, with the payment step in demo mode pending your approval."));
CH.push(caption("Table 12: Operation-by-operation automation map"));
CH.push(table(
  ["Operation", "Automation level", "How it runs / what you do"],
  [28, 18, 54],
  [
    ["Customer acquisition", "Fully automated", "SEO pages, free tool, directories, GitHub - all evergreen after publishing"],
    ["Signup, keys, metering", "Fully automated", "Self-serve; hashed keys, quotas, usage logging"],
    ["Rendering and delivery", "Fully automated", "Chromium pool; failed renders not billed"],
    ["Payments and renewals", "Fully automated (after setup)", "Razorpay subscription/orders + webhook activation; pending your keys"],
    ["Emails", "Fully automated (after setup)", "3 onboarding emails triggered by events; approval gate for the email provider"],
    ["Support", "Mostly automated", "Docs, error messages and FAQs absorb most load; you answer the remainder (est. 1-3 h/week early)"],
    ["Monitoring and alerts", "Fully automated", "Built-in admin stats now; uptime alerting to be added with the monitoring service"],
    ["Marketing content", "AI-assisted, human-reviewed", "Drafts generated with AI, reviewed and published by you weekly"],
    ["Refunds, disputes, abuse", "Occasional human", "Rare events; policies and log evidence already in place"],
  ]
));
CH.push(body("A candid passive-income assessment: after launch and the 30-day checklist, the steady-state workload is realistically 2 to 4 hours per week - support replies, one content item per week, and a weekly metrics review. That is materially passive by solo-business standards (no daily ops, no order fulfillment, no manual delivery), but it is not zero, and any claim otherwise would be dishonest. The design goal was that effort should not scale with customer count: metering, delivery, billing and analytics are all per-customer automatic, which is exactly what the usage-event architecture provides."));

// ---- 13. Risks ----
CH.push(h1("13. Risks, Compliance and Failure Scenarios"));
CH.push(caption("Table 13: Risk register with mitigations"));
CH.push(table(
  ["Risk", "Likelihood", "Impact", "Mitigation"],
  [30, 12, 12, 46],
  [
    ["Incumbents out-execute on SEO and features", "High", "Medium", "Out-niche them on honesty and error quality; combined PDF+screenshot surface; publish comparisons they cannot (transparent per-render math)"],
    ["SEO compounds slower than planned", "Medium", "High", "Diversify from week 1: directories, GitHub, Reddit, Show HN; kill/pivot criteria below keep downside cheap"],
    ["Free-tier abuse drives infra cost", "Medium", "Low", "2 MB body cap, 30 s timeout, per-key and per-IP limits, quota caps, infra tier alarms"],
    ["Razorpay KYC or payment friction", "Medium", "Medium", "Demo mode until approved; USD merchant-of-record option as fallback"],
    ["Churn above 6% modelled", "Medium", "Medium", "Annual plan later; activation emails; exit-survey to find and fix the top leak"],
    ["Headless-browser security incident", "Low", "High", "SSRF guard, sandboxed contexts, body caps, no shell execution, prompt patching of Chromium CVEs"],
    ["Regulatory (India): GST on exported services, privacy", "Low", "Medium", "Register GST when required for export zero-rating; publish privacy policy and data-retention terms (already scaffolded pages)"],
    ["Brand/domain availability issues", "Low", "Low", "Working brand only; check availability at purchase; alternatives prepared"],
  ]
));
CH.push(body("Compliance notes for India: exported SaaS to foreign customers is zero-rated under GST but requires registration and filings to claim it; Razorpay handles INR collection and settles after KYC; the privacy and terms pages shipped with the MVP must be completed with your legal name and entity details before public launch, and resume of customer data (HTML submitted for rendering) is minimized by design with no retention beyond transient processing unless persistence is purchased. Kill/pivot criteria, decided now so they are not negotiated later: if by day 60 the site has fewer than 2,000 monthly visitors and fewer than 60 free signups from all channels combined, or if by day 90 fewer than 3 paying customers exist, the plan pauses and the runner-up (invoice OCR API with the GST wedge, which reuses this same infrastructure) is evaluated against the same criteria - rather than sinking more months into distribution that is not working."));

// ---- 14. Roadmap ----
CH.push(h1("14. 90-Day Roadmap, Approvals and Continuous Management"));
CH.push(h2("14.1 Phased roadmap with measurable goals"));
CH.push(caption("Table 14: 90-day execution roadmap"));
CH.push(table(
  ["Phase", "Focus", "Measurable goals"],
  [22, 34, 44],
  [
    ["Days 0-30: Validation", "Public launch behind approvals; publish repo, docs, pricing, free tool; directories and first articles", "100+ free signups; activation rate above 40%; first 10 keyword indexations"],
    ["Days 31-60: Traction", "Comparison pages; Show HN; Product Hunt once; onboarding email wiring; first customer interviews", "500+ signups cumulative; 5+ paying customers; USD 50-100 MRR"],
    ["Days 61-90: Scale decision", "Double down on the best channel measured by signups per hour of effort; annual plan; invoice-OCR expansion spike", "15+ paying customers; USD 200+ MRR realistic path; churn under 8%"],
  ]
));
CH.push(h2("14.2 Approval gates - nothing spends or publishes without you"));
CH.push(caption("Table 15: Items requiring your explicit approval before action"));
CH.push(table(
  ["#", "Action", "Approx. cost", "Why it needs you"],
  [8, 34, 18, 40],
  [
    ["1", "Domain purchase (pageforge.dev or alternative)", "INR 800-1,200/yr", "Spends money; brand choice is yours"],
    ["2", "Razorpay account + KYC + API keys", "2% + GST per transaction", "Financial account in your name; KYC documents"],
    ["3", "Transactional email provider (Resend or SMTP)", "$0 tier first", "Uses your domain identity; approval before sending as you"],
    ["4", "Public deployment (site-deploy) + Search Console", "$0-12/mo", "Publishing publicly requires your approval per mission rules"],
    ["5", "Paid experiments (later, optional)", "From $50 total", "Any ad spend; only after organic channels are measured"],
  ]
));
CH.push(h2("14.3 Continuous management cadence"));
CH.push(body("From launch, the operating rhythm is a weekly business review covering: revenue and MRR movement, signups and activation rate, top channels by signups-per-effort, render success rate and latency, support themes, cost drift, and one improvement shipped per week, prioritized by expected impact on activation or conversion. The admin stats endpoint and the usage-event table provide these numbers without any manual tracking, and the workbook is updated monthly so the model tracks reality rather than hope. Blocked decisions, pending approvals and measurable outcomes will be maintained as a running log so the next improvement is always identified proactively rather than waiting for you to ask."));

// ---- Appendix ----
CH.push(h1("Appendix A: Key Sources and Verification Notes"));
CH.push(body("Primary sources verified directly in December 2026: PDFShift pricing (pdfshift.io/pricing), ScreenshotOne pricing (screenshotone.com/pricing), ApiFlash pricing (apiflash.com/pricing), ScreenshotOne's $200K ARR post (screenshotone.com/blog) and the Indie Hackers report of $25k+ MRR with 800+ customers. Agent-researched sources carried into scoring (each recorded in the workbook's Sources sheet): Healthchecks.io 9-year solo metrics, invoice OCR API market size (Business Research Insights), Veryfi plan minimums, AI interview and chatbot market reports (NextMSC, Grand View Research), India WhatsApp usage statistics, GST e-invoicing mandate (GST portal), job-board listing prices (We Work Remotely, Cutshort), and Google AI Overviews CTR impact (PPC Land). DocRaptor pricing could not be verified (404 on direct fetch) and is marked as such wherever referenced. No revenue, market or pricing figure in this report was fabricated; where data was unavailable it is labeled unverified or assumption."));

// ================= DOCUMENT =================
const doc = new Document({
  creator: "Z.ai",
  styles: {
    default: {
      document: {
        run: { font: FONT, size: 24, color: PAL.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: FONT_H, size: 32, bold: true, color: PAL.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 380, lineRule: "atLeast" }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: FONT_H, size: 28, bold: true, color: PAL.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 340, lineRule: "atLeast" }, outlineLevel: 1 },
      },
    },
  },
  sections: [
    { // Section 1: cover — margin 0, no footer
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCoverR1({
        title: "PageForge API: Business Selection, Plan and MVP Execution Report",
        subtitle: "Autonomous discovery and scoring of 20 online business opportunities, financial model, go-to-market plan, and a verified working MVP for the selected business",
        englishLabel: "FIRST MISSION REPORT",
        metaLines: [
          "Prepared for: The Owner (solo founder, India)",
          "Selected business: PageForge API - HTML-to-PDF and URL screenshot rendering API",
          "Date: 26 December 2026",
          "Status: MVP built and verified; public launch pending owner approvals",
        ],
        footerLeft: "Confidential - internal planning document",
        footerRight: "December 2026",
        palette: PAL,
      }),
    },
    { // Section 2: front matter — TOC, Roman numerals
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      footers: { default: pageFooter(true) },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: FONT_H, color: PAL.primary })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
            italics: true, size: 18, color: "888888", font: FONT,
          })],
        }),
        // No trailing PageBreak here: the body is a separate NEXT_PAGE section,
        // and PageBreak + NEXT_PAGE section break would create a blank page.
      ],
    },
    { // Section 3: body — Arabic from 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter(false) },
      children: CH,
    },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync("/home/z/my-project/download/PageForge-Business-Plan-and-MVP-Report.docx", buf);
  console.log("docx written:", buf.length, "bytes");
});
