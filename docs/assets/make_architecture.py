"""生成 README 用的五层架构图（docs/assets/architecture.png）。

主题色取自项目调色板：#414B9E / #9792CB / #AA74A0 / #E2C99E / #852736。
内容对齐当前代码版本；修改后重新运行：

    python docs/assets/make_architecture.py
"""
from __future__ import annotations

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.patches import FancyBboxPatch

# ---------------------------------------------------------------- 字体与调色板
# matplotlib 默认扫描不到 /usr/share/fonts 下的 .ttc，按路径注册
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

PALETTE = {
    "app": "#414B9E",      # 应用层
    "service": "#6B74B5",  # 服务层
    "model": "#AA74A0",    # 模型层
    "process": "#9792CB",  # 处理层
    "data": "#852736",     # 数据层
}
INK = "#1c1e23"
SUB = "#5c626c"
ARROW = "#9aa0a9"

# ---------------------------------------------------------------- 图层内容（对齐当前代码）
# 每层：(key, 中文名, 英文名, [(模块标题, 副标题)...])
LAYERS = [
    ("app", "应用层", "Application", [
        ("网页端", "React + Vite"),
        ("微信小程序", "Taro 4 · 5 个主 tab"),
        ("详情页矩阵", "公司 / 岗位 / 路径"),
    ]),
    ("service", "服务层", "Service", [
        ("FastAPI 30+ 接口", "市场 · 洞察 · 匹配 · 路径"),
        ("趋势 · 雷达 · 新闻", "用户数据云端同步"),
        ("5-Agent 编排", "4 专才 + LLM 路由"),
    ]),
    ("model", "模型层", "Model", [
        ("Qwen3-Embedding-4B", "语义召回"),
        ("LightGBM LambdaRank", "蒸馏排序 + p5/p95 校准"),
        ("先修 DAG + ZPD", "学习路径规划"),
        ("Chronos-Bolt", "逐技能回测选模"),
    ]),
    ("process", "处理层", "Processing", [
        ("IT 岗过滤", "含硬排除清单"),
        ("技能抽取", "词表 321 + LLM 审核"),
        ("岗位归类 99 岗", "规则 + 语义兜底"),
        ("画像聚合", "近期加权 · 份额制"),
    ]),
    ("data", "数据层", "Data", [
        ("国内 51 源", "49 公司官网 + 2 聚合平台"),
        ("全球 JD 样本", "12.99 万条 · 37 个月"),
        ("14 源行业新闻", "每 3 小时更新"),
        ("海外信号", "WARN · ATS · HN"),
    ]),
]

CADENCE = {  # 每层右侧更新频率（空串则不画）
    "app": "",
    "service": "",
    "model": "每月 3 日",
    "process": "每日 07:30",
    "data": "每 3 小时\n每日 · 每月",
}

FIG_W, FIG_H = 15.2, 10.0
fig, ax = plt.subplots(figsize=(FIG_W, FIG_H), dpi=200)
ax.set_xlim(-1.2, 100)
ax.set_ylim(0, 70)
ax.axis("off")
fig.patch.set_facecolor("white")

LABEL_X, LABEL_W = 2.5, 11.5
BODY_X, BODY_RIGHT = 16.0, 86.5
PILL_X, PILL_W = 88.0, 10.0
N = len(LAYERS)
TOP, BOTTOM = 62.5, 4.5
ROW_H = (TOP - BOTTOM) / N
GAP_Y = 1.8


def rbox(x, y, w, h, fc, ec="none", lw=0.0, r=1.1):
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0,rounding_size={r}",
        facecolor=fc, edgecolor=ec, linewidth=lw, mutation_aspect=1.0,
    ))


def hex_tint(hexc: str, factor: float) -> str:
    """把主题色调浅（factor→1 变白）"""
    hexc = hexc.lstrip("#")
    r, g, b = (int(hexc[i:i + 2], 16) for i in (0, 2, 4))
    r = int(r + (255 - r) * factor)
    g = int(g + (255 - g) * factor)
    b = int(b + (255 - b) * factor)
    return f"#{r:02x}{g:02x}{b:02x}"


# ---------------------------------------------------------------- 标题区
ax.text(LABEL_X, 67.6, "JobNavigator-IT · 五层流水线架构",
        color=INK, fontsize=18, fontweight="bold", va="center")
ax.text(98, 67.6, "线上只读本地产物：快 · 省 · 可解释",
        color=SUB, fontsize=10.5, va="center", ha="right")
# 标题下五色装饰条
seg_w = 5.0
for k, c in enumerate(PALETTE.values()):
    rbox(LABEL_X + k * (seg_w + 0.35), 64.7, seg_w, 0.62, c, r=0.3)
# 右侧列头
ax.text(PILL_X + PILL_W / 2, 64.9, "更新频率", color=SUB, fontsize=9,
        ha="center", va="center", fontweight="bold")

# ---------------------------------------------------------------- 各层
for i, (key, zh, en, boxes) in enumerate(LAYERS):
    y0 = TOP - (i + 1) * ROW_H + GAP_Y / 2
    h = ROW_H - GAP_Y
    color = PALETTE[key]
    cy = y0 + h / 2

    # 左侧层标签
    rbox(LABEL_X, y0, LABEL_W, h, color)
    ax.text(LABEL_X + LABEL_W / 2, cy + 1.35, zh, ha="center", va="center",
            color="white", fontsize=15.5, fontweight="bold")
    ax.text(LABEL_X + LABEL_W / 2, cy - 2.4, en, ha="center", va="center",
            color=hex_tint(color, 0.75), fontsize=8.5)

    # 模块框：浅底 + 彩色描边 + 彩色标题 + 灰色副标题
    n = len(boxes)
    gap = 2.0
    bw = (BODY_RIGHT - BODY_X - gap * (n - 1)) / n
    for j, (title, sub) in enumerate(boxes):
        bx = BODY_X + j * (bw + gap)
        rbox(bx, y0, bw, h, hex_tint(color, 0.94), ec=hex_tint(color, 0.5), lw=1.2)
        ax.text(bx + bw / 2, cy + 1.55, title, ha="center", va="center",
                color=color, fontsize=11, fontweight="bold")
        ax.text(bx + bw / 2, cy - 1.9, sub, ha="center", va="center",
                color=SUB, fontsize=8.8)

    # 右侧更新频率胶囊
    cad = CADENCE[key]
    if cad:
        rbox(PILL_X, cy - 2.6, PILL_W, 5.2, hex_tint(color, 0.88), r=2.4)
        ax.text(PILL_X + PILL_W / 2, cy, cad, ha="center", va="center",
                color=color, fontsize=8.6, fontweight="bold", linespacing=1.5)

    # 层间上行箭头：只画在标签列的缝隙里，不触碰任何盒子
    if i < N - 1:
        x_mid = LABEL_X + LABEL_W / 2
        ax.annotate("", xy=(x_mid, y0 - 0.15),
                    xytext=(x_mid, y0 - GAP_Y + 0.15),
                    arrowprops=dict(arrowstyle="-|>", color=ARROW, lw=2.0,
                                    mutation_scale=16))

# ---------------------------------------------------------------- 左侧数据上行导轨
ax.annotate("", xy=(0.9, TOP - 0.6), xytext=(0.9, BOTTOM + 0.6),
            arrowprops=dict(arrowstyle="-|>", color="#c3c8d2", lw=1.4,
                            mutation_scale=14))
ax.text(-0.5, (TOP + BOTTOM) / 2, "数据逐层加工上行", rotation=90, va="center",
        ha="center", color=SUB, fontsize=9.5)

plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
out = "docs/assets/architecture.png"
plt.savefig(out, dpi=200, facecolor="white", bbox_inches="tight", pad_inches=0.15)
print(f"-> {out}")
