# Data & Update Mechanism

[中文版本](data-and-updates.zh-CN.md)

## Data sources

| Data | Scope | Refresh | Artifacts |
|---|---|---|---|
| CN open roles | 51 sources: 49 company career-site public endpoints (6 tech giants + 15 Alibaba-affiliated sites + 28 Feishu-hosted sites) + two aggregators — iguopin (state-owned enterprises, with monthly salary / education / full JDs) and MOHRSS public jobs (Ministry of Human Resources platform covering SMEs nationwide, with monthly salary / publish dates); IT roles in CN cities only | daily | `data/cn_jobs/` (snapshots, first/last-seen ledger), `data/gold/cn_market_v1.json` |
| Global JD sample | 8 public datasets fused, 129.9k rows, 2023-10 ~ 2026-10, CN share < 1% | monthly | main data in `/data/shichaojian/JNIT/processed/jd_unified_v4_enriched/`; profiles `data/gold/role_profiles_v3.json`; panel `skill_trend_panel_v3.json` |
| Industry news | 14 Chinese & English sources | every 3 hours | PostgreSQL `news_items` |
| Overseas reference signals | 25 overseas companies' ATS openings, HN Who is Hiring, US WARN layoff filings | monthly | `company_hiring_momentum.json`, `layoff_signals.json` |
| Learning resources | Coursera / Bilibili / GitHub etc., 2053 items, 162 with full chapters | manual | `learning_resources_v5.json` |

CN salaries: where official sites do not publish salaries, nothing is shown or fabricated; iguopin and MOHRSS postings carry their own monthly salary ranges and are displayed as-is with source attribution; USD salaries on the pages are always labeled "overseas reference".

## Scheduled jobs

| Job | Frequency | Command | Config |
|---|---|---|---|
| CN job collection + market aggregation | daily 07:30 | `python -m pipelines.cn_jobs.collect && python -m pipelines.cn_jobs.build_market` | `infra/cron/jobnav-cnjobs` (install into `/etc/cron.d/`) |
| News collection | every 3 hours | `python -m pipelines.news.collect --hours 48` | `/etc/cron.d/jobnav-news` |
| Global data monthly update | 3rd of each month | `python -m pipelines.monthly_update` | `/etc/cron.d/jobnav-monthly` |

The backend refreshes its cache by file mtime when reading data artifacts, so updated artifacts take effect without restarting the service.

## Common commands

```bash
python -m pipelines.cn_jobs.collect                     # collect CN official-site jobs (needs outbound proxy)
python -m pipelines.cn_jobs.build_market                # build data/gold/cn_market_v1.json
bash scripts/start_api.sh                               # restart the backend (loads .env, logs to /tmp/jobnav_api.log)
cd frontend && npm run build                            # web build
cd miniprogram && npm run build:weapp                   # mini-program build
python -m pytest -q                                     # tests
```

## Adding a new company

Write a `fetch_xxx(session, max_pages)` generator in `pipelines/cn_jobs/collect.py` that yields the unified fields built by `record(...)`, then register it in `COMPANIES` and `FETCHERS`. Filtering, first/last-seen tracking, and aggregation need no changes.
