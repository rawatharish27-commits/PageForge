#!/usr/bin/env python3
"""Build opportunity scoring matrix + financial model workbook.
Output: /home/z/my-project/download/opportunity-scoring-and-financial-model.xlsx
"""
import sys, os

XLSX_SKILL_DIR = "/home/z/my-project/skills/xlsx"
for sub in [XLSX_SKILL_DIR, os.path.join(XLSX_SKILL_DIR, "templates")]:
    if sub not in sys.path:
        sys.path.insert(0, sub)

from base import *  # design tokens + helpers
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.formatting.rule import ColorScaleRule

OUT = "/home/z/my-project/download/opportunity-scoring-and-financial-model.xlsx"

INPUT_FONT = Font(name=FONT_NAME, size=11, color="0000FF")          # blue = editable input
INPUT_FILL = PatternFill("solid", fgColor="FEF9E7")                  # light amber bg for inputs
XREF_FONT = Font(name=FONT_NAME, size=11, color="008000")            # green = cross-sheet ref

FMT_PCT = "0.0%"
FMT_USD = "$#,##0.00"
FMT_USD_INT = "$#,##0"
FMT_INT = "#,##0"
FMT_DEC1 = "#,##0.0"

# ----------------------------------------------------------------------------
# Data: 20 opportunities. Scores 0-100 per criterion (research synthesis Dec 2026)
# ----------------------------------------------------------------------------
CRITERIA = ["Market Demand (20%)", "Profit Potential (20%)", "Competitive Advantage (15%)",
            "Automation Potential (15%)", "Low Initial Investment (10%)",
            "Recurring Revenue (10%)", "CAC Feasibility (10%)"]
WEIGHTS = [20, 20, 15, 15, 10, 10, 10]

# name, category, demand evidence (short + source domain), competitor/price anchor, 7 scores, key risk
OPS = [
    ("Developer rendering API (HTML-to-PDF + URL screenshot)", "B2D API / micro-SaaS",
     "ScreenshotOne solo founder: $25k+ MRR, 800+ paying customers (indiehackers.com)",
     "PDFShift $9-$999/mo; ScreenshotOne $17-$259/mo; ApiFlash $7-$180/mo (pricing pages verified directly)",
     (75, 75, 55, 95, 95, 85, 55), "Commoditization; free-tier abuse; infra cost spikes"),
    ("Invoice/receipt OCR & data-extraction API (India GST wedge)", "B2B API",
     "Invoice OCR API market $2.11B (2026) to $11.43B (2035), 20.5% CAGR (businessresearchinsights.com)",
     "Veryfi $0.16/invoice with $500/mo minimum; Mindee free 250 pages then from EUR 44/mo",
     (80, 70, 60, 90, 85, 80, 50), "Accuracy liability; LLM cost drift; incumbents add India support"),
    ("Cron-job / uptime monitoring SaaS", "B2D SaaS",
     "Healthchecks.io solo: $14,043 MRR, 652 customers after 9 years (blog.healthchecks.io)",
     "Healthchecks.io $5/mo; Cronitor ~$2/monitor + $5/user; UptimeRobot $8/mo for 10 jobs",
     (60, 75, 40, 95, 95, 90, 45), "Slow-growth ceiling; open-source self-hosting caps pricing"),
    ("Productized AI audit services (SEO/GEO visibility reports)", "Automated service",
     "White-label SEO audits resold by agencies at $299-$699/client/mo (outreachbloom.com)",
     "SEOGrow AI audit $9.99 one-time; MetricSpot $29-$49/mo white-label",
     (75, 70, 40, 85, 85, 75, 60), "Fast commoditization; scraping ToS; LLM cost drift"),
    ("Niche job board (India fresher / remote tech)", "Media / marketplace",
     "$299 per 30-day listing on We Work Remotely; Cutshort flat INR 10,000/mo (weworkremotely.com, cutshort.io)",
     "WeWorkRemotely $299/listing; Cutshort INR 10,000/mo unlimited postings",
     (75, 65, 50, 80, 85, 55, 65), "Cold-start chicken-and-egg; incumbents bundle free listings"),
    ("GST e-invoicing / compliance middleware (India)", "India B2B API",
     "E-invoicing mandatory for turnover above INR 5 crore since Aug 2023 (einvoice1.gst.gov.in)",
     "ClearTax / Masters India / MasterGST - all sales-contact pricing, no transparent per-IRN API",
     (75, 65, 65, 75, 60, 85, 30), "GSP/regulatory shifts; trust barrier without brand; compliance liability"),
    ("Websites-as-a-Service for local Indian SMBs", "Automated service",
     "India SMB website care plans priced INR 2,500-30,000/mo (appzime.com); ~63% MSMEs lack digital marketing",
     "GlobalWebsiteDesigner INR 1,999-7,999/mo care plans; Dukaan INR 2,500/yr DIY",
     (80, 70, 45, 55, 85, 75, 50), "Churn and scope creep; DIY builders undercut; sales is manual"),
    ("Niche Chrome extensions with paid upgrades", "B2C extension",
     "Simplify: 2M+ users, 200M+ applications autofilled, premium $19.99/wk (simplify.jobs)",
     "Simplify+ $19.99/wk or $39.99/mo; JobWizard freemium; Loopcv subscription",
     (75, 60, 35, 85, 90, 50, 60), "Platform ToS risk (LinkedIn); Chrome MV3 policy shifts; one-trick churn"),
    ("WhatsApp Business API automation for Indian SMBs", "SMB SaaS",
     "India: 535.8M WhatsApp users, largest market globally (couponsly.in)",
     "WATI from ~INR 2,999/mo; AiSensy from INR 1,500/mo; Interakt per-conversation pricing",
     (90, 40, 20, 70, 55, 75, 35), "Meta policy/number bans; BSP price war; onboarding friction"),
    ("AI ATS resume checker / resume scanner", "B2C AI tool",
     "'ATS resume checker' ~14,800 and 'AI resume builder' ~33,100 monthly searches (microgaps.com)",
     "Resume.io $2.95 trial then $24.95/4wk; Jobscan $49.95/mo; Teal $29/mo",
     (85, 55, 25, 90, 95, 30, 40), "High churn (one-shot buyers); incumbent ad budgets; billing-trust backlash"),
    ("AI mock-interview / interview-prep copilot", "B2C AI tool",
     "AI interview market $1.52B (2025) to $14.51B (2035), 24.5% CAGR (nextmsc.com)",
     "Final Round AI $25-$90/mo; interviewing.io human mocks $179+/session",
     (80, 60, 30, 85, 80, 35, 45), "Voice-AI COGS; 'cheating tool' stigma; interview-season churn"),
    ("AI chatbot / FAQ widget builder for SMB sites", "SMB SaaS",
     "Chatbot market $9.6B (2025) to $41.2B (2033), 19.6% CAGR (grandviewresearch.com)",
     "Chatbase $40/$150/$500 monthly tiers; Quidget from $16/mo",
     (80, 50, 25, 85, 75, 70, 45), "Extremely crowded; LLM COGS; SMB churn and support load"),
    ("AI content repurposing & social scheduling for creators", "Creator tool",
     "OpusClip claims 20M+ creators (opus.pro); heavy video-AI COGS reported across tools",
     "OpusClip freemium + paid plans; Repurpose.io ~$350/yr Starter",
     (75, 45, 25, 70, 55, 60, 40), "GPU/transcription COGS; funded competitors; creator churn"),
    ("Programmatic-SEO directories (AI tools / coaching / D2C)", "Media / directory",
     "AI directory listings priced $49-$437 (theresanaiforthat.com, aitoolsdirectory.com)",
     "There's An AI For That $49 review; AI Tools Directory $99/$299; Futurepedia ~$497 premium",
     (65, 55, 40, 75, 90, 45, 60), "AI Overviews organic CTR collapse (-61% informational); thin moat"),
    ("Paid communities / Telegram-Discord subscription bots", "Community",
     "Median price $38/mo across 172 paid Skool communities (skoolmakers.com)",
     "Skool $9/mo + 10% fee; Whop 2.7% + $0.30; BotSubscription for automated access",
     (70, 60, 35, 45, 90, 70, 45), "Retention needs daily human value; SEBI crackdown risk in finance niches"),
    ("Digital products (Notion/spreadsheet templates, UI kits)", "Digital products",
     "Gumroad active marketplace with 10% + $0.50 fees; median seller earns little (gumroad.com)",
     "Gumroad 10% + $0.50; Etsy $0.20 + 6.5% + processing; Payhip 5% free plan",
     (60, 50, 30, 70, 90, 25, 45), "Saturation and piracy; one-time revenue only; distribution is the moat"),
    ("Info products (online courses, ebooks, paid newsletters)", "Education / media",
     "E-learning market $275.9B (2026) to $506.6B (2032) (mordorintelligence.com)",
     "Substack 10% of paid revenue; Gumroad 10% + $0.50; Skool $9/mo + 10%",
     (60, 55, 35, 40, 90, 50, 40), "No distribution without audience; content treadmill; piracy"),
    ("Affiliate content sites / programmatic affiliate", "Content / affiliate",
     "Amazon Associates pays 0-10% by category with 2026 rate cuts up to 50% (digitalapplied.com, adweek.com)",
     "Amazon Associates 0-10%; Shopify affiliate up to 10%",
     (55, 45, 25, 35, 85, 15, 50), "Algorithm updates wipe traffic; AI Overviews CTR decline; commission cuts"),
    ("Print-on-demand merchandise", "E-commerce",
     "Global POD market ~$10.8B (2025) to ~$13.1B (2026); ~20% average margins (stealwhatworks.com)",
     "Etsy $0.20 listing + 6.5% + processing; Printify free + per-base-product cost",
     (50, 35, 20, 45, 85, 10, 40), "Ad costs exceed margins; IP takedowns; refunds"),
    ("Dropshipping / generic e-commerce", "E-commerce",
     "India dropshipping $9B (2025) to $25.35B (2031) per Ken Research; practitioners report thin margins",
     "Dukaan INR 2,500/yr + 3.99% fee; Shopify/Dukaan free entry tiers",
     (60, 30, 15, 40, 50, 10, 35), "Ad-spend burn; COD RTO/fraud; razor margins; daily manual ops"),
]

TOP3 = {1, 2, 3}       # after ranking: Dev API, Invoice OCR, Cron monitoring
TOP5 = {1, 2, 3, 4, 5} # shortlist

wb = Workbook()
wb.properties.creator = "Z.ai"

# ============================================================================
# Sheet 1: Opportunity Matrix
# ============================================================================
ws = wb.active
ws.title = "Opportunity Matrix"
# columns: B #, C name, D category, E evidence, F..L scores, M weighted, N rank, O stage, P risk
last_col = 16  # B..P
setup_sheet(ws, title="Online Business Opportunity Scoring Matrix - 20 Opportunities (research: Dec 2026)", last_col=last_col)
ws.cell(row=4, column=2, value="Criterion weights (%)").font = font_subheader()
for i, w in enumerate(WEIGHTS):
    c = ws.cell(row=4, column=6 + i, value=w)  # F4:L4
    c.font = INPUT_FONT; c.fill = INPUT_FILL; c.alignment = align_number(); c.number_format = FMT_INT
ws.cell(row=4, column=13, value="Sum check:").font = font_caption()
sc = ws.cell(row=4, column=14, value="=SUM(F4:L4)")
sc.font = font_caption(); sc.number_format = FMT_INT
ws.row_dimensions[4].height = 20

HEADERS = ["#", "Opportunity", "Category", "Buyer pain / demand evidence"] + CRITERIA + \
          ["Weighted Score", "Rank", "Stage", "Key Risk"]
for col_idx, h in enumerate(HEADERS, start=2):
    ws.cell(row=5, column=col_idx, value=h)
style_header_row(ws, row_num=5, col_start=2, col_end=last_col)

DATA_START = 6
for i, (name, cat, evidence, anchor, scores, risk) in enumerate(OPS):
    r = DATA_START + i
    ws.cell(row=r, column=2, value=i + 1)
    ws.cell(row=r, column=3, value=name)
    ws.cell(row=r, column=4, value=cat)
    ws.cell(row=r, column=5, value=evidence + " | Competitors: " + anchor)
    for j, s in enumerate(scores):
        c = ws.cell(row=r, column=6 + j, value=s)
        c.number_format = FMT_INT
        c.alignment = align_number()
    m = ws.cell(row=r, column=13, value=f"=ROUND(SUMPRODUCT($F$4:$L$4,F{r}:L{r})/100,2)")
    m.number_format = FMT_DEC1; m.alignment = align_number()
    n = ws.cell(row=r, column=14, value=f"=RANK(M{r},$M${DATA_START}:$M${DATA_START + len(OPS) - 1},0)")
    n.number_format = FMT_INT; n.alignment = align_number()
    if i + 1 in TOP3:
        stage = "TOP 3 - deep dive"
    elif i + 1 in TOP5:
        stage = "Shortlist top 5"
    else:
        stage = "Scored"
    ws.cell(row=r, column=15, value=stage)
    ws.cell(row=r, column=16, value=risk)
    style_data_row(ws, row_num=r, col_start=2, col_end=last_col, row_index=i)
    for col in range(6, 15):
        ws.cell(row=r, column=col).alignment = align_number()

DATA_END = DATA_START + len(OPS) - 1
ws.conditional_formatting.add(
    f"M{DATA_START}:M{DATA_END}",
    ColorScaleRule(start_type="min", start_color="F8696B",
                   mid_type="percentile", mid_value=50, mid_color="FFEB84",
                   end_type="max", end_color="63BE7B"))
note_r = DATA_END + 2
nc = ws.cell(row=note_r, column=2, value="Scores 0-100 per criterion, synthesized from Dec 2026 web research (see Sources sheet). Weighted Score = SUMPRODUCT(weights, scores)/100. Stage: TOP 3 taken to deep-dive verification; the next 2 complete the shortlist of five.")
nc.font = font_caption()
ws.merge_cells(start_row=note_r, start_column=2, end_row=note_r, end_column=last_col)
ws.freeze_panes = "D6"
auto_fit_columns(ws, min_width=8, max_width=34, header_row=5, data_start_row=DATA_START)
ws.column_dimensions["E"].width = 46
ws.column_dimensions["C"].width = 34
ws.column_dimensions["P"].width = 34

# ============================================================================
# Sheet 2: Financial Model
# ============================================================================
fm = wb.create_sheet("Financial Model")
setup_sheet(fm, title="PageForge API - 12-Month Financial Model (3 scenarios, USD)", last_col=15)

fm.cell(row=4, column=2, value="Assumptions - blue cells are editable inputs").font = font_subheader()

assumptions = [
    ("Starter plan price ($/mo)", 9, FMT_USD),
    ("Growth plan price ($/mo)", 24, FMT_USD),
    ("Scale plan price ($/mo)", 49, FMT_USD),
    ("Plan mix - Starter", 0.70, FMT_PCT),
    ("Plan mix - Growth", 0.25, FMT_PCT),
    ("Plan mix - Scale", 0.05, FMT_PCT),
    ("Monthly churn", 0.06, FMT_PCT),
    ("Visit-to-signup conversion", 0.025, FMT_PCT),
    ("Signup-to-paid conversion", 0.04, FMT_PCT),
    ("Renders per paying sub / mo", 400, FMT_INT),
    ("Renders per free user / mo", 30, FMT_INT),
    ("Variable cost per render ($)", 0.0004, "$0.0000"),
    ("Payment fee % (Razorpay 2% + GST)", 0.0236, FMT_PCT),
    ("Misc fixed cost ($/mo)", 5, FMT_USD),
    ("Infra tier 1 ($/mo)", 12, FMT_USD),
    ("Infra tier 2 ($/mo)", 30, FMT_USD),
    ("Infra tier 3 ($/mo)", 70, FMT_USD),
    ("Infra tier threshold 1 (subs)", 25, FMT_INT),
    ("Infra tier threshold 2 (subs)", 100, FMT_INT),
    ("USD to INR rate (assumption)", 90, FMT_INT),
]
A = {}
r = 5
for label, val, fmt in assumptions:
    fm.cell(row=r, column=2, value=label).font = font_body()
    c = fm.cell(row=r, column=3, value=val)
    c.font = INPUT_FONT; c.fill = INPUT_FILL; c.alignment = align_number(); c.number_format = fmt
    A[label] = f"$C${r}"
    r += 1
arpu_row = r
fm.cell(row=r, column=2, value="ARPU ($/mo) = SUMPRODUCT(prices, mix)").font = font_body()
c = fm.cell(row=r, column=3, value="=ROUND(SUMPRODUCT(C5:C7,C8:C10),2)")
c.alignment = align_number(); c.number_format = FMT_USD
A["ARPU"] = f"$C${arpu_row}"
r += 2

scen_hdr = r
fm.cell(row=r, column=2, value="Scenario inputs (visitor ramp)").font = font_subheader()
r += 1
hdr = r
fm.cell(row=r, column=2, value="Input").font = font_body()
for j, s in enumerate(["Conservative", "Realistic", "Optimistic"]):
    c = fm.cell(row=r, column=3 + j, value=s)
    c.font = font_body()
r += 1
scen_base = {}
for label, vals, fmt in [("Visitor base M1", (400, 600, 800), FMT_INT),
                         ("Monthly visitor growth", (0.25, 0.35, 0.40), FMT_PCT)]:
    fm.cell(row=r, column=2, value=label).font = font_body()
    for j, v in enumerate(vals):
        c = fm.cell(row=r, column=3 + j, value=v)
        c.font = INPUT_FONT; c.fill = INPUT_FILL; c.alignment = align_number(); c.number_format = fmt
    scen_base[label] = r
    r += 1
r += 1

SCEN = [("Conservative", "C"), ("Realistic", "D"), ("Optimistic", "E")]
month_cols = [get_column_letter(3 + i) for i in range(12)]  # C..N

scenario_rows = {}
for sname, scen_col in SCEN:
    fm.cell(row=r, column=2, value=f"{sname} scenario").font = font_subheader()
    fm.merge_cells(start_row=r, start_column=2, end_row=r, end_column=15)
    for cc in range(2, 16):
        fm.cell(row=r, column=cc).fill = PatternFill("solid", fgColor=PRIMARY)
        fm.cell(row=r, column=cc).font = Font(name=FONT_NAME, size=11, bold=HEADER_BOLD, color="FFFFFF")
    r += 1
    fm.cell(row=r, column=2, value="Metric").font = font_header()
    for j, mc in enumerate(month_cols):
        c = fm.cell(row=r, column=3 + j, value=f"M{j + 1}")
        c.font = font_header(); c.fill = fill_header(); c.alignment = align_header()
    c = fm.cell(row=r, column=15, value="Year 1")
    c.font = font_header(); c.fill = fill_header(); c.alignment = align_header()
    r += 1

    rows_def = [
        ("Visitors", FMT_INT, "flow"),
        ("New free signups", FMT_DEC1, "flow"),
        ("Cumulative free users", FMT_DEC1, "stock"),
        ("New paying subs", FMT_DEC1, "flow"),
        ("Churned subs", FMT_DEC1, "flow"),
        ("Paying subs (end of month)", FMT_DEC1, "stock"),
        ("MRR ($)", FMT_USD_INT, "flow"),
        ("Infra cost ($)", FMT_USD, "flow"),
        ("Variable render cost ($)", FMT_USD, "flow"),
        ("Payment fees ($)", FMT_USD, "flow"),
        ("Total costs ($)", FMT_USD, "flow"),
        ("Net cash flow ($)", FMT_USD, "flow"),
        ("Cumulative net cash ($)", FMT_USD, "stock"),
        ("MRR (INR/yr run-rate)", FMT_INT, "calc"),
    ]
    R = {}
    for k, (label, fmt, kind) in enumerate(rows_def):
        R[label] = r + k
    base_r = scen_base["Visitor base M1"]
    grow_r = scen_base["Monthly visitor growth"]

    for k, (label, fmt, kind) in enumerate(rows_def):
        rr = r + k
        fm.cell(row=rr, column=2, value=label).font = font_body()
        for j, mc in enumerate(month_cols):
            prev = month_cols[j - 1] if j > 0 else None
            cell = fm.cell(row=rr, column=3 + j)
            if label == "Visitors":
                formula = f"={scen_col}${base_r}" if j == 0 else f"={prev}{rr}*(1+{scen_col}${grow_r})"
            elif label == "New free signups":
                formula = f"={mc}{R['Visitors']}*{A['Visit-to-signup conversion']}"
            elif label == "Cumulative free users":
                formula = f"=C{R['New free signups']}" if j == 0 else f"={prev}{rr}+{mc}{R['New free signups']}"
            elif label == "New paying subs":
                formula = f"={mc}{R['Visitors']}*{A['Visit-to-signup conversion']}*{A['Signup-to-paid conversion']}"
            elif label == "Churned subs":
                formula = 0 if j == 0 else f"={prev}{R['Paying subs (end of month)']}*{A['Monthly churn']}"
            elif label == "Paying subs (end of month)":
                formula = f"=C{R['New paying subs']}" if j == 0 else \
                    f"={prev}{rr}+{mc}{R['New paying subs']}-{mc}{R['Churned subs']}"
            elif label == "MRR ($)":
                formula = f"={mc}{R['Paying subs (end of month)']}*{A['ARPU']}"
            elif label == "Infra cost ($)":
                p = f"{mc}{R['Paying subs (end of month)']}"
                formula = f"=IF({p}<{A['Infra tier threshold 1 (subs)']},{A['Infra tier 1 ($/mo)']},IF({p}<{A['Infra tier threshold 2 (subs)']},{A['Infra tier 2 ($/mo)']},{A['Infra tier 3 ($/mo)']}))"
            elif label == "Variable render cost ($)":
                formula = f"=({mc}{R['Paying subs (end of month)']}*{A['Renders per paying sub / mo']}+{mc}{R['Cumulative free users']}*{A['Renders per free user / mo']})*{A['Variable cost per render ($)']}"
            elif label == "Payment fees ($)":
                formula = f"={mc}{R['MRR ($)']}*{A['Payment fee % (Razorpay 2% + GST)']}"
            elif label == "Total costs ($)":
                formula = f"={mc}{R['Infra cost ($)']}+{mc}{R['Variable render cost ($)']}+{mc}{R['Payment fees ($)']}+{A['Misc fixed cost ($/mo)']}"
            elif label == "Net cash flow ($)":
                formula = f"={mc}{R['MRR ($)']}-{mc}{R['Total costs ($)']}"
            elif label == "Cumulative net cash ($)":
                formula = f"=C{R['Net cash flow ($)']}" if j == 0 else f"={prev}{rr}+{mc}{R['Net cash flow ($)']}"
            else:  # INR row: MRR x 12 annualized x FX
                formula = f"={mc}{R['MRR ($)']}*12*{A['USD to INR rate (assumption)']}"
            cell.value = formula
            cell.number_format = fmt
            cell.alignment = align_number()
        oc = fm.cell(row=rr, column=15)
        if kind == "flow":
            oc.value = f"=SUM(C{rr}:N{rr})"
            oc.number_format = fmt
        elif kind == "stock":
            oc.value = f"=N{rr}"
            oc.number_format = fmt
        oc.alignment = align_number()
        style_data_row(fm, row_num=rr, col_start=2, col_end=15, row_index=k)
        for cc in range(3, 16):
            fm.cell(row=rr, column=cc).alignment = align_number()
        fm.cell(row=rr, column=2).font = font_body()
    scenario_rows[sname] = R
    r = r + len(rows_def) + 2

note = fm.cell(row=r, column=2, value="All monetary figures in USD unless labeled INR. Fractional subscribers are expected values. INR row = MRR x 12 x FX (annualized run-rate). Infra tiers assume a single VPS scaled at the 25/100 paying-sub thresholds. Projections are transparent assumptions, not guarantees.")
note.font = font_caption()
fm.merge_cells(start_row=r, start_column=2, end_row=r, end_column=15)
fm.column_dimensions["B"].width = 30
for mc in month_cols + ["O"]:
    fm.column_dimensions[mc].width = 11

# ============================================================================
# Sheet 3: KPI Summary
# ============================================================================
kpi = wb.create_sheet("KPI Summary")
setup_sheet(kpi, title="Unit Economics & Break-even Summary", last_col=4)
kpi.column_dimensions["B"].width = 34
kpi.column_dimensions["C"].width = 14
kpi.column_dimensions["D"].width = 56

FMR = "'Financial Model'"
kpi_rows = []
arpu_ref = f"{FMR}!{A['ARPU']}"
kpi_rows.append(("ARPU ($/mo)", f"={arpu_ref}", FMT_USD, "SUMPRODUCT of plan prices x plan mix (Financial Model)"))
kpi_rows.append(("Monthly churn (input)", f"={FMR}!{A['Monthly churn']}", FMT_PCT, "Assumption: developer tool, monthly plans"))
kpi_rows.append(("Gross margin %", f"=1-({FMR}!{A['Renders per paying sub / mo']}*{FMR}!{A['Variable cost per render ($)']}+{arpu_ref}*{FMR}!{A['Payment fee % (Razorpay 2% + GST)']})/{arpu_ref}", FMT_PCT, "1 - (render COGS + payment fees) / ARPU"))
kpi_rows.append(("LTV ($)", None, FMT_USD, "ARPU x gross margin / monthly churn"))
kpi_rows.append(("Blended CAC - assumption ($)", 50, FMT_USD, "SEO/content-led; allowance for paid experiments (editable input)"))
kpi_rows.append(("LTV:CAC ratio", None, "#,##0.0", "LTV / CAC"))
kpi_rows.append(("CAC payback (months)", None, "#,##0.0", "CAC / (ARPU x gross margin)"))
kpi_rows.append(("Break-even month - Conservative", None, FMT_INT, "First month cumulative net cash turns positive"))
kpi_rows.append(("Break-even month - Realistic", None, FMT_INT, "First month cumulative net cash turns positive"))
kpi_rows.append(("Break-even month - Optimistic", None, FMT_INT, "First month cumulative net cash turns positive"))
kpi_rows.append(("MRR M12 - Conservative ($)", None, FMT_USD_INT, "Financial Model, month 12"))
kpi_rows.append(("MRR M12 - Realistic ($)", None, FMT_USD_INT, "Financial Model, month 12"))
kpi_rows.append(("MRR M12 - Optimistic ($)", None, FMT_USD_INT, "Financial Model, month 12"))
kpi_rows.append(("MRR M12 run-rate - Realistic (INR/yr)", None, FMT_INT, "MRR x 12 x USD/INR assumption"))

r0 = 5
for i, (label, val, fmt, src_txt) in enumerate(kpi_rows):
    rr = r0 + i
    kpi.cell(row=rr, column=2, value=label).font = font_body()
    c = kpi.cell(row=rr, column=3)
    if val is not None:
        c.value = val
        if not isinstance(val, str):
            c.font = INPUT_FONT; c.fill = INPUT_FILL
    c.number_format = fmt
    kpi.cell(row=rr, column=4, value=src_txt).font = font_caption()
    style_data_row(kpi, row_num=rr, col_start=2, col_end=4, row_index=i)
    kpi.cell(row=rr, column=3).alignment = align_number()
    kpi.cell(row=rr, column=4).font = font_caption()
    kpi.cell(row=rr, column=2).font = font_body()

ltv_r = r0 + 3
cac_r = r0 + 4
gm_r = r0 + 2
kpi.cell(row=ltv_r, column=3).value = f"=C{r0}*C{gm_r}/C{r0 + 1}"
kpi.cell(row=r0 + 5, column=3).value = f"=IF(C{cac_r}=0,0,C{ltv_r}/C{cac_r})"
kpi.cell(row=r0 + 6, column=3).value = f"=IFERROR(C{cac_r}/(C{r0}*C{gm_r}),0)"
con_cum = scenario_rows["Conservative"]["Cumulative net cash ($)"]
rea_cum = scenario_rows["Realistic"]["Cumulative net cash ($)"]
opt_cum = scenario_rows["Optimistic"]["Cumulative net cash ($)"]
con_mrr = scenario_rows["Conservative"]["MRR ($)"]
rea_mrr = scenario_rows["Realistic"]["MRR ($)"]
opt_mrr = scenario_rows["Optimistic"]["MRR ($)"]
rea_inr = scenario_rows["Realistic"]["MRR (INR/yr run-rate)"]
for k, cum in enumerate([con_cum, rea_cum, opt_cum]):
    cell = kpi.cell(row=r0 + 7 + k, column=3)
    cell.value = f"=IF(COUNTIF({FMR}!C{cum}:N{cum},\"<0\")>=12,\"Not in Yr 1\",COUNTIF({FMR}!C{cum}:N{cum},\"<0\")+1)"
for k, mrr in enumerate([con_mrr, rea_mrr, opt_mrr]):
    cell = kpi.cell(row=r0 + 10 + k, column=3)
    cell.value = f"={FMR}!N{mrr}"
kpi.cell(row=r0 + 13, column=3).value = f"={FMR}!N{rea_inr}"

prob_r = r0 + len(kpi_rows) + 2
pc = kpi.cell(row=prob_r, column=2, value="Success probability (estimate, not a guarantee): roughly 30-35% chance of reaching $500 MRR within 12 months given SEO-led distribution and a competitive niche; reasoning is documented in the main report. The median outcome for a first micro-SaaS without an existing audience is slower than the Optimistic column.")
pc.font = font_caption()
kpi.merge_cells(start_row=prob_r, start_column=2, end_row=prob_r, end_column=4)
kpi.row_dimensions[prob_r].height = 42

# ============================================================================
# Sheet 4: Sources
# ============================================================================
src = wb.create_sheet("Sources")
setup_sheet(src, title="Research Sources (accessed Dec 2026)", last_col=6)
headers = ["#", "Data point used", "Source URL", "Verification", "Used for"]
for i, h in enumerate(headers, start=2):
    src.cell(row=4, column=i, value=h)
style_header_row(src, row_num=4, col_start=2, col_end=6)
SOURCES = [
    ("PDFShift pricing: free 50 credits/mo; Starter $9 (500 credits) up to $999/mo (1M credits)",
     "https://pdfshift.io/pricing", "Direct fetch (Dec 2026)", "Competitor pricing - rendering API"),
    ("ScreenshotOne pricing: free 100/mo; Basic $17 (2,000); Growth $79 (10,000); Scale $259 (50,000)",
     "https://screenshotone.com/pricing", "Direct fetch (Dec 2026)", "Competitor pricing - screenshot API"),
    ("ApiFlash pricing: free 100/mo; Lite $7 (1,000); Medium $35 (10,000); Large $180 (100,000)",
     "https://apiflash.com/pricing", "Direct fetch (Dec 2026)", "Competitor pricing - screenshot API"),
    ("ScreenshotOne reached $200K ARR with 400+ paying customers after ~3 years",
     "https://screenshotone.com/blog/200000-arr-and-400-paying-customers", "Search result (Dec 2026)", "Demand evidence - rendering APIs"),
    ("ScreenshotOne at $25k+ MRR with 800+ paying customers",
     "https://www.indiehackers.com/post/tech/hitting-25k-mrr-by-making-his-goals-less-ambitious-jQRZDnzwm8DFAaS4Xrq0",
     "Search result (Dec 2026)", "Solo developer API viability"),
    ("HTML-to-PDF API competitive ecosystem active in 2026 (Api2Pdf, PDFBolt, Nutrient, Foxit comparisons)",
     "https://faun.dev/toolbox/api2pdf-vs-pdfbolt", "Search result (Dec 2026)", "Market activity check"),
    ("Healthchecks.io: one-man SaaS, $14,043 MRR and 652 paying customers after 9 years",
     "https://blog.healthchecks.io/2024/07/running-one-man-saas-9-years-in", "Agent research (Dec 2026)", "Cron monitoring scores"),
    ("Invoice OCR API market $2.11B (2026) to $11.43B (2035), 20.5% CAGR",
     "https://www.businessresearchinsights.com/market-reports/invoice-ocr-api-market-115569", "Agent research (Dec 2026)", "Invoice OCR scores"),
    ("Veryfi plans: $0.16/invoice with $500/mo minimum",
     "https://faq.veryfi.com/en/articles/3743986-what-are-the-plans-prices-for-ocr-api", "Agent research (Dec 2026)", "Invoice OCR competitive gap"),
    ("'ATS resume checker' ~14,800 monthly searches; resume-optimization market heading to $1B by 2032",
     "https://www.microgaps.com/gaps/2026-02-06-ai-resume-tailoring-tool", "Agent research (Dec 2026)", "Resume tool scores"),
    ("AI interview market $1.52B (2025) to $14.51B (2035), 24.5% CAGR",
     "https://www.nextmsc.com/report/ai-interview-market-ic4943", "Agent research (Dec 2026)", "Mock interview scores"),
    ("Chatbot market $9.6B (2025) to $41.2B (2033), 19.6% CAGR",
     "https://www.grandviewresearch.com/industry-analysis/chatbot-market", "Agent research (Dec 2026)", "Chatbot widget scores"),
    ("India: 535.8M WhatsApp users, largest market",
     "https://couponsly.in/whatsapp-users-in-india-statistics", "Agent research (Dec 2026)", "WhatsApp automation scores"),
    ("E-invoicing mandatory for turnover above INR 5 crore since Aug 2023",
     "https://einvoice1.gst.gov.in/Others/Notifications", "Agent research (Dec 2026)", "GST e-invoicing scores"),
    ("We Work Remotely: $299 per 30-day job listing; Cutshort INR 10,000/mo unlimited postings",
     "https://weworkremotely.com/post-a-remote-job ; https://cutshort.io/pricing", "Agent research (Dec 2026)", "Job board scores"),
    ("Chatbase pricing $40/$150/$500 monthly tiers",
     "https://www.chatbase.co/blog/chatbase-pricing", "Agent research (Dec 2026)", "Chatbot widget competitor anchor"),
    ("Google AI Overviews reduce organic CTR ~61% on informational queries",
     "https://ppc.land/google-ai-overviews-reduce-organic-ctr-61-paid-traffic-68", "Agent research (Dec 2026)", "Directory/affiliate risk"),
    ("India SMB website care plans INR 2,500-30,000/mo",
     "https://appzime.com/website-maintenance-cost-in-india-2025", "Agent research (Dec 2026)", "WaaS scores"),
    ("White-label SEO audits resold at $299-$699/client/mo",
     "https://outreachbloom.com/white-label-seo-services", "Agent research (Dec 2026)", "Productized AI services scores"),
    ("DocRaptor pricing page returned 404 on direct fetch - pricing NOT independently verified",
     "https://docraptor.com/pricing", "Direct fetch failed", "Transparency note"),
]
for i, (claim, url, ver, used) in enumerate(SOURCES):
    rr = 5 + i
    src.cell(row=rr, column=2, value=i + 1)
    src.cell(row=rr, column=3, value=claim)
    src.cell(row=rr, column=4, value=url)
    src.cell(row=rr, column=5, value=ver)
    src.cell(row=rr, column=6, value=used)
    style_data_row(src, row_num=rr, col_start=2, col_end=6, row_index=i)
auto_fit_columns(src, min_width=8, max_width=40, header_row=4, data_start_row=5)
src.column_dimensions["C"].width = 52
src.column_dimensions["D"].width = 46

# ============================================================================
# Sheet 5: Review (cross-checks)
# ============================================================================
rev = wb.create_sheet("Review")
rev.sheet_properties.tabColor = "FFC000"
setup_sheet(rev, title="Cross-Validation Review", last_col=5)
rev_headers = ["Check", "Expected", "Actual", "Status"]
for i, h in enumerate(rev_headers, start=2):
    rev.cell(row=4, column=i, value=h)
style_header_row(rev, row_num=4, col_start=2, col_end=5)
checks = [
    ("Criterion weights sum to 100", 100, "='Opportunity Matrix'!N4",
     '=IF(ABS(C5-D5)<0.01,"PASS","FAIL")'),
    ("Opportunity count", 20, "=COUNTA('Opportunity Matrix'!C6:C25)",
     '=IF(ABS(C6-D6)<0.01,"PASS","FAIL")'),
    ("ARPU equals prices x mix", "='Financial Model'!C5*0.7+'Financial Model'!C6*0.25+'Financial Model'!C7*0.05",
     f"='Financial Model'!C{arpu_row}", '=IF(ABS(C7-D7)<0.01,"PASS","FAIL")'),
    ("Realistic MRR M12 matches KPI sheet", f"='Financial Model'!N{rea_mrr}", f"='KPI Summary'!C{r0 + 11}",
     '=IF(ABS(C8-D8)<0.01,"PASS","FAIL")'),
    ("Optimistic visitors M12 > 10000 (sanity)", 1, f"=IF('Financial Model'!N{scenario_rows['Optimistic']['Visitors']}>10000,1,0)",
     '=IF(C9=D9,"PASS","FAIL")'),
]
for i, (name, exp, act, status) in enumerate(checks):
    rr = 5 + i
    rev.cell(row=rr, column=2, value=name).font = font_body()
    e = rev.cell(row=rr, column=3, value=exp)
    a = rev.cell(row=rr, column=4, value=act); a.font = XREF_FONT
    s = rev.cell(row=rr, column=5, value=status)
    style_data_row(rev, row_num=rr, col_start=2, col_end=5, row_index=i)
    e.alignment = align_number()
    a.alignment = align_number()
    s.alignment = align_header()
    rev.cell(row=rr, column=2).font = font_body()
auto_fit_columns(rev, min_width=10, max_width=44, header_row=4, data_start_row=5)

wb.save(OUT)
print("saved:", OUT)
