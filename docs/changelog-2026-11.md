# 2026-11 整理记录

整理前的完整仓库已备份：`.backup/pre_cleanup_20261109.tar.gz`（不含 node_modules）。

## 1. 问题与改动

| 问题 | 原因 | 改动 |
|---|---|---|
| 岗位、公司、薪资几乎全是海外的 | 12.99 万条 JD 中国内只有 0.74%，公司动能 25 家全是美国公司 | 新增 `pipelines/cn_jobs/`：每天采集 6 家国内大厂官网在招 IT 岗位（首日 10,606 个），国内为默认口径，海外改为“海外参考”开关 |
| 岗位趋势“看着不对” | 全球样本各月数据源构成变化大（单月 2700~36000 条），岗位月度计数和占比的跳变来自换源；旧页面展示的 PatchTST“需求指数/置信度”是课程阶段遗留 | 岗位页改为国内在招画像 + 海外占比走势（只取样本 ≥1000 的月份）；去掉需求指数与置信度 |
| 技能风向三张榜单重复、出现 +7445%、衰退榜全是 -1.0% | 上升榜包含新兴状态；动量无样本门槛；数据源断供导致占比归零；前端把比例当百分数显示 | 三榜互斥 + 样本门槛；首页改为国内技能需求榜和“国内比海外更看重的技能”；全球榜只作参考 |
| 岗位详情页白屏 | `vite base './'` 下打开 `/role/xxx` 时资源按相对路径加载导致 404 | `index.html` 动态写入 `<base>` |
| 岗位对比单独一页 | — | 删除对比页，并入岗位详情（URL `?vs=` 保存对比岗位），旧链接 `/compare` 自动跳转 |
| 知识图谱难看、不能拖动 | `draggable: false`；选中节点的“呼吸”动画每 850ms 重设图表，拖动后会被复位；默认无选中岗位，整页空白 | 允许拖动、去掉呼吸动画、默认选中热门岗位 |
| 名称显示不全/挤在一起 | 8 个岗位缺中文名；英文 id 与名称之间无间距；大类标签只有英文 | 补中文名、加间距、大类中文化 |
| 小程序同样是海外数据 | 同上 | “雷达”页改为国内优先 + 海外参考开关；新增岗位洞察页 `pages/role`；修正动量百分比显示 |
| AI 助手不知道国内情况 | 无国内数据工具 | 新增 `get_cn_market` 工具，系统提示要求国内问题优先使用 |
| 后端重启依赖手工环境 | — | 新增 `scripts/start_api.sh` |

## 2. 清理清单（均已在备份中）

- **课程阶段遗留脚本**：GDELT 事件特征（`process_gdelt_gkg_local`、`gdelt_bigquery`、`count_useful_events`、`show_evidence_demo`、`rebuild_arxiv_only`），PatchTST 训练与批量预测（`train_patchtst_predictor`、`generate_patchtst_predictions`），GraphSAGE 训练与旧图导出（`train_graphsage_v2`、`export_graph_interactive_v2`），技能抽取模型训练与数据准备（`train_extractor_v1` 等 7 个），旧路径规划器 `graph_path_planner_v2` 及其评估 `experiments/run_evaluation.py`，岗位对比页 `Compare.tsx`。
- **无用数据**（约 74 MB）：GDELT 特征与文档样本、技术热度特征、旧版 JD 月度特征、`trend_evidence_monthly_v1.jsonl`、词表候选与审阅中间文件、旧版 QC 报告、抽取模型训练语料（`resume_it_english`、`jd_skill_list_eval` 等）、未被引用的模型（`st_finetuned` 只有分词器无权重、`tfidf_matcher.pkl`、`resource_embeddings.npy`）。
- **文档合并**：`reports/model_chain.md`、`reports/summary/*`、`reports/trend/*`、`reports/job-team-assignment.md`、`reports/rebuild_2026_10.md`、`reports/eval/*_v1.md` 中仍有效的内容并入 `docs/architecture.zh-CN.md`，原文件删除。

判断方法：用审计钩子记录后端运行时实际打开的文件，再结合静态引用分析（后端 / 定时任务链路 / 测试），只删除两者都不需要的文件。清理后 `pytest` 仍为 159 passed / 1 skipped。

## 3. 遗留问题

1. **国内每日采集需要安装 cron**：`infra/cron/jobnav-cnjobs` 已写好，需要复制到 `/etc/cron.d/`。在此之前国内数据停留在首次采集日。
2. **技能抽取模型权重缺失**：`models/extractor_v1/model.safetensors` 是 LFS 指针，线上使用规则词典兜底。
3. **月度更新有 3 步失败**：HF 快照下载、live API、向量重建（超时 3922 秒），需单独排查。
4. **国内薪资**：官网不公开；如需人民币薪资，需要接入有授权的数据源。
5. **字节跳动接口上限**：单次最多返回 1 万条，可按职能类别分批采集突破上限。
6. **覆盖面**：已扩到 43 个源（42 家官网 + 国聘平台）。四批：13 家飞书托管官网复用字节同源接口；阿里系 15 个子集团站点用 playwright 逆向出"XSRF cookie + _csrf 参数"机制后纯接口直采；第二轮 slug 爆破 +8（得物/面壁智能/中科创达/英雄游戏/霸王茶姬/寺库/创梦天地/四维图新）；国聘平台 gp-api.iguopin.com 的 recom-job 接口无需签名，按 24 个 IT 关键词分页抓取（单次贡献 5,291 岗，含月薪/学历/完整 JD）。探测过但暂不可用：快手（列表接口需内部鉴权）、拼多多（403）、B站（ajSessionId 登录态）、小红书（无公开接口）、知乎/大疆（Moka 响应体加密）、华为/滴滴/米哈游（未发现公开列表接口）、飞猪（不下发 XSRF）、中国公共招聘网（超时）。
