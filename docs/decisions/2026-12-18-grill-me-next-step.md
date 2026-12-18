# grill-me 下一步决策记录（2026-12-18）

来源：grill-me 访谈（用户说 `grill me`，目标为“grill-me 的下一步”）。
状态：用户已确认写入本文件并马上按记录实施。

## 已核对的事实

- 仓库 `grill-me-dsh` 的 `main` 在 `b0941d4`（比 tag `v0.3.0`=4c2b516 多了 `docs/EVAL-RESULTS.md`），`package.json` 版本 0.3.0。
- `docs/EVAL-RESULTS.md`：v0.3.0 的 6×2×3=36 次行为评测未过 `EVAL.md` 预注册门槛；npm latest 仍是 0.2.1，本机 desktop profile 也仍装 0.2.1（4609 字节的 SKILL.md，是本次访谈加载的那份）。
- `skills/grill-me/SKILL.md` 当前正好 8192 字节（LF）。

## 决策

| # | 决定 | 理由（来源） | 被否决的选项 |
|---|---|---|---|
| B1 | 仍按 `docs/EVAL.md` 预注册门槛，全部门槛通过才发 npm | 用户选定；延续“先行为测评，没问题再发 npm” | 放宽门槛、只观察不设发布目标、停止推进 v0.3.x |
| B2 | 产品改动只改 `skills/grill-me/SKILL.md`，在 8192 字节内等量替换 | 用户选定；沿用“只改提示词/参考文档”的兼容增量边界 | 加改 playbook、改 harness/rubric、改插件代码 |
| B3 | 一次修改 + 一轮完整 36 次验证，约 1–2 小时 | 用户选定；先拿同口径数据再决定 | 半天多轮迭代、整周迭代、只讨论 |
| B4 | 保留 `(Recommended)` 标记，强制固定模板：每个带标记选项的 description 同时含「推荐依据：…」与「模型倾向；证据有限」（英文面试用 `Basis:` / `model tendency; limited evidence`） | 用户选定；直接针对 18/18 失败的推荐标注检查 | 只在有硬依据时标推荐、去掉选项级标记、不改规则 |
| B5 | 若仍不过门禁：市场索引切回 npm 0.2.1；仓库保留 tag v0.3.0 与失败记录 | 用户选定；默认入口只暴露已过验收版本 | 保持 git 源指向 v0.3.0、撤 tag、到时再定 |
| B6 | 只压缩重复与解释性措辞，保留全部规则和结构（语义不丢） | 用户选定；不动 v0.3 设计增量 | 删减次级规则、改成全强制短清单、重写整份 |
| B7 | 通过后升到 0.3.1、打新 tag v0.3.1、npm 首发 0.3.1 | 用户选定；避免 npm 0.3.0 与已有 tag v0.3.0 内容不一致 | 强制移动 v0.3.0 tag、同名发 0.3.0、通过后再定 |
| B8 | 发布全做：npm publish → 市场索引切回 npm 源 → 更新 awesome-dsh-plugin 社区条目 | 用户选定；让 npm 用户与社区目录都拿到新版 | 只发 npm+切索引、只发 npm、先发不切索引 |
| B9 | 评测完全沿用上轮口径：qwen-bailian/deepseek-v4.1-flash、同一 harness、同一 rubric、6 个盲评子代理 | 用户选定；唯一变量是 SKILL.md，可与上轮直接对比 | 换模型重跑、人工抽查、先复核上轮打分 |
| B10 | 若仍不过：不推 main；提示词改动留分支；main 只切索引回 0.2.1 并记失败 | 用户选定；保持 main 与已发布状态一致 | 推 main 保留未通过版、推后再回退、暂不提交 |
| B11 | 通过后都更新：EVAL-RESULTS 追加 0.3.1 结果（保留旧失败记录）、README 版本/安装/兼容性、PUBLISH-CHECKLIST 状态 | 用户选定；文档与线上一致 | 只追加 EVAL-RESULTS、只改发布必需文件、旧失败结果移档 |
| B12 | 汇总报告 + 盲评判分 JSON（`judge/S*.json`）进仓库；raw/transcripts 留本地 | 用户选定；可复核评分且仓库不膨胀 | 全部原始记录进仓库、只汇总、附 Release 说明 |

## 由决定推出的实施要点

1. 在 `SKILL.md` 的 §4 写死推荐模板：带 `(Recommended)` 的选项，其**各自** description 必须同时含
   「推荐依据：…」与「模型倾向；证据有限」（英文面试用对应英文）；每次发送前自检。
2. 六批硬上限做成机械自检：每批前显示“第 N/6 批”，调用 `ask_user_question` 前数此前调用次数；
   已到 6 次就不再发第 7 次，直接按第 4 个停止条件收尾。
3. 停止时开放/未决分支用固定表格：影响、选项、最小后悔默认（或明确的非采纳兜底）、复核触发；
   高影响项标“未决前不要实施”；parked / needs recheck 不得写进“已定”。
4. 目标或硬约束变化：列出全部直接与间接依赖的已定决定/假设并标 needs recheck（可见、不算已定），
   逐项请用户确认 keep/revise/supersede；高风险问题必须单独成批（批内只有这一题）。
5. 补回被漏掉的分支扫描：首批客户/细分（上轮 S2 target-segment B 0/3）与 MVP 首版切分
   （上轮 S6 mvp-scope B 1/3）；先问核心计划要素，再处理低影响细节。
6. 流程：改 SKILL.md → `node scripts/verify.mjs` → 同口径 36 次评测 → 盲评 → 对门槛。
   通过则 0.3.1 / tag / npm / 索引切 npm 源 / 社区条目 / 文档；未过则按 B5、B10 回退并记录。
7. 发布元数据（package.json 版本、index.json、tag、README 等）的改动不算违反 B2“只改 SKILL.md”。

## 仍未定 / 开放

- **npm token**：发布前需要用户提供新的 granular token（旧 token 文件已删，`npm whoami` 当前未登录）。
  没提供就暂不发布；不阻塞改提示词与评测。
