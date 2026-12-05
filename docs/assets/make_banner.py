"""生成 README 顶部横幅（docs/assets/banner.png）。

五色主题：#414B9E / #9792CB / #AA74A0 / #E2C99E / #852736。
运行：python docs/assets/make_banner.py
"""
from __future__ import annotations

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.patches import FancyBboxPatch

for _f in (
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
):
    try:
        font_manager.fontManager.addfont(_f)
    except Exception:
        pass
plt.rcParams["font.family"] = "Noto Sans CJK SC"
plt.rcParams["axes.unicode_minus"] = False

PALETTE = ["#414B9E", "#6B74B5", "#AA74A0", "#9792CB", "#852736"]
INK = "#1c1e23"
SUB = "#5c626c"

fig, ax = plt.subplots(figsize=(10.4, 2.15), dpi=220)
ax.set_xlim(0, 104)
ax.set_ylim(0, 21.5)
ax.axis("off")
fig.patch.set_facecolor("white")


def rbox(x, y, w, h, fc, r=0.55):
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0,rounding_size={r}",
        facecolor=fc, edgecolor="none", mutation_aspect=1.0,
    ))


# 左侧 logo：五层堆叠，下宽上窄（数据层在底）
cy = 10.75
bar_h, gap = 2.5, 0.85
total_h = 5 * bar_h + 4 * gap
y_bottom = cy - total_h / 2
widths = [6.4, 7.6, 8.8, 10.0, 11.2]  # 应用→数据
for i, c in enumerate(PALETTE):
    w = widths[i]
    y = y_bottom + (4 - i) * (bar_h + gap)  # palette[0]=应用层在最上
    rbox(2.6 + (11.2 - w) / 2, y, w, bar_h, c)

# 标题与标语
tx = 17.5
ax.text(tx, 14.1, "JobNavigator-IT", color=INK, fontsize=27,
        fontweight="bold", va="center")
ax.text(tx, 8.6, "Career Navigation & Industry-Intelligence Agent Platform for IT Jobs",
        color=SUB, fontsize=11.5, va="center")

# 底部四问，分段着色
questions = [
    ("Who is hiring", PALETTE[0]),
    ("What skills", PALETTE[2]),
    ("Your gap", PALETTE[4]),
    ("How to close it", PALETTE[3]),
]
qx = tx
qy = 3.6
for k, (q, c) in enumerate(questions):
    ax.text(qx, qy, q, color=c, fontsize=9.5, va="center", fontweight="bold")
    qx += len(q) * 1.32 + 2.2
    if k < 3:
        ax.text(qx - 2.0, qy, "·", color="#c3c8d2", fontsize=10, va="center")

# 右侧五层管线小徽标：纵向五个圆点 + 上行箭头
mx = 98.6
for i, c in enumerate(PALETTE):
    ax.scatter([mx], [3.4 + i * 3.4], s=90, color=c, zorder=3)
ax.annotate("", xy=(mx, 18.6), xytext=(mx, 2.2),
            arrowprops=dict(arrowstyle="-|>", color="#c3c8d2", lw=1.4), zorder=2)
ax.text(mx - 2.0, 10.75, "data → app", rotation=90, color=SUB,
        fontsize=8.5, ha="center", va="center")

plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
out = "docs/assets/banner.png"
plt.savefig(out, dpi=220, facecolor="white", bbox_inches="tight", pad_inches=0.12)
print(f"-> {out}")
