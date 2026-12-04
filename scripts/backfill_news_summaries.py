"""一次性回填脚本：修复 InfoQ 中文等源的垃圾摘要。

背景：InfoQ 的 RSS description 恒为「点击查看原文>」跳转链接，不是真摘要。
本脚本扫描 news_items 中 summary 为垃圾值的行，抓取文章页 meta description 回填。

用法：
  export https_proxy=...   # 本机出网需要代理
  python scripts/backfill_news_summaries.py [--limit N]
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import httpx
import psycopg

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pipelines.news.collect import (  # noqa: E402
    DSN,
    JUNK_SUMMARY_RE,
    _client,
    _fetch_page_summary,
)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="最多处理条数（0=全部）")
    args = parser.parse_args()

    with psycopg.connect(DSN) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT news_id, url FROM news_items "
                "WHERE url_resolved AND url <> '' AND "
                "(summary IS NULL OR length(summary) < 10 OR summary LIKE %s) "
                "ORDER BY published_at DESC",
                ("%点击查看原文%",),
            )
            rows = cur.fetchall()

    if args.limit:
        rows = rows[: args.limit]
    print(f"待回填 {len(rows)} 条")

    ok = fail = 0
    with _client() as client, psycopg.connect(DSN) as conn:
        with conn.cursor() as cur:
            for i, (news_id, url) in enumerate(rows, 1):
                text = _fetch_page_summary(client, url)
                if text and not JUNK_SUMMARY_RE.match(text):
                    cur.execute(
                        "UPDATE news_items SET summary = %s WHERE news_id = %s",
                        (text, news_id),
                    )
                    ok += 1
                else:
                    fail += 1
                if i % 50 == 0:
                    conn.commit()
                    print(f"进度 {i}/{len(rows)}，成功 {ok}，失败 {fail}")
                time.sleep(0.5)
            conn.commit()
    print(f"完成：成功 {ok}，失败 {fail}")


if __name__ == "__main__":
    main()
