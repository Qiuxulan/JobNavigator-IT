<div align="center">

# JobNavigator-IT

**Career navigation & industry-intelligence agent platform for IT jobs**

Collecting live IT job postings from **51 domestic sources** every day to answer four questions:
**who is hiring · what skills they want · where your gap is · how to close it**

[![Platform](https://img.shields.io/badge/Platform-Web_·_WeChat_Mini_Program-4F6EF7)](#-screenshots)
[![Data](https://img.shields.io/badge/Data-51_sources_·_daily_updated-orange)](#-data)
[![Tests](https://img.shields.io/badge/Tests-159_passed-brightgreen)](tests/)

**[English](README.md) · [简体中文](README.zh-CN.md)**

[Features](#-features) · [Screenshots](#-screenshots) · [Architecture](#-architecture) · [Quick Start](#-quick-start) · [Data](#-data) · [Evaluation](#-evaluation) · [Docs](#-docs)

</div>

---

## ✨ Features

| Module | Description |
|---|---|
| 📊 **CN market board** | Live open roles, company & city distribution, role directions, top skills, CN-vs-overseas skill contrast |
| 🔍 **Role insights & compare** | Per-role openings, top companies/cities, skill & experience requirements, direct links to official postings; side-by-side compare of up to 4 roles |
| 🎯 **Job matching** | Skills/resume in → semantic recall + LightGBM learning-to-rank + score calibration → recommended roles, skill gaps and 3-level confidence |
| 🗺️ **Learning paths** | Skill-prerequisite DAG (443 edges) + ZPD-based planning, 2053 curated resources (162 with full chapters); saved paths open as snapshots and can be refreshed on demand |
| 🕸️ **Career graph** | Interactive role–skill relation graph with search & neighborhood highlight |
| 📈 **Trends & company radar** | Per-skill forecasting (Chronos-Bolt vs Holt, backtest-selected per skill), company expansion/layoff boards, WARN layoff signals, clickable company detail pages with live postings |
| 📰 **Industry news** | 14 Chinese & English sources, refreshed every 3 hours |
| 🤖 **AI career assistant** | 5-agent orchestration (router + 4 specialists) over DeepSeek function calling; every answer is grounded in local real-time data with explicit data scope & date |
| 👤 **Personal center** | Favorites, saved paths, browsing history — cloud-synced across web and mini program |

## 🖼️ Screenshots

<details open><summary><b>Web</b></summary>
<br>
<img src="docs/assets/screenshots/p_home.png" alt="Market board" width="49%"> <img src="docs/assets/screenshots/p_role.png" alt="Role detail" width="49%">
<img src="docs/assets/screenshots/p_graph.png" alt="Career graph" width="49%"> <img src="docs/assets/screenshots/p_news.png" alt="News" width="49%">
</details>

<details><summary><b>WeChat Mini Program</b></summary>
<br>
<div align="center">
<img src="docs/assets/screenshots/mp_assistant.png" alt="AI assistant" width="24%"> <img src="docs/assets/screenshots/mp_radar.png" alt="Radar" width="24%"> <img src="docs/assets/screenshots/mp_match.png" alt="Matching" width="24%"> <img src="docs/assets/screenshots/mp_profile.png" alt="Profile" width="24%">
</div>
</details>

## 🏗️ Architecture

<div align="center">
<img src="docs/assets/architecture.png" alt="Architecture" width="88%">
</div>

**Five-layer pipeline**: data is refined layer by layer offline; the online service only reads local artifacts — fast, cheap, explainable. Regenerate the diagram with `python docs/assets/make_architecture.py`.

```
Data        51 CN sources (49 company career sites + 2 aggregators) · 129.9k global JDs · 14 news feeds
  ↓ every 3 hours / daily / monthly
Processing  IT-job filtering (hard exclusion list) → skill extraction (321-term vocab + LLM review)
            → role classification (rules + Qwen3 semantic fallback) → role profiles (recency-weighted)
  ↓
Models      Qwen3-Embedding-4B recall → LightGBM LambdaRank → p5/p95 score calibration
            prerequisite DAG + ZPD path planning · Chronos-Bolt / Holt per-skill backtest selection
  ↓
Service     FastAPI 30+ endpoints (market / insights / matching / paths / trends / radar / news / me)
            5-agent orchestration (LLM router + career / planner / industry / news specialists)
  ↓
Apps        Web (React + Vite) · WeChat Mini Program (Taro 4 + React, 5 tabs)
```

**Model selection principle**: LLMs are used only for offline labeling/review and optional enhancement; every online critical path runs on local models — the ranking model is a LightGBM distilled from DeepSeek (Hit@1 1.000, <1s, zero API cost); trend forecasting is backtested per skill and Chronos is only activated for the 111/207 skills where it is strictly better.

## 🚀 Quick Start

**Requirements**: Python 3.11 · Node 18+ · PostgreSQL 16 + pgvector · (optional) GPU

```bash
# 1. Dependencies
pip install -r requirements.txt
cp .env.example .env                     # fill in JOBNAV_POSTGRES_DSN, JOBNAV_LLM_API_KEY, ...

# 2. Database
docker compose up -d postgres            # or use an existing PostgreSQL + pgvector

# 3. Data (either)
#   a. Use the data artifacts shipped in the repo (data/gold/, works out of the box) — go to step 4
#   b. Re-collect: python -m pipelines.cn_jobs.collect && python -m pipelines.cn_jobs.build_market

# 4. Run
bash scripts/start_api.sh                # backend http://127.0.0.1:8000/docs
cd frontend && npm install && npm run build && npm run preview   # web http://127.0.0.1:5173
cd miniprogram && npm install && npm run build:weapp             # import miniprogram/ in WeChat DevTools
```

> **No GPU required**: the embedding model runs at 2–5 s per encoding on CPU; switch to Qwen3-Embedding-0.6B if you need more speed.

## 📊 Data

| Data | Source | Scale | Refresh |
|---|---|---|---|
| CN open roles | 49 company career sites (Tencent/ByteDance/Baidu/Ali/Xiaomi/NIO…) + iguopin (state-owned) + MOHRSS public jobs | **22,000+ IT roles** | **daily** |
| Global JD sample | 8 public job datasets (mostly overseas) | 129.9k JDs · 37 months | monthly |
| Industry news | IT之家 / InfoQ / 36氪 / HackerNews / TechCrunch … 14 feeds | 35,000+ items | every 3 hours |
| Learning resources | Coursera / Bilibili / GitHub / official docs | 2053 (162 with chapters) | on demand |
| Overseas signals | WARN layoff filings · 25 companies' ATS openings · HN Who is Hiring | 1748 filings | monthly |

- **First-seen / last-seen tracking**: every posting carries its first/last seen dates, so daily snapshots accumulate into a real time series — CN hiring trends are measured, not estimated
- **Data honesty**: salaries not published by official sites are never shown or fabricated; aggregator postings are attributed to real employers; overseas figures are always labeled with their own scope
- Details: [docs/数据与更新机制](docs/数据与更新机制.md)

## 📈 Evaluation

| Module | Metric | Result | Report |
|---|---|---|---|
| Job matching | Hit@1 / NDCG@5 (58 cases) | **1.000** / 0.774 | [ltr_eval](reports/eval/ltr_eval.json) |
| Rank distillation | 5-fold CV NDCG@5 | 0.937 | [ltr_training](reports/eval/ltr_training_v1.json) |
| Score calibration | display separation / rank invariance | ×2.9 / identical | [calibration_eval](reports/eval/matching_v5_calibration_eval.json) |
| Learning paths | personalization τ (v3 → v4) | 0.001 → **0.343** | [path_eval](reports/eval/path_v4_eval.json) |
| Trend forecasting | median MAPE (Chronos vs Holt) | **0.307** (−17.7%) | [chronos_eval](reports/eval/chronos_vs_holt_eval.json) |
| Skill extraction | coverage over 129.9k global JDs | 86.8% | [vocab_report](reports/eval/skill_vocab_v4_report.json) |
| Engineering | unit + API contract tests | **159 passed** | [tests/](tests/) |

All evaluation scripts are reproducible under [`experiments/`](experiments/).

## 📁 Project Layout

```text
app/                FastAPI backend (api/ endpoints · services/ business & models · services/agents/)
frontend/           Web app (React + TypeScript + Vite)
miniprogram/        WeChat Mini Program (Taro 4 + React)
pipelines/
  cn_jobs/          CN job collection & market aggregation (daily)
  news/             News collection (every 3 hours)
  extract/ taxonomy/ graph/ trend/ trend_v2/ foundation/ report/ evidence_v2/
                    global JD fusion · skill vocab · role profiles · prerequisite graph · trend panels (monthly)
  monthly_update.py monthly full-chain update (14 steps, cron-driven)
experiments/        evaluation & tuning scripts (matching / ranking / calibration / paths / time series)
data/gold/          runtime data artifacts (auto-updated daily/monthly)
data/cn_jobs/       CN job ledger (first-seen/last-seen per posting)
models/             local models (LTR ranker etc.)
reports/eval/       evaluation reports (JSON, reproducible)
docs/               architecture notes · data & update mechanism
infra/              DB migrations · Docker · cron configs
```

## 📚 Docs

| Doc | Content |
|---|---|
| [架构与模块说明](docs/架构与模块说明.md) | five-layer chain, per-module methods, quality status (Chinese) |
| [数据与更新机制](docs/数据与更新机制.md) | data sources, cron jobs, common commands, how to add a source (Chinese) |
| [2026-11 整理记录](docs/2026-11整理记录.md) | recent changes, technical decisions, known issues (Chinese) |

## 🧪 Tests

```bash
python -m pytest -q          # 159 passed, 1 skipped
```

## 🗺️ Roadmap

- [x] 51-source CN live collection & market board
- [x] LTR distilled ranking + score calibration + confidence levels
- [x] Learning paths v4 (prerequisite DAG + ZPD)
- [x] WeChat Mini Program (5 tabs) online
- [ ] Broader company coverage (compliance review for anti-scraping sites)
- [ ] Campus pilot; iterate ranking with real user behavior
- [ ] Software copyright registration

---

<div align="center">
East China Normal University · Student Innovation & Entrepreneurship Program · 2026
</div>
