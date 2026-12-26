#!/usr/bin/env python3
"""
PageForge financial model v2 — corrected, fully formula-driven rebuild.
Fixes vs v1: 12-month horizon, founder-time economic cost, marketing/CAC,
gross & contribution margin, LTV/LTV:CAC, break-even, taxes/compliance line,
USD→INR aligned to app code (83, editable).
Output: download/PageForge-Financial-Model-v2.xlsx
Keeps Opportunity Matrix / Sources / Review from the original workbook.
"""
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

SRC = '/home/z/my-project/download/opportunity-scoring-and-financial-model.xlsx'
OUT = '/home/z/my-project/download/PageForge-Financial-Model-v2.xlsx'

HEADER_FILL = PatternFill('solid', fgColor='0F172A')
HEADER_FONT = Font(color='FFFFFF', bold=True, size=11)
INPUT_FILL = PatternFill('solid', fgColor='DBEAFE')
CALC_FILL = PatternFill('solid', fgColor='F1F5F9')
WARN_FILL = PatternFill('solid', fgColor='FEF3C7')
SECTION_FONT = Font(bold=True, size=12, color='0F172A')
THIN = Border(bottom=Side(style='thin', color='CBD5E1'))
MONTHS = 12
L = lambda i: get_column_letter(2 + i)  # M1 -> 'C' ... M12 -> 'N'

wb = openpyxl.load_workbook(SRC)
preserved = {name: wb[name] for name in ['Opportunity Matrix', 'Sources', 'Review']}
for name in list(wb.sheetnames):
    del wb[name]
wb.create_sheet('Financial Model')
wb.create_sheet('KPI Summary')
for name, ws in preserved.items():
    wb._add_sheet(ws)

fm = wb['Financial Model']
fm.sheet_view.showGridLines = False
for col, w in zip('BCDEFGHIJKLMN', [36] + [11] * 12):
    fm.column_dimensions[col].width = w

fm['B2'] = 'PageForge API — 12-Month Financial Model v2 (3 scenarios, USD)'
fm['B2'].font = Font(bold=True, size=14)
fm['B3'] = ('Rebuilt 2026-12-26 during the SaaS audit: adds founder-time economic cost, marketing/CAC, '
            'gross margin, LTV, taxes and a 12-month horizon. Blue cells are editable inputs; all other '
            'cells are formulas. Revenue figures are gross subscription revenue, not net profit.')
fm['B3'].font = Font(size=10, color='475569')
fm.merge_cells('B3:N3')

# ------------------------------------------------------------- assumptions
fm['B5'] = 'Assumptions (editable)'
fm['B5'].font = SECTION_FONT

assumptions = [
    ('Starter plan price ($/mo)', 9, '$#,##0.00'),
    ('Growth plan price ($/mo)', 24, '$#,##0.00'),
    ('Scale plan price ($/mo)', 49, '$#,##0.00'),
    ('Plan mix — Starter', 0.70, '0%'),
    ('Plan mix — Growth', 0.25, '0%'),
    ('Plan mix — Scale', 0.05, '0%'),
    ('Monthly churn', 0.06, '0.0%'),
    ('Visit-to-signup conversion', 0.025, '0.0%'),
    ('Signup-to-paid conversion', 0.04, '0.0%'),
    ('Renders per paying sub / mo', 400, '#,##0'),
    ('Renders per free user / mo', 30, '#,##0'),
    ('Variable cost per render ($)', 0.0004, '$0.0000'),
    ('Payment fee % (Razorpay 2% + GST)', 0.0236, '0.00%'),
    ('Refund allowance (% of revenue)', 0.01, '0.0%'),
    ('Misc fixed cost ($/mo)', 5, '$#,##0.00'),
    ('Infra tier 1 ($/mo)', 12, '$#,##0'),
    ('Infra tier 2 ($/mo)', 30, '$#,##0'),
    ('Infra tier 3 ($/mo)', 70, '$#,##0'),
    ('Infra tier threshold 1 (subs)', 25, '#,##0'),
    ('Infra tier threshold 2 (subs)', 100, '#,##0'),
    ('Founder hours / month (economic cost)', 80, '#,##0'),
    ('Founder hourly shadow rate ($)', 25, '$#,##0.00'),
    ('Taxes & compliance reserve ($/mo)', 15, '$#,##0.00'),
    ('USD→INR rate (app code uses 83)', 83, '#,##0.00'),
]
A_ROW = {}
r = 6
for name, val, fmt in assumptions:
    fm[f'B{r}'] = name
    fm[f'C{r}'] = val
    fm[f'C{r}'].fill = INPUT_FILL
    fm[f'C{r}'].number_format = fmt
    fm[f'B{r}'].border = THIN
    A_ROW[name] = r
    r += 1
STARTER_P, GROWTH_P, SCALE_P = 'C6', 'C7', 'C8'
MIX_S, MIX_G, MIX_X = 'C9', 'C10', 'C11'
CHURN, VIS_SIGN, SIGN_PAID = 'C12', 'C13', 'C14'
REN_PAID, REN_FREE, VAR_REND = 'C15', 'C16', 'C17'
FEE, REFUND, MISC = 'C18', 'C19', 'C20'
INF1, INF2, INF3 = 'C21', 'C22', 'C23'
THR1, THR2 = 'C24', 'C25'
F_HRS, F_RATE, TAXES = 'C26', 'C27', 'C28'
USDINR = 'C29'

ARPU_ROW = r  # 30
fm[f'B{ARPU_ROW}'] = 'ARPU ($/mo) = SUMPRODUCT(prices, mix)'
fm[f'C{ARPU_ROW}'] = f'=ROUND(SUMPRODUCT({STARTER_P}:{SCALE_P},{MIX_S}:{MIX_X}),2)'
fm[f'C{ARPU_ROW}'].fill = CALC_FILL
fm[f'C{ARPU_ROW}'].number_format = '$#,##0.00'
ARPU = f'C{ARPU_ROW}'

# ------------------------------------------------------------- scenario inputs
si_title = ARPU_ROW + 2  # 32
fm[f'B{si_title}'] = 'Scenario inputs (editable)'
fm[f'B{si_title}'].font = SECTION_FONT
hdr = si_title + 1
fm[f'B{hdr}'] = 'Input'
fm[f'C{hdr}'] = 'Conservative'; fm[f'D{hdr}'] = 'Realistic'; fm[f'E{hdr}'] = 'Optimistic'
for c in range(2, 6):
    cell = fm.cell(row=hdr, column=c)
    cell.font = HEADER_FONT; cell.fill = HEADER_FILL
    cell.alignment = Alignment(horizontal='center')

scen_inputs = [
    ('Visitor base M1', 400, 600, 800, '#,##0'),
    ('Monthly visitor growth', 0.25, 0.35, 0.40, '0%'),
    ('Marketing budget M1 ($/mo)', 0, 20, 50, '$#,##0'),
    ('Marketing budget growth /mo', 0.00, 0.10, 0.15, '0%'),
    ('Include founder time? (0/1)', 1, 1, 1, '0 = no, 1 = yes'),
]
r = hdr + 1
SC_ROW = {}
for name, c1, c2, c3, fmt in scen_inputs:
    fm[f'B{r}'] = name
    for col, v in zip('CDE', (c1, c2, c3)):
        fm[f'{col}{r}'] = v
        fm[f'{col}{r}'].fill = INPUT_FILL
        fm[f'{col}{r}'].number_format = fmt
    fm[f'B{r}'].border = THIN
    SC_ROW[name] = r
    r += 1
VIS_BASE, VIS_GROW = SC_ROW['Visitor base M1'], SC_ROW['Monthly visitor growth']
MKT_BASE, MKT_GROW = SC_ROW['Marketing budget M1 ($/mo)'], SC_ROW['Marketing budget growth /mo']
FOUNDER_ON = SC_ROW['Include founder time? (0/1)']

SCEN_COL = {'Conservative': 'C', 'Realistic': 'D', 'Optimistic': 'E'}

# ------------------------------------------------------------- scenario blocks
def build_scenario(start_row, scen):
    col = SCEN_COL[scen]
    row = start_row
    fm[f'B{row}'] = f'{scen} scenario — 12 months'
    fm[f'B{row}'].font = SECTION_FONT
    row += 1
    hdr = row
    fm[f'B{hdr}'] = 'Metric'
    for m in range(1, MONTHS + 1):
        fm[f'{L(m)}{hdr}'] = f'M{m}'
    for c in range(2, 3 + MONTHS):
        cell = fm.cell(row=hdr, column=c)
        cell.font = HEADER_FONT; cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal='center')
    row += 1

    def metric(name, fmt='$#,##0.00'):
        nonlocal row
        fm[f'B{row}'] = name
        fm[f'B{row}'].border = THIN
        for i in range(1, MONTHS + 1):
            fm[f'{L(i)}{row}'].number_format = fmt
            fm[f'{L(i)}{row}'].fill = CALC_FILL
        cur = row
        row += 1
        return cur

    VIS      = metric('Visitors', '#,##0')
    NEWFREE  = metric('New free signups', '#,##0')
    CUMFREE  = metric('Cumulative free users', '#,##0')
    NEWPAID  = metric('New paying subs', '#,##0')
    CHURNED  = metric('Churned subs', '#,##0')
    SUBS     = metric('Paying subs (end of month)', '#,##0')
    MRR      = metric('MRR ($)')
    MKT      = metric('Marketing spend ($)')
    INFRA    = metric('Infra cost ($)')
    VARCOST  = metric('Variable render cost ($)')
    FEES     = metric('Payment fees ($)')
    REFUNDS  = metric('Refund allowance ($)')
    TAXLINE  = metric('Taxes & compliance reserve ($)')
    TOTALC   = metric('Total cash costs ($)')
    NETCASH  = metric('Net cash flow ($)')
    CUMCASH  = metric('Cumulative net cash ($)')
    GROSSM   = metric('Gross margin ($)')
    GROSSPCT = metric('Gross margin %', '0.0%')
    FOUNDERC = metric('Founder time (economic, $)')
    NETECON  = metric('Net economic profit ($)')
    INRRATE  = metric('MRR run-rate (INR/yr)', '#,##0')

    for i in range(1, MONTHS + 1):
        cl, pc = L(i), (L(i - 1) if i > 1 else None)
        fm[f'{cl}{VIS}']     = f'={col}{VIS_BASE}' if i == 1 else f'={pc}{VIS}*(1+{col}{VIS_GROW})'
        fm[f'{cl}{NEWFREE}'] = f'={cl}{VIS}*${VIS_SIGN}'
        fm[f'{cl}{CUMFREE}'] = f'={cl}{NEWFREE}' + (f'+{pc}{CUMFREE}' if pc else '')
        fm[f'{cl}{NEWPAID}'] = f'={cl}{VIS}*${VIS_SIGN}*${SIGN_PAID}'
        fm[f'{cl}{CHURNED}'] = 0 if not pc else f'={pc}{SUBS}*${CHURN}'
        fm[f'{cl}{SUBS}']    = f'={cl}{NEWPAID}' if not pc else f'={pc}{SUBS}+{cl}{NEWPAID}-{cl}{CHURNED}'
        fm[f'{cl}{MRR}']     = f'={cl}{SUBS}*${ARPU}'
        fm[f'{cl}{MKT}']     = f'={col}{MKT_BASE}' if i == 1 else f'={pc}{MKT}*(1+{col}{MKT_GROW})'
        fm[f'{cl}{INFRA}']   = f'=IF({cl}{SUBS}<${THR1},${INF1},IF({cl}{SUBS}<${THR2},${INF2},${INF3}))'
        fm[f'{cl}{VARCOST}'] = f'=({cl}{SUBS}*${REN_PAID}+{cl}{CUMFREE}*${REN_FREE})*${VAR_REND}'
        fm[f'{cl}{FEES}']    = f'={cl}{MRR}*${FEE}'
        fm[f'{cl}{REFUNDS}'] = f'={cl}{MRR}*${REFUND}'
        fm[f'{cl}{TAXLINE}'] = f'=IF(${TAXES}+{cl}{MRR}=0,0,${TAXES})'
        fm[f'{cl}{TOTALC}']  = f'={cl}{INFRA}+{cl}{VARCOST}+{cl}{FEES}+{cl}{REFUNDS}+{cl}{TAXLINE}+${MISC}+{cl}{MKT}'
        fm[f'{cl}{NETCASH}'] = f'={cl}{MRR}-{cl}{TOTALC}'
        fm[f'{cl}{CUMCASH}'] = f'={cl}{NETCASH}' if not pc else f'={pc}{CUMCASH}+{cl}{NETCASH}'
        fm[f'{cl}{GROSSM}']  = f'={cl}{MRR}-{cl}{VARCOST}-{cl}{FEES}-{cl}{REFUNDS}'
        fm[f'{cl}{GROSSPCT}'] = f'=IF({cl}{MRR}=0,0,{cl}{GROSSM}/{cl}{MRR})'
        fm[f'{cl}{FOUNDERC}'] = f'={col}{FOUNDER_ON}*${F_HRS}*${F_RATE}'
        fm[f'{cl}{NETECON}'] = f'={cl}{NETCASH}-{cl}{FOUNDERC}'
        fm[f'{cl}{INRRATE}'] = f'={cl}{MRR}*12*${USDINR}'
    return {
        'SUBS': SUBS, 'MRR': MRR, 'NEWPAID': NEWPAID, 'MKT': MKT,
        'CUMCASH': CUMCASH, 'NETECON': NETECON, 'GROSSPCT': GROSSPCT,
        'last_col': L(MONTHS), 'next_row': row + 1,
    }

blocks = {}
row_cursor = si_title + 1 + len(scen_inputs) + 2
for scen in ['Conservative', 'Realistic', 'Optimistic']:
    blocks[scen] = build_scenario(row_cursor, scen)
    row_cursor = blocks[scen]['next_row']

# ------------------------------------------------------------- KPI summary
ks = wb['KPI Summary']
ks.sheet_view.showGridLines = False
for col, w in zip('BCDEF', [42, 15, 15, 15, 58]):
    ks.column_dimensions[col].width = w
ks['B2'] = 'PageForge KPI Summary — Year 1 (auto-calculated from the Financial Model sheet)'
ks['B2'].font = Font(bold=True, size=14)
ks['B3'] = 'Every cell references Financial Model assumptions — edit inputs there and this page updates.'
ks['B3'].font = Font(size=10, color='475569')

hdr_row = 5
for j, h in enumerate(['Metric', 'Conservative', 'Realistic', 'Optimistic', 'Definition'], start=2):
    cell = ks.cell(row=hdr_row, column=j, value=h)
    cell.font = HEADER_FONT; cell.fill = HEADER_FILL
    cell.alignment = Alignment(horizontal='center')

kpis = [
    ('Paying customers (end of Y1)',
     lambda b: f"='Financial Model'!{b['last_col']}{b['SUBS']}", '#,##0',
     'Paying subscribers after 12 months of the visitor ramp.'),
    ('MRR at month 12 ($)',
     lambda b: f"='Financial Model'!{b['last_col']}{b['MRR']}", '$#,##0',
     'Monthly recurring revenue in month 12.'),
    ('ARR run-rate at month 12 ($)',
     lambda b: f"='Financial Model'!{b['last_col']}{b['MRR']}*12", '$#,##0',
     'MRR × 12 — annualized run-rate, NOT cumulative revenue.'),
    ('Cumulative net cash, year 1 ($)',
     lambda b: f"='Financial Model'!{b['last_col']}{b['CUMCASH']}", '$#,##0',
     'Sum of monthly cash flow: revenue minus ALL cash costs (infra, fees, refunds, marketing, taxes).'),
    ('Net economic profit, year 1 ($)',
     lambda b: f"='Financial Model'!{b['last_col']}{b['NETECON']}", '$#,##0',
     'Cash flow minus founder-time shadow cost. A negative year-1 figure is normal at pre-launch stage.'),
    ('Gross margin (month 12)',
     lambda b: f"='Financial Model'!{b['last_col']}{b['GROSSPCT']}", '0.0%',
     '(MRR − render cost − fees − refunds) ÷ MRR.'),
    ('Total new paid customers (year 1)',
     lambda b: f"=SUM('Financial Model'!C{b['NEWPAID']}:{b['last_col']}{b['NEWPAID']})", '#,##0',
     'Sum of monthly new paying subscribers.'),
    ('Blended CAC ($)',
     lambda b: f"=SUM('Financial Model'!C{b['MKT']}:{b['last_col']}{b['MKT']})/MAX(1,SUM('Financial Model'!C{b['NEWPAID']}:{b['last_col']}{b['NEWPAID']}))", '$#,##0.00',
     'Marketing spend ÷ new paid customers. Organic content time sits in founder cost, so true CAC is higher.'),
    ('LTV ($)',
     lambda b: f"='Financial Model'!${ARPU}*(1-'Financial Model'!${FEE}-'Financial Model'!${REFUND}-'Financial Model'!${REN_PAID}*'Financial Model'!${VAR_REND}/'Financial Model'!${ARPU})/'Financial Model'!${CHURN}", '$#,##0',
     'ARPU × gross-margin fraction ÷ monthly churn (lifetime gross profit per customer).'),
    ('LTV : CAC',
     None, '0.0"x"',
     'Target ≥ 3x for a healthy subscription business.'),
    ('Break-even month (first positive cumulative cash)',
     None, '#,##0',
     '0 = not reached within 12 months; assumes cumulative cash stays positive once crossed.'),
]
r = hdr_row + 1
row_of = {}
for i, (name, fn, fmt, definition) in enumerate(kpis):
    row = r + i
    row_of[name] = row
    ks[f'B{row}'] = name
    ks[f'B{row}'].border = THIN
    ks[f'F{row}'] = definition
    ks[f'F{row}'].font = Font(size=9, color='475569')
    for scen, col in SCEN_COL.items():
        cell = ks[f'{col}{row}']
        if fn is not None:
            cell.value = fn(blocks[scen])
        cell.number_format = fmt
        cell.fill = CALC_FILL
        cell.alignment = Alignment(horizontal='center')

LTV_ROW, CAC_ROW = row_of['LTV ($)'], row_of['Blended CAC ($)']
for col in SCEN_COL.values():
    ks[f'{col}{row_of["LTV : CAC"]}'] = f'=IF({col}{CAC_ROW}=0,0,{col}{LTV_ROW}/{col}{CAC_ROW})'

BE_ROW = row_of['Break-even month (first positive cumulative cash)']
for scen, col in SCEN_COL.items():
    fm_row = blocks[scen]['CUMCASH']
    lc = blocks[scen]['last_col']
    ks[f'{col}{BE_ROW}'] = (
        f"=IF(MIN('Financial Model'!C{fm_row}:{lc}{fm_row})>0,1,"
        f"IF(MAX('Financial Model'!C{fm_row}:{lc}{fm_row})<=0,0,"
        f"{MONTHS}-SUMPRODUCT(--('Financial Model'!C{fm_row}:{lc}{fm_row}<=0))))"
    )

note_row = BE_ROW + 2
ks[f'B{note_row}'] = (
    'Notes: (1) Revenue is gross subscription revenue — never present it as net profit. '
    '(2) Founder time (80 h/mo × $25/h) is an economic cost, not a cash outflow. '
    '(3) GST: B2B SaaS exports with a LUT are generally zero-rated; domestic sales attract 18% — '
    'confirm classification with a qualified CA before charging customers. '
    '(4) All conversion/churn figures are hypotheses until validated with real customers. '
    '(5) Razorpay settles in INR; the USD→INR rate is an editable assumption (app code uses 83).'
)
ks[f'B{note_row}'].font = Font(size=9, color='B45309')
ks[f'B{note_row}'].fill = WARN_FILL
ks.merge_cells(f'B{note_row}:F{note_row}')
ks[f'B{note_row}'].alignment = Alignment(wrap_text=True, vertical='top')
ks.row_dimensions[note_row].height = 60

wb.save(OUT)
print(f'saved {OUT}')
print('scenario blocks:', {k: v['last_col'] for k, v in blocks.items()})
