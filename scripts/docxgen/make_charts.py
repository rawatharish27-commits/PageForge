#!/usr/bin/env python3
"""Generate charts + verified scenario numbers for the PageForge report.
Charts: /home/z/my-project/scripts/docxgen/chart_scores.png, chart_mrr.png
Also prints M3/M6/M12 values per scenario (must match the Excel model).
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.font_manager as fm

fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf')
plt.rcParams['font.sans-serif'] = ['Noto Sans SC', 'DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False

PRIMARY = "#0A1628"; ACCENT = "#529286"; BLUE = "#5B8DB8"; AMBER = "#C9A84C"
GRAY = "#687078"; LIGHT = "#E8ECEB"

# ---------------- Chart 1: top-10 weighted scores ----------------
OPS = [
    ("Developer rendering API (HTML-to-PDF + screenshot)", [75, 75, 55, 95, 95, 85, 55]),
    ("Invoice/receipt OCR & extraction API (GST wedge)", [80, 70, 60, 90, 85, 80, 50]),
    ("Cron-job / uptime monitoring SaaS", [60, 75, 40, 95, 95, 90, 45]),
    ("Productized AI audit services (SEO/GEO)", [75, 70, 40, 85, 85, 75, 60]),
    ("Niche job board (India fresher / remote)", [75, 65, 50, 80, 85, 55, 65]),
    ("GST e-invoicing middleware (India)", [75, 65, 65, 75, 60, 85, 30]),
    ("Websites-as-a-Service for Indian SMBs", [80, 70, 45, 55, 85, 75, 50]),
    ("Niche Chrome extensions with upgrades", [75, 60, 35, 85, 90, 50, 60]),
    ("AI ATS resume checker", [85, 55, 25, 90, 95, 30, 40]),
    ("AI chatbot / FAQ widget for SMBs", [80, 50, 25, 85, 75, 70, 45]),
]
W = [20, 20, 15, 15, 10, 10, 10]
scored = [(name, round(sum(w * s for w, s in zip(W, scores)) / 100, 2)) for name, scores in OPS]
scored.sort(key=lambda t: t[1], reverse=True)
print("TOP10:")
for n, s in scored:
    print(f"  {s:6.2f}  {n}")

fig, ax = plt.subplots(figsize=(10, 5.6), constrained_layout=True)
names = [s[0] for s in scored][::-1]
vals = [s[1] for s in scored][::-1]
colors = [ACCENT if v >= 68 else BLUE if v >= 55 else GRAY for v in vals]
bars = ax.barh(names, vals, color=colors, height=0.62)
for b, v in zip(bars, vals):
    ax.text(v + 0.6, b.get_y() + b.get_height() / 2, f"{v:.1f}", va="center", fontsize=9, color=PRIMARY)
ax.set_xlim(0, 85)
ax.set_xlabel("Weighted score (0-100)", fontsize=10, color=PRIMARY)
ax.set_title("Top 10 of 20 opportunities by weighted score", fontsize=12, color=PRIMARY, pad=10)
ax.tick_params(axis="y", labelsize=9)
ax.tick_params(axis="x", labelsize=9)
for spine in ["top", "right"]:
    ax.spines[spine].set_visible(False)
for spine in ["left", "bottom"]:
    ax.spines[spine].set_color("#C0C8C4")
fig.savefig("/home/z/my-project/scripts/docxgen/chart_scores.png", dpi=200)
plt.close(fig)

# ---------------- Chart 2: MRR projection (must match Excel model) ----------------
ARPU, CHURN, SCONV, PCONV = 14.75, 0.06, 0.025, 0.04
SCEN = {"Conservative": (400, 0.25), "Realistic": (600, 0.35), "Optimistic": (800, 0.40)}
series = {}
for name, (base, g) in SCEN.items():
    visitors = base
    payers = 0.0
    mrr = []
    for m in range(12):
        new = visitors * SCONV * PCONV
        payers = payers * (1 - CHURN) + new
        mrr.append(payers * ARPU)
        visitors *= (1 + g)
    series[name] = mrr
    print(f"{name}: M3={mrr[2]:.1f} M6={mrr[5]:.1f} M12={mrr[11]:.1f}")

assert abs(series["Conservative"][11] - 267.9) < 1.5, series["Conservative"][11]
assert abs(series["Realistic"][11] - 780.7) < 1.5, series["Realistic"][11]
assert abs(series["Optimistic"][11] - 1442.1) < 2.0, series["Optimistic"][11]

fig, ax = plt.subplots(figsize=(10, 5.6), constrained_layout=True)
months = list(range(1, 13))
for (name, mrr), color in zip(series.items(), [GRAY, ACCENT, BLUE]):
    ax.plot(months, mrr, marker="o", markersize=4, linewidth=2, color=color, label=name)
    ax.annotate(f"${mrr[-1]:,.0f}", xy=(12, mrr[-1]), xytext=(10.55, mrr[-1] + 28),
                fontsize=9, color=color)
ax.set_xticks(months)
ax.set_xlabel("Month", fontsize=10, color=PRIMARY)
ax.set_ylabel("MRR (USD)", fontsize=10, color=PRIMARY)
ax.set_title("PageForge API - 12-month MRR projection by scenario (transparent assumptions)",
             fontsize=12, color=PRIMARY, pad=10)
ax.legend(loc="upper left", bbox_to_anchor=(0.01, 0.99), frameon=False, fontsize=10)
for spine in ["top", "right"]:
    ax.spines[spine].set_visible(False)
for spine in ["left", "bottom"]:
    ax.spines[spine].set_color("#C0C8C4")
fig.savefig("/home/z/my-project/scripts/docxgen/chart_mrr.png", dpi=200)
plt.close(fig)
print("charts saved")
