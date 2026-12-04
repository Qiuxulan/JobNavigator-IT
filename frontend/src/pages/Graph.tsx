import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import { getGraph } from "../api";
import type { GraphLink, GraphNode } from "../api";
import { catColor } from "../components/Badge";
import { Ic } from "../components/Icons";
import PageHead from "../components/PageHead";

interface ChartNode {
  id: string;
  name: string;
  value: string;
  kind: GraphNode["kind"];
  categoryName: string;
  symbolSize: number;
  category: number;
  itemStyle: Record<string, unknown>;
  label?: Record<string, unknown>;
  raw?: GraphNode;
}

interface ChartLink {
  source: string;
  target: string;
  relation: string;
  lineStyle: Record<string, unknown>;
}

interface ViewData {
  chartNodes: ChartNode[];
  chartLinks: ChartLink[];
  catNames: string[];
  /** 与 catNames 一一对应的图例颜色（否则 ECharts 用默认主题色，和节点色对不上） */
  catColors: string[];
  counts: { roles: number; skills: number; links: number };
}

const KIND_LABEL: Record<GraphNode["kind"], string> = {
  role: "岗位",
  skill: "技能",
  event: "行业事件",
};

/** 调色板：5 基色系（#414B9E/#9792CB/#AA74A0/#E2C99E/#852736）+ 同族深浅延伸 */
const SKILL_CAT_META: Record<string, { zh: string; color: string }> = {
  ai_emerging: { zh: "新兴 AI", color: "#414B9E" },
  ai_ml: { zh: "AI / 机器学习", color: "#9792CB" },
  bigdata: { zh: "大数据", color: "#6B74B5" },
  cloud: { zh: "云计算", color: "#9BA2CE" },
  data_analysis: { zh: "数据分析", color: "#E2C99E" },
  database: { zh: "数据库", color: "#C9AE7A" },
  devops: { zh: "DevOps", color: "#AA74A0" },
  frontend: { zh: "前端", color: "#C8A9C1" },
  backend: { zh: "后端", color: "#7D85BE" },
  language: { zh: "编程语言", color: "#B4B1DB" },
  methods: { zh: "工程方法", color: "#F1E6CB" },
  mobile: { zh: "移动端", color: "#8E5A8C" },
  security: { zh: "安全", color: "#852736" },
  testing: { zh: "测试", color: "#AF9159" },
};

const FALLBACK_COLORS = ["#414B9E", "#9792CB", "#AA74A0", "#E2C99E", "#852736", "#6B74B5", "#9BA2CE", "#C9AE7A", "#8E5A8C", "#C8A9C1", "#AF9159"];

function labelCardStyle(dark: boolean): Record<string, unknown> {
  return dark
    ? { backgroundColor: "rgba(15,23,42,0.72)", borderColor: "rgba(148,163,184,0.28)", borderWidth: 1, borderRadius: 5, padding: [3, 7] }
    : { backgroundColor: "rgba(255,255,255,0.88)", borderColor: "rgba(28,30,35,0.09)", borderWidth: 1, borderRadius: 5, padding: [3, 7] };
}

function tooltipStyle(dark: boolean) {
  return dark
    ? {
        backgroundColor: "rgba(15,23,42,0.94)",
        borderColor: "rgba(148,163,184,0.2)",
        borderWidth: 1,
        padding: [10, 14] as [number, number],
        textStyle: { color: "#e2e8f0", fontSize: 12.5 },
        extraCssText: "box-shadow: 0 10px 32px -10px rgba(0,0,0,0.6); border-radius: 10px;",
      }
    : {
        backgroundColor: "rgba(255,255,255,0.97)",
        borderColor: "rgba(28,30,35,0.08)",
        borderWidth: 1,
        padding: [10, 14] as [number, number],
        textStyle: { color: "#1c1e23", fontSize: 12.5 },
        extraCssText: "box-shadow: 0 10px 32px -10px rgba(28,30,35,0.28); border-radius: 10px;",
      };
}

function skillCatZh(cat?: string): string {
  return (cat && SKILL_CAT_META[cat]?.zh) || cat || "其他";
}

function skillColor(node: GraphNode): string {
  return (node.category && SKILL_CAT_META[node.category]?.color) || "#94A3B8";
}

/** 热门技能在类别色上加光晕 */
function skillItemStyle(node: GraphNode): Record<string, unknown> {
  const color = skillColor(node);
  if (!node.hot) return { color, borderColor: "rgba(255,255,255,0.9)", borderWidth: 1.2 };
  return {
    color,
    borderColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    shadowColor: color,
    shadowBlur: 14,
  };
}

function roleColor(cat: string | undefined, allCats: string[]): string {
  const c = catColor(cat || "Other");
  if (c !== "#9aa0a9") return c;
  const idx = allCats.indexOf(cat || "Other");
  return FALLBACK_COLORS[(idx < 0 ? 0 : idx) % FALLBACK_COLORS.length];
}

function relationLabel(relation: string): string {
  if (relation === "REQUIRES") return "岗位要求技能";
  if (relation === "CORE_SKILL") return "核心技能";
  if (relation === "PREREQ") return "技能前置依赖";
  if (relation === "AFFECTS") return "事件影响岗位";
  return relation;
}

function nodeTooltip(raw: GraphNode): string {
  const title = raw.kind === "role" ? `${raw.label_zh || raw.label}<br/><span style="color:#767b85">${raw.label}</span>` : raw.label;
  return `<b>${title}</b><br/><span style="color:#767b85">${KIND_LABEL[raw.kind]} · ${raw.kind === "skill" ? skillCatZh(raw.category) : raw.category || ""}</span>`;
}

// ---------------------------------------------------------------------------
// 搜索选择器（岗位 / 技能通用，支持中文、英文模糊过滤）
// ---------------------------------------------------------------------------

interface PickerItem {
  id: string;
  zh: string;
  en: string;
}

function GraphPicker({ items, placeholder, onPick, onPreview }: { items: PickerItem[]; placeholder: string; onPick: (id: string) => void; onPreview?: (id: string | null) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const skipPreview = useRef(false);
  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    if (!kw) return items;
    return items.filter((it) => it.zh.toLowerCase().includes(kw) || it.en.toLowerCase().includes(kw));
  }, [q, items]);

  // 输入时实时预览高亮第一个匹配项；手动清空时取消高亮（选中后跳过一次）
  useEffect(() => {
    if (!onPreview) return;
    if (skipPreview.current) { skipPreview.current = false; return; }
    if (!q.trim()) { onPreview(null); return; }
    onPreview(filtered[0]?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filtered]);

  const pick = (id: string) => {
    skipPreview.current = true;
    onPick(id);
    setQ("");
    setOpen(false);
  };

  return (
    <div className="graph-picker">
      <div className="search">
        <Ic.search />
        <input
          value={q}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && filtered.length) pick(filtered[0].id);
            if (e.key === "Escape") setOpen(false);
          }}
        />
      </div>
      {open && (
        <div className="graph-dd">
          {filtered.length === 0 && <div className="graph-dd-empty">没有匹配的节点</div>}
          {filtered.slice(0, 12).map((it, i) => (
            <div key={it.id} className={"graph-dd-item" + (i === 0 && q.trim() ? " hl" : "")} onMouseDown={() => pick(it.id)}>
              <span className="dd-zh">{it.zh}</span>
              <span className="dd-en">{it.en}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function Graph() {
  const navigate = useNavigate();
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [links, setLinks] = useState<GraphLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dark, setDark] = useState(false);
  const chartInst = useRef<{
    dispatchAction: (p: Record<string, unknown>) => void;
    setOption: (o: Record<string, unknown>) => void;
  } | null>(null);
  const zoomRef = useRef(1);
  /** 屏幕缩放按钮：factor 为倍数，null 表示复位。与滚轮 roam 通过 graphroam 事件同步 */
  const applyZoom = (factor: number | null) => {
    const inst = chartInst.current;
    if (!inst) return;
    if (factor === null) {
      zoomRef.current = 1;
      inst.dispatchAction({ type: "restore" });
      return;
    }
    zoomRef.current = Math.min(8, Math.max(0.3, zoomRef.current * factor));
    inst.setOption({ series: [{ zoom: zoomRef.current }] });
  };

  /** 深浅两套画布主题：节点颜色不变，只换背景 / 连线 / 标签 / 装饰色 */
  const theme = useMemo(() => ({
    labelInk: dark ? "#e2e8f0" : "#1b1d22",
    labelCard: labelCardStyle(dark),
    tooltip: tooltipStyle(dark),
    edgeStrong: dark ? "#7C8AA5" : "#98A2B8",
    legendText: dark ? "#94a3b8" : "#5c626c",
    legendInactive: dark ? "#334155" : "#d8dce3",
  }), [dark]);

  useEffect(() => {
    let alive = true;
    getGraph()
      .then((data) => {
        if (alive) {
          setNodes(data.nodes);
          setLinks(data.links);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  const roleNodes = useMemo(
    () => nodes.filter((n) => n.kind === "role").sort((a, b) => (a.label_zh || a.label).localeCompare(b.label_zh || b.label, "zh-CN")),
    [nodes],
  );
  const roleCats = useMemo(() => Array.from(new Set(roleNodes.map((n) => n.category || "Other"))).sort(), [roleNodes]);
  const skillNodes = useMemo(
    () => nodes.filter((n) => n.kind === "skill").sort((a, b) => a.label.localeCompare(b.label)),
    [nodes],
  );

  const searchItems = useMemo<PickerItem[]>(
    () => [
      ...roleNodes.map((n) => ({ id: n.id, zh: n.label_zh || n.label, en: n.label })),
      ...skillNodes.map((n) => ({ id: n.id, zh: n.label_zh || n.label, en: n.label })),
    ],
    [roleNodes, skillNodes],
  );

  // -------------------------------------------------------------------------
  // 全量总览（力导向布局，连通关系自然聚类；图例可点击隐藏）
  // -------------------------------------------------------------------------
  const view: ViewData | null = useMemo(() => {
    if (!nodes.length) return null;
    const skillCats = Array.from(new Set(skillNodes.map((n) => n.category || "other"))).sort((a, b) => skillCatZh(a).localeCompare(skillCatZh(b), "zh-CN"));

    const catNames = ["岗位", ...skillCats.map(skillCatZh)];
    const catColors = ["#414B9E", ...skillCats.map((c) => SKILL_CAT_META[c]?.color || "#94A3B8")];
    const catIndex = new Map(catNames.map((c, i) => [c, i]));
    const chartNodes: ChartNode[] = [];
    for (const n of nodes) {
      if (n.kind === "event") continue;
      const isRole = n.kind === "role";
      const size = isRole
        ? 13 + Math.min(15, Math.sqrt(n.size ?? 100) / 3.2)
        : n.hot ? 10 : 6;
      chartNodes.push({
        id: n.id,
        name: n.label_zh || n.label,
        value: n.label_zh || n.label,
        kind: n.kind,
        categoryName: isRole ? "岗位" : skillCatZh(n.category),
        symbolSize: size,
        category: catIndex.get(isRole ? "岗位" : skillCatZh(n.category)) ?? 0,
        itemStyle: isRole
          ? { color: roleColor(n.category, roleCats), borderColor: "rgba(255,255,255,0.7)", borderWidth: 0.6 }
          : skillItemStyle(n),
        label: { show: false, position: "right", distance: 6, color: theme.labelInk, fontSize: 11, ...theme.labelCard },
        raw: n,
      });
    }

    const chartLinks: ChartLink[] = links
      .filter((l) => l.relation === "CORE_SKILL" || l.relation === "PREREQ")
      .map((l) => ({
        source: l.source,
        target: l.target,
        relation: l.relation,
        lineStyle: {
          type: l.relation === "PREREQ" ? "dashed" : "solid",
          opacity: l.relation === "PREREQ" ? 0.35 : 0.3,
          width: 0.8,
          color: theme.edgeStrong,
        },
      }));

    return {
      chartNodes, chartLinks, catNames, catColors,
      counts: { roles: roleNodes.length, skills: skillNodes.length, links: chartLinks.length },
    };
  }, [nodes, links, roleNodes, skillNodes, roleCats, theme]);

  // -------------------------------------------------------------------------
  // 选中 / 高亮：邻接关系表 + 选中态直接写进 series 样式（React 状态驱动，
  // 不依赖 ECharts 的 dispatchAction highlight —— 否则鼠标移开会被 mouseout
  // 的 unfocus 清掉，只剩灰底没有高亮）
  // -------------------------------------------------------------------------

  const adjacency = useMemo(() => {
    const adj = new Map<string, Set<string>>();
    for (const l of view?.chartLinks ?? []) {
      if (!adj.has(l.source)) adj.set(l.source, new Set());
      if (!adj.has(l.target)) adj.set(l.target, new Set());
      adj.get(l.source)!.add(l.target);
      adj.get(l.target)!.add(l.source);
    }
    return adj;
  }, [view]);

  const clearSelection = () => setSelectedId(null);
  const selectNode = (id: string) => setSelectedId(id);

  const onChartClick = (p: { dataType?: string; data?: ChartNode }) => {
    if (p.dataType !== "node" || !p.data || !p.data.raw) { clearSelection(); return; }
    selectNode(p.data.id);
  };

  const onChartDblClick = (p: { dataType?: string; data?: ChartNode }) => {
    if (p.dataType === "node" && p.data?.raw?.kind === "role") {
      navigate(`/role/${encodeURIComponent(p.data.raw.label)}`);
    }
  };

  const option = useMemo(() => {
    if (!view) return null;

    // 选中态：选中节点 + 一阶邻居保持原色，其余压暗；选中节点旁跟随名称标签
    let data: ChartNode[] = view.chartNodes;
    let edges: ChartLink[] = view.chartLinks;
    if (selectedId) {
      const keep = new Set<string>([selectedId, ...(adjacency.get(selectedId) ?? [])]);
      data = view.chartNodes.map((n) => {
        if (n.id === selectedId) {
          return {
            ...n,
            itemStyle: {
              ...n.itemStyle,
              opacity: 1,
              borderColor: dark ? "#ffffff" : "#1b1d22",
              borderWidth: 2.2,
              shadowBlur: 18,
              shadowColor: (n.itemStyle.color as string) || "#414B9E",
            },
            label: { show: true, position: "right", distance: 7, color: theme.labelInk, fontSize: 12.5, fontWeight: 700, ...theme.labelCard },
          };
        }
        if (keep.has(n.id)) return { ...n, itemStyle: { ...n.itemStyle, opacity: 1 } };
        return { ...n, itemStyle: { ...n.itemStyle, opacity: 0.1 }, label: { show: false } };
      });
      edges = view.chartLinks.map((l) =>
        l.source === selectedId || l.target === selectedId
          ? { ...l, lineStyle: { ...l.lineStyle, opacity: 0.85, width: 1.6 } }
          : { ...l, lineStyle: { ...l.lineStyle, opacity: 0.035 } },
      );
    }

    return {
      color: view.catColors,
      tooltip: {
        ...theme.tooltip,
        formatter: (p: { dataType?: string; data?: ChartNode | ChartLink }) =>
          p.dataType === "edge" ? relationLabel((p.data as ChartLink).relation) : nodeTooltip((p.data as ChartNode).raw!),
      },
      legend: {
        left: 16, top: 196, orient: "vertical",
        itemWidth: 9, itemHeight: 9, icon: "circle",
        inactiveColor: theme.legendInactive,
        textStyle: { fontSize: 11, color: theme.legendText },
        data: view.catNames,
      },
      series: [{
        type: "graph",
        layout: "force",
        force: {
          initLayout: "circular",
          repulsion: 55,
          gravity: 0.1,
          edgeLength: [18, 42],
          friction: 0.25,
          layoutAnimation: true,
        },
        roam: true,
        draggable: true,
        zoom: 0.85,
        categories: view.catNames.map((name) => ({ name })),
        data,
        links: edges,
        emphasis: {
          focus: "adjacency",
          scale: 1.8,
          label: { show: true, fontSize: 13, fontWeight: 700 },
          itemStyle: { borderColor: dark ? "#ffffff" : "#1b1d22", borderWidth: 2, shadowBlur: 20 },
          lineStyle: { opacity: 0.9, width: 2 },
        },
        blur: {
          itemStyle: { opacity: 0.12 },
          lineStyle: { opacity: 0.04 },
          label: { show: false },
        },
        scaleLimit: { min: 0.2, max: 6 },
        animation: false,
      }],
    };
  }, [view, theme, dark, selectedId, adjacency]);

  const counts = view?.counts;

  if (loading) {
    return (
      <div className="page graph-skel" style={{ maxWidth: 1320 }}>
        <div className="graph-skel-head">
          <div className="skel" style={{ height: 13, width: 240 }} />
          <div className="skel" style={{ height: 36, width: 440 }} />
          <div className="skel" style={{ height: 15, width: 600 }} />
        </div>
        <div className="skel" style={{ height: 40, width: 360 }} />
        <div className="skel" style={{ height: "calc(100vh - 300px)", minHeight: 520, borderRadius: "var(--r-lg)" }} />
      </div>
    );
  }

  return (
    <div className="page" style={{ maxWidth: 1320 }}>
      <PageHead
        eyebrow="Career Graph / Role · Skill"
        title={<>岗位 · 技能<span className="lite"> 职业图谱</span></>}
        sub={`${roleNodes.length} 个细粒度岗位、${skillNodes.length} 个技能、${view?.counts.links ?? links.length} 条关系。搜索任意岗位或技能可定位并高亮它的关联；点击节点看邻居，双击岗位跳转岗位详情。`}
      />

      <div className="graph-toolbar">
        <GraphPicker
          items={searchItems}
          placeholder="搜索岗位或技能（中文 / 英文名），回车定位高亮…"
          onPick={(id) => selectNode(id)}
          onPreview={(id) => { if (id) selectNode(id); else clearSelection(); }}
        />
      </div>

      <div className={"graph-shell" + (dark ? " dark" : "")}>
        <button className="graph-theme" onClick={() => setDark((d) => !d)}>
          {dark ? "☀ 浅色" : "☾ 深色"}
        </button>
        <div className="graph-zoomcol">
          <button onClick={() => applyZoom(1.3)} title="放大">＋</button>
          <button onClick={() => applyZoom(1 / 1.3)} title="缩小">－</button>
          <button onClick={() => applyZoom(null)} title="复位视图">⟲</button>
        </div>

        {option ? (
          <ReactECharts
            option={option}
            style={{ width: "100%", height: "100%" }}
            onChartReady={(inst) => { chartInst.current = inst; }}
            onEvents={{
              click: onChartClick,
              dblclick: onChartDblClick,
              graphroam: (e: { zoom?: number }) => { if (e.zoom) zoomRef.current = e.zoom; },
            }}
          />
        ) : (
          <div className="graph-empty">
            <Ic.graph />
            <div className="ge-title">图谱数据加载失败</div>
            <div className="ge-sub">请检查后端服务后刷新重试。</div>
          </div>
        )}

        {counts && (
          <div className="graph-stat">
            <div><div className="gs-v">{counts.roles}</div><div className="gs-l">岗位</div></div>
            <div><div className="gs-v">{counts.skills}</div><div className="gs-l">技能</div></div>
            <div><div className="gs-v">{counts.links}</div><div className="gs-l">关系</div></div>
          </div>
        )}

        <div className="graph-legend">
          <div className="lg-title">图例</div>
          <span className="lg-cat"><span className="dot-cat" style={{ background: "#414B9E" }} />大点：岗位（按大类着色）</span>
          <span className="lg-cat"><span className="dot-cat" style={{ background: "#E2C99E" }} />小点：技能（按类别着色）</span>
          <span className="lg-cat"><span className="lg-line" style={{ borderTop: "1.5px solid #98A2B8" }} />核心技能</span>
          <span className="lg-cat"><span className="lg-line" style={{ borderTop: "1.5px dashed #98A2B8" }} />前置依赖</span>
          <span className="lg-cat" style={{ color: "#9aa0a9" }}>左上角色块可点击隐藏</span>
          <span className="lg-cat" style={{ color: "#9aa0a9" }}>单击选中看关联 · 双击岗位看详情</span>
          <span className="lg-cat" style={{ color: "#9aa0a9" }}>滚轮缩放 · 拖动平移 · 左侧按钮缩放</span>
        </div>
      </div>
    </div>
  );
}
