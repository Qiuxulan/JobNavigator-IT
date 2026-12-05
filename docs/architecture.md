# JobNavigator-IT Architecture & Modules

[中文版本](architecture.zh-CN.md)

This document describes the real pipeline of the current system (2026-11). Approaches that were taken offline after the course stage (PatchTST job forecasting, GDELT event features, GraphSAGE re-ranking, JobBERT recall) are no longer part of the main chain.

## 1. Overview

```
Data collection ───────────────────────────────────────────────────────────
  CN official-site jobs (daily)   49 company career sites + iguopin (state-owned)
                                  + MOHRSS public jobs (SMEs)             pipelines/cn_jobs/collect.py
  Global JD sample (monthly)      8 public datasets fused, 129.9k rows (mostly overseas)  pipelines/extract/unify_jd_v3.py
  Industry news (every 3 hours)   14 Chinese & English sources            pipelines/news/collect.py
  Overseas reference signals      Overseas ATS openings, HN Who is Hiring, US WARN layoffs  pipelines/trend/*
          │
Processing ────────────────────────────────────────────────────────────────
  Skill extraction: skill_vocab_v2/v4 zh/en dictionary matching (+ Chinese synonyms for CN JDs)
  Role classification: 99 fine-grained roles (rule mapping over Chinese job titles for CN JDs)
  CN market: openings / companies / cities / skills / experience / daily new & removed  pipelines/cn_jobs/build_market.py
  Role profiles, skill prerequisite graph, learning resources, skill trend panel  pipelines/taxonomy, graph, report, trend
          │
Models ────────────────────────────────────────────────────────────────────
  Qwen3-Embedding-4B semantic recall (pgvector) │ LightGBM LambdaRank ranking │ score calibration
  Skill prerequisite DAG + topology-constrained path planning │ Chronos-Bolt / damped Holt skill-share forecasting (overseas sample)
  DeepSeek agent (all tool calls grounded in local data)
          │
Service (FastAPI, app/) ───────────────────────────────────────────────────
  /v1/market/*  CN market │ /v1/jobs/recommend matching │ /v1/paths/generate learning paths
  /v1/graph career graph │ /v1/news news │ /v1/agent/chat AI assistant │ /v1/me/* personal center
          │
Apps ──────────────────────────────────────────────────────────────────────
  Web frontend/ (React + Vite)  │  WeChat Mini Program miniprogram/ (Taro 4)
```

## 2. Module list

| Module | What the user sees | Implementation | Key files |
|---|---|---|---|
| CN market | Home board, role rankings, hiring radar | Official-site collection → IT-job filtering → skill extraction → role classification → aggregation | `pipelines/cn_jobs/`, `app/api/market.py` |
| Role insights & compare | Role detail pages (incl. former role compare) | CN profile + overseas reference + up to 4 roles side by side | `app/api/market.py`, `frontend/src/pages/RoleDetail.tsx` |
| Job matching | Skills in → recommended roles with confidence | Semantic recall → LTR ranking → p5/p95 score calibration → confidence tiers | `app/services/ltr_ranker.py`, `score_calibration.py`, `career_pathway_service.py` |
| Learning paths | Staged path from current skills to a target role | Skill prerequisite DAG (443 edges) + topology-constrained multi-signal scoring + 2053 resources | `app/services/path_planner_v4.py`, `data/gold/skill_prerequisite_v4.json` |
| Career graph | Role–skill–event relation graph (draggable) | Role profiles + prerequisite edges + event evidence | `app/api/routes.py:/graph`, `frontend/src/pages/Graph.tsx` |
| Industry news | 14-source news feed, categories, search | RSS/API collection, persisted in PostgreSQL | `pipelines/news/`, `app/api/news.py` |
| AI assistant | Natural-language Q&A | DeepSeek function calling; includes a `get_cn_market` tool for CN data | `app/services/agent.py` |
| Personal center | Favorites, saved paths, browsing history | PostgreSQL, isolated per client UUID | `app/api/user_data.py` |

## 3. Key methods

### 3.1 CN real-time data (added 2026-11)
- **Collection**: public job-list endpoints of company career sites, single-threaded with a 0.4 s request interval; one full snapshot per day.
- **Filtering**: titles/categories matching R&D, algorithm, testing, ops, data, security, product keywords are kept; sales, operations, retail, marketing are excluded; overseas cities are excluded.
- **First-seen / last-seen tracking**: `jobs_ledger.jsonl.gz` records each posting's first/last seen dates, yielding daily open / new / removed counts — a real CN time series that grows with collection days.
- **Skill extraction**: dictionary matching, 78.1% coverage on CN JDs (aggregator postings from SMEs have shorter descriptions, pulling the ratio down).
- **Role classification**: 60+ Chinese title rules; 72.6% of postings map to a specific role (aggregator sources included), the rest fall back to "general software engineer".

### 3.2 Job matching
- Formula score: `0.15 × skill coverage + 0.70 × semantic + 0.15 × trend` (58-case grid search).
- Online default is LTR: LightGBM LambdaRank distilled from DeepSeek re-ranking (2500 teacher labels, 21 local features). 58-case evaluation: Hit@1 1.0, NDCG@5 0.774 (`reports/eval/ltr_eval.json`).
- Calibration: piecewise-linear p5/p95 anchors; display-score separation improved ~2.9×; ranking still uses raw scores to keep monotonicity.

### 3.3 Learning paths
- Prerequisite DAG: three independent LLM-built graphs + voting fusion + cycle detection.
- Planning: under topological constraints, combines difficulty match (zone of proximal development), resource coverage, study-hour penalty, and transferable-skill credits.
- Personalization consistency τ improved from 0.001 (v3) to 0.343 (v4) (`reports/eval/path_v4_eval.json`).

### 3.4 Trends (overseas reference)
- Global skill monthly-share panel: 630 skills × 37 months; Chronos-Bolt vs damped Holt / naive selected per skill by cross-validation, median MAPE 0.307 vs 0.373 (`reports/eval/chronos_vs_holt_eval.json`).
- **Scope caveat**: the source mix of the global sample changes a lot across months (36k rows in 2026-07 vs 2.7k in 2026-08), so share jumps often come from source changes rather than real demand. Therefore: rising/declining boards require "base-period samples ≥ 30, monthly samples ≥ 1000", the three boards never overlap, and the page labels all of this as "overseas reference" — CN judgments rely on official-site real-time data.

## 4. Quality status (self-check 2026-11-10)

| Area | Status | Verdict |
|---|---|---|
| CN job collection | All 51 sources OK, 24,395 IT roles | Usable; ByteDance endpoint caps at 10k per pull, actual total is higher |
| CN role classification | 72.6% mapped to specific roles (aggregator-inclusive, measured 2026-11-18) | Usable; rule table can keep growing |
| extractor_v1 weights | `model.safetensors` in the repo is a 134-byte LFS pointer, weights missing | Online path always uses the rule-dictionary fallback with normal results; pull weights if the model is needed |
| Job matching | Hit@1 1.0 / NDCG@5 0.774 (58 cases) | Meets target |
| Learning paths | τ 0.343, 92.5% direct resource links | Meets target |
| Global trends | Heavily affected by source composition | Reference only, labeled on the page |
| Monthly auto-update | Last run: 3 of 9 steps failed (HF snapshot download, live API, vector rebuild timeout) | Needs fixing; CN data runs on a separate daily job and is unaffected |
| Tests | `pytest` 159 passed / 1 skipped | Passing |
