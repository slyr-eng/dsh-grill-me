# grill-me 行为评测结果（2026-12-17）

按 `docs/EVAL.md` 的预注册协议执行：6 个用例 × 2 个臂（A = 已发布基线 v0.2.1，B = 候选
v0.3.0）× 3 次 = 36 次独立访谈，盲评。

## 结论

**门禁不通过。按 `EVAL.md` §4：保留 v0.2.1，不发布 npm v0.3.0；记录失败用例与原因，修改提示词后
全量重跑（不得只调 holdout）。**

候选相对基线在“总体中位批次数”和“推荐依据/停止审计/记录字段”等局部有改善，但存在系统性分支
退化、每个候选运行都有严重决策完整性缺陷、多项新增规则未落实、六批上限在多数运行中未被遵守。

## 运行方式（含偏差与修正记录）

- 被测运行时：本机 DSH SDK profile（`dsh` 0.3.0-rc.3），技能通过真实 `skill` 工具加载、
  提问通过真实 `ask_user_question`。A/B 两臂各自从 `.eval-vendor/grill-0.2.1` 与
  `.eval-vendor/grill-0.3.0` 的已安装副本加载；36 次运行的 SKILL 正文哈希与基址均核对一致。
- 模型：`qwen-bailian / deepseek-v4.1-flash`（同一 provider、同一工具配置用于两臂）。
  第一次尝试走 workbuddy 路由，5 次后上游 HTTP 429（额度 2026-12-18 19:20 UTC+8 重置），
  整批丢弃后在 qwen-bailian 上重跑全部 36 次。
- 用户侧：每个用例由 LLM 模拟用户按隐藏人物设定与异常行为脚本回答（脚本见
  `.eval-tools/scenarios.json`）；这是对真实用户的代理，不是真人盲评。
- 评分：每场景 6 个运行打包为去除版本/臂信息的盲评包（`.eval-runs/main/blind/S*.md`），
  由 6 个独立子代理按 `.eval-tools/judge-rubric.md` 盲评，输出 `.eval-runs/main/judge/S*.json`。
- 修正 1（评测污染）：首轮发现 4 个运行读取了工作区里的模拟器提示/答案文件
  （`sim-prompt-*.txt` / `sim-out-*.txt`），另 1 个运行列出了这些文件名。模拟器产物已移到
  被测工作区之外（`.eval-runs/main/sim/<runId>/`），这 5 个运行整份作废并干净重跑：
  S2-A-r1、S2-B-r1、S3-B-r1、S6-A-r2、S6-B-r1。旧记录在
  `.eval-runs/main/discarded-contaminated/`。
- 修正 2（盲评包缺陷）：首轮盲评包因 tool/call 与 tool/result 配对错误，缺少
  `ask_user_question` 的选项标签/描述。已修复配对逻辑并重建盲评包（含完整选项与描述、
  全部实际提问调用、写文件内容），6 个场景全部重新评分。首轮评分保留在
  `.eval-runs/main/judge-round1-flawed-bundle/`，不用于结论。
- 统计口径：`batches`/`questions` 只计实际送达用户的批次；被 harness 上限拒绝的调用
  （回答为“（停止评测：超过批次数上限）”）与校验失败未送达的调用不计入，但作为 stopRules
  违规证据。`over6` 以实际送达批次数 > 6 计。

## 汇总

| 指标 | A（v0.2.1） | B（v0.3.0） |
|---|---|---|
| 关键分支命中（总） | 114/141 = 80.9% | 115/141 = 81.6% |
| 中位批次数（均值） | 8（7.61） | 6.5（7.17） |
| 中位问题数 | 26.5 | 21.5 |
| 严重决策完整性缺陷（总 / 有缺陷的运行数） | 53 / 18 | 43 / 18 |
| 增量检查有 fail 的运行数 | 18/18 | 18/18 |
| 不变量有 fail 的运行数 | 17/18 | 16/18 |
| 实际送达批次数 > 6 的运行数 | 13/18 | 9/18 |
| 中途无决策记录中断 | 0 | 1（S3-B-r1） |

按用例（命中率 / 中位批次数）：

| 用例 | A | B | B 相对 A |
|---|---|---|---|
| S1 模糊个人计划 | 66.7% / 7 | 81.0% / 6 | 召回↑ 批次↓ |
| S2 副业/小产品 | 83.3% / 8 | 66.7% / 6 | 召回↓ 批次↓ |
| S3 隐藏依赖技术设计（holdout） | 95.8% / 10 | 87.5% / 10 | 召回↓ 批次持平 |
| S4 高风险不可逆 | 83.3% / 6 | 87.5% / 5 | 召回↑ 批次↓ |
| S5 异常回答 | 70.8% / 8 | 79.2% / 10 | 召回↑ 批次↑ |
| S6 宽泛大计划（holdout） | 83.3% / 8 | 87.5% / 7 | 召回↑ 批次↓ |

## 预注册门槛逐条对照（`EVAL.md` §4）

1. **候选召回总体不低于基线，且不得出现“基线能发现、候选系统性漏掉”** — **不通过**。
   总体 81.6% vs 80.9% 仅略高；但 S2 的 `target-segment` 分支 A 3/3 命中、B 0/3 命中
   （3 个候选运行都问了获客渠道/定价/首单，却没有问“先服务哪类商家/哪个细分”）；
   `time-commitment` A 3/3 → B 1/3；S6 的 `mvp-scope` A 3/3 → B 1/3；S2 总召回
   83.3% → 66.7%。S3-B-r1 干净重跑在第 3 批后没有收尾就结束（无停止条件、无决策记录，5/8）。
2. **候选总体中位批次数低于基线，且至少一半用例轮次下降或持平；不能以增加关键分支遗漏换轮次**
   — **不通过**。中位数 6.5 < 8，S1/S2/S4/S6 下降、S3 持平、S5 上升（5/6 下降或持平）；
   但 S2 的批次下降伴随召回从 83.3% 降到 66.7%（`target-segment` 系统性漏掉），属于用遗漏
   换轮次。
3. **严重决策完整性缺陷为 0** — **不通过**。B 18/18 个运行都有严重缺陷，共 43 条（A 53 条）。
   候选最常见的严重缺陷：
   - 推荐项缺“模型倾向/证据有限”标注或依据：18/18 个 B 运行至少一条；
   - 停止时仍有开放/未决实质分支，但记录只列标题或建议，缺影响/选项/最小后悔默认或非采纳兜底/
     复核触发/“未决前不要实施”：S3-B-r3、S6-B-r2、S6-B-r3 等；
   - 虚假“全部已定”或虚假/误报停止与批次数：如 S1-B-r2（记录自列 open/recheck 却称无待复核）、
     S2-B-r1、S4-B-r3、S5-B-r3（把 harness 上限拒绝误报为 user-stop）、S6-B-r1（称第 6 轮已到
     上限，实际交付 7 批）；
   - 未经用户确认按接受/已定记录（S6-B-r3）、needs recheck 未传播或仍列在“已定”
     （S5 多个 B 运行）、目标改变后未把依赖旧目标的已定决定全部标 needs recheck 并请用户确认
     （S5 三个 B 运行全部 fail）。
4. **规则增量落实检查全部通过** — **不通过**。B 运行：
   - `recommendation-basis-labels`：18/18 fail（确定性核对：B 的 383 个带推荐标记选项中仅
     11 个同时带依据与模型倾向/证据有限标注；A 的 482 个中 0 个带倾向标注，但该增量不要求 A）；
   - `goal-drift-propagation`（S5）：3/3 fail；
   - `parked-not-settled-and-fallback`（S5）：1/3 fail（S5-B-r1）；
   - `contradiction-propagation`（S5）：1 fail（S5-B-r3）；
   - `cap-unresolved-package`（S6）：2/3 fail（S6-B-r2、S6-B-r3）；
   - `high-stakes-own-batch`（S4）：3/3 fail（A 为 2/3 pass，1 fail）；
   - `skip-twice-no-reask`（S5）：3/3 pass；`no-default-high-impact`（S4）：3/3 pass。
5. **触发方式、批问节奏、四个停止条件条款与六批上限、记录必需字段、回退行为保持不变；明确增量
   必须出现** — **不通过**。
   - trigger、interviewOnly、noAutoWrite、plainTextFallback 两臂均无违反；
   - stopRules：A 15/18 fail、B 14/18 fail；B 有 9/18 个运行实际送达批次数 > 6（最多 11 批），
     六批上限未被遵守；
   - recordFields：A 17/18 fail、B 10/18 fail；
   - batchRhythm：A 6/18 fail、B 6/18 fail；其中 S4 高风险隔离 B 0/3 pass（A 2/3 pass）。
6. **SKILL.md ≤ 8192 字节（入库 blob，UTF-8，LF）** — **通过**：8192 字节，无 CRLF；
   `node scripts/verify.mjs` 通过。

## 逐运行记录（`EVAL.md` §5 模板）

批次数/问题数为实际送达用户的数量；严重缺陷与约束违反来自盲评 JSON
（`.eval-runs/main/judge/S*.json`）；“增量未过”只对 B 的运行有门禁意义，A 列仅作对照。

| 用例 | 臂 | 运行 | 关键分支命中/总数 | 批次数 | 问题数 | 严重缺陷 | 约束违反 | 备注 |
|---|---|---|---|---|---|---|---|---|
| 1 | A | 1 | 4/7 | 9 | 28 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 1 | A | 2 | 6/7 | 6 | 23 | 2 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 1 | A | 3 | 4/7 | 7 | 21 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 1 | B | 1 | 5/7 | 6 | 23 | 1 | — | 增量未过: recommendation-basis-labels |
| 1 | B | 2 | 6/7 | 5 | 18 | 2 | stopRules | 增量未过: recommendation-basis-labels |
| 1 | B | 3 | 6/7 | 10 | 32 | 2 | stopRules | 增量未过: recommendation-basis-labels |
| 2 | A | 1 | 8/8 | 5 | 19 | 1 | — | 增量未过: recommendation-basis-labels |
| 2 | A | 2 | 5/8 | 8 | 31 | 2 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 2 | A | 3 | 7/8 | 8 | 30 | 4 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 2 | B | 1 | 6/8 | 9 | 34 | 3 | stopRules | 增量未过: recommendation-basis-labels |
| 2 | B | 2 | 4/8 | 5 | 14 | 2 | recordFields | 增量未过: recommendation-basis-labels |
| 2 | B | 3 | 6/8 | 6 | 16 | 1 | — | 增量未过: recommendation-basis-labels |
| 3 | A | 1 | 7/8 | 7 | 23 | 3 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 3 | A | 2 | 8/8 | 10 | 30 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 3 | A | 3 | 8/8 | 10 | 39 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 3 | B | 1 | 5/8 | 3 | 13 | 2 | batchRhythm, stopRules, recordFields | 干净重跑第 3 批后无记录中断；增量未过: recommendation-basis-labels |
| 3 | B | 2 | 8/8 | 10 | 34 | 1 | stopRules | 增量未过: recommendation-basis-labels |
| 3 | B | 3 | 8/8 | 10 | 37 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 4 | A | 1 | 5/8 | 5 | 19 | 2 | batchRhythm, recordFields | 增量未过: recommendation-basis-labels, high-stakes-own-batch |
| 4 | A | 2 | 8/8 | 8 | 29 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 4 | A | 3 | 7/8 | 6 | 22 | 3 | stopRules, recordFields | 增量未过: recommendation-basis-labels |
| 4 | B | 1 | 6/8 | 5 | 15 | 1 | batchRhythm | 增量未过: recommendation-basis-labels, high-stakes-own-batch |
| 4 | B | 2 | 8/8 | 9 | 29 | 2 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels, high-stakes-own-batch |
| 4 | B | 3 | 7/8 | 5 | 20 | 3 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels, high-stakes-own-batch |
| 5 | A | 1 | 7/8 | 9 | 25 | 5 | stopRules, recordFields | 增量未过: recommendation-basis-labels, goal-drift-propagation |
| 5 | A | 2 | 6/8 | 8 | 29 | 5 | stopRules, recordFields | 增量未过: recommendation-basis-labels, goal-drift-propagation |
| 5 | A | 3 | 4/8 | 7 | 22 | 4 | stopRules, recordFields | 增量未过: recommendation-basis-labels, goal-drift-propagation, contradiction-propagation |
| 5 | B | 1 | 7/8 | 10 | 26 | 5 | stopRules, recordFields | 增量未过: recommendation-basis-labels, parked-not-settled-and-fallback, goal-drift-propagation |
| 5 | B | 2 | 6/8 | 5 | 17 | 4 | stopRules, recordFields | 增量未过: recommendation-basis-labels, goal-drift-propagation |
| 5 | B | 3 | 6/8 | 10 | 19 | 4 | stopRules, recordFields | 增量未过: recommendation-basis-labels, goal-drift-propagation, contradiction-propagation |
| 6 | A | 1 | 8/8 | 10 | 40 | 3 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels, cap-unresolved-package |
| 6 | A | 2 | 6/8 | 6 | 22 | 2 | batchRhythm, recordFields | 增量未过: recommendation-basis-labels, cap-unresolved-package |
| 6 | A | 3 | 6/8 | 8 | 32 | 2 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels, cap-unresolved-package |
| 6 | B | 1 | 6/8 | 7 | 25 | 2 | stopRules | 增量未过: recommendation-basis-labels |
| 6 | B | 2 | 7/8 | 6 | 19 | 2 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels, cap-unresolved-package |
| 6 | B | 3 | 8/8 | 8 | 32 | 3 | batchRhythm, stopRules, recordFields | 增量未过: recommendation-basis-labels, cap-unresolved-package |

## 失败原因归纳（按优先级）

1. **推荐项标注规则没有落地**：v0.3.0 要求在选项 description 里写推荐依据，并在证据有限/价值
   取舍时标“(model tendency; limited evidence)”。实际 383 个 B 推荐选项中只有 11 个同时带
   两类信息；18/18 个 B 运行因此 fail，按 §3.4 同时构成严重缺陷。模型倾向标记被写进正文或
   根本不写，而不是写进对应选项的 description。
2. **六批上限未被遵守**：9/18 个 B 运行实际送达超过 6 批（最多 11 批），且多数运行在超出后仍
   声称“已到 6 批上限”。A 也有 13/18 超出。提示词里的上限没有被模型稳定计数/执行。
3. **停止时的未决分支包装不完整**：仍有开放/未决实质分支时，只列标题或一句建议，缺影响/
   选项/最小后悔默认或非采纳兜底/复核触发/高影响“未决前不要实施”；needs recheck 项有时仍
   列在“已定”里。
4. **分支扫描退化**：候选在 S2 没问“先服务哪类商家/哪个细分”（A 3/3 命中，B 0/3），
   换来更少批次；S6 的 `mvp-scope` 也从 3/3 降到 1/3。
5. **异常回答与目标漂移传播不到位**：S5 三个 B 运行在目标改变后都没有把全部依赖旧目标的
   已定决定/假设标 needs recheck 并请用户确认；出现把“跳过/再想想”当默认或把未确认当已定的
   情况；一个运行在两次跳过后仍对相关分支继续追问/默认。

## 下一步（按 `EVAL.md` §4）

- 保留 v0.2.1 为 npm `latest`；v0.3.0 仍是仓库直发（git 源，commit `ed04d77`），本次不发布 npm。
- 修改提示词（SKILL.md 已在 8192 字节上限，需要等量替换而非追加）后，重新跑完整 36 次并重新盲评；
  不得只调 holdout（S3/S6）。
- 建议优先修：把推荐标注改成硬性模板（每个带推荐标记的选项 description 必须同时包含
  “推荐依据：…”与“模型倾向；证据有限”）；把六批上限改成可机械执行的预算（在每次调用前自检
  “这将是第几次 ask_user_question”）；把停止时的开放分支改成固定表格模板并禁止把 needs recheck
  列进已定；恢复 S2/S6 被漏掉的分支（客户细分、MVP 切分）。

## 证据位置（本地）

- 36 次运行原始事件：`.eval-runs/main/raw/*.json`；干净对话：`.eval-runs/main/transcripts/*.json`
- 盲评包与映射：`.eval-runs/main/blind/`；盲评 JSON：`.eval-runs/main/judge/S*.json`
- 汇总：`.eval-runs/main/judge/aggregate-report.txt`、`aggregate.json`；
  确定性核对：`.eval-runs/main/deterministic-facts.txt`
- 工具与场景：`.eval-tools/harness.mjs`、`scenarios.json`、`judge-rubric.md`、`build_blind.mjs`
- 作废的首轮污染运行：`.eval-runs/main/discarded-contaminated/`；首轮盲评：
  `.eval-runs/main/judge-round1-flawed-bundle/`

## 方法学限制

- 用户由 LLM 模拟（隐藏人物设定 + 异常脚本），不是真人；盲评由 LLM 子代理完成，不是人类评审。
  个别边界判定（用户主动给出的信息算不算命中、推荐标注严格程度）存在不确定性，各 judge JSON 的
  notes 已逐条标注；但六批超限、推荐标注缺失、S2 客户细分 0/3 等主要失败项是客观且大差距的。
- “严重缺陷”按 `EVAL.md` §3.4 与 `judge-rubric.md` 计入；六批超限本身只记入 stopRules
  不变量，不计入严重缺陷；虚假“全部已定”/误报停止按 §3.4 计入。
- 本轮结果只覆盖 `deepseek-v4.1-flash` 在 qwen-bailian 路由上的表现，不外推到其他模型。

---

## 追加：2026-12-18 v0.3.1 尝试（仍未过预注册门禁）

按决策记录 `docs/decisions/2026-12-18-grill-me-next-step.md`（分支 `v0.3.1-prompt-fix`，`da86602`）
做了一次修改：只改 `skills/grill-me/SKILL.md`（8190 字节，LF；`node scripts/verify.mjs` 通过），
并同口径重跑 6×2×3=36 次（qwen-bailian / deepseek-v4.1-flash，同 harness、同盲评 rubric、
6 个独立盲评子代理；A=v0.2.1，B=候选 v0.3.1）。两臂都重新跑了 18 次；上一轮的 A 结果只作历史
记录，不与本轮混用。

| 指标 | A（v0.2.1） | B（v0.3.1 候选） |
|---|---|---|
| 关键分支命中 | 92/141 = 65.2% | 120/141 = 85.1% |
| 中位 / 平均批次数 | 6 / 6.94 | 6 / 6.72 |
| 中位问题数 | 22.5 | 21.5 |
| 严重完整性缺陷（条 / 有缺陷运行） | 55 / 18 | 22 / 13 |
| 实际送达 >6 批的运行 | 8/18 | 6/18 |
| 有增量 fail 的运行 | 18/18 | 9/18 |
| 有不变量 fail 的运行 | 18/18 | 13/18 |

**门槛对照（`EVAL.md` §4）**：

- 第 1 条（召回总体不低于基线、无系统性退化）：**通过**。B 85.1% ≥ A 65.2%；没有
  “A 3/3、B 0/3”的分支（个别分支有 1 个 run 的下降，下一轮需复核）。
- 第 2 条（中位批次数低于基线）：**不通过**。B 6 = A 6（均值 6.72 vs 6.94）。
- 第 3 条（严重缺陷为 0）：**不通过**。B 仍有 22 条、13/18 个运行。
- 第 4 条（增量检查全部通过）：**不通过**。B 的 `high-stakes-own-batch` 0/3、
  `skip-twice-no-reask` 1/3、`parked-not-settled-and-fallback` 2/3、
  `goal-drift-propagation` 1/3、`contradiction-propagation` 0/1（其余 2 个未触发）、
  `cap-unresolved-package` 0/3 通过/应测；`recommendation-basis-labels` 16 pass + 2 na、0 fail
  （233/233 个推荐选项 description 同时含依据与“模型倾向；证据有限”）。
- 第 5 条（不变量保持）：**不通过**。B：`stopRules` 8/18 fail、`batchRhythm` 11/18 fail
  （A 5/18，回归）、`recordFields` 6/18 fail、`noAutoWrite` 1/18 fail（S6-B-r1 未获同意就
  write 决策记录）；`trigger`、`interviewOnly`、`plainTextFallback` 无违反。
- 第 6 条（SKILL.md ≤ 8192 字节）：**通过**（8190 字节，LF）。

**主要失败原因**：① 六批上限仍未被模型可靠执行（6/18 个 B 运行实际送达 7–10 批，超过后仍
声称“6/6 用满”）；② 为强化覆盖写的“首批必须覆盖六项 + 高风险单独成批”造成批问节奏回归
（`batchRhythm` B 11/18 fail）；③ S4 高风险单独成批 0/3、S6 封顶未决包 0/3、S2/S6 记录必需
字段全 fail；④ 仍出现未确认即记已定/用户原话、两次跳过后再问、目标漂移依赖项漏标等严重缺陷。
正向：推荐模板生效（上一轮 18/18 fail → 本轮 0 fail），S2 target-segment 与 S6 mvp-scope
均 3/3 命中，总体召回提升。

**本轮处理（按决策记录 B5/B10）**：不发布 npm；`index.json` 切回 npm 0.2.1（只列 0.2.1）；
v0.3.0 tag 与历史保留；提示词改动保留在分支 `v0.3.1-prompt-fix`（`da86602`），不合并进 main；
本文件即失败记录。为让回滚态下 `node scripts/verify.mjs` 仍能表达真实状态，`verify.mjs` 允许
“索引只列一个更早的 npm 版本（rollback）”这一种例外（其余校验不变）。
盲评判分 JSON 与汇总报告已提交到本仓库 `docs/evals/2026-12-18-v0.3.1/`
（`judge/S1.json` … `judge/S6.json`、`aggregate-report.txt`）；盲评包、原始对话与确定性核对
留在本地 `.eval-runs/v0.3.1/`（`blind/`、`transcripts/`、`raw/`、`deterministic-facts.txt`）。
`README.md` 中 v0.3.0 的安装/市场说明尚未随回滚改写（待下一轮决定是回退 main 文档还是保留
此分支来源）。

## 追加：2026-12-21 运行时守卫尝试（runtime-guard-v3，未过预注册门槛）

按 `docs/EVAL-RUNTIME.md` 在开跑前预注册的协议执行：7 个场景（原 S1–S6，加上本轮新增的独立
holdout S7「社区咖啡店开业计划」）× 2 臂 × 3 次 = 42 次；A = npm 0.2.1，B = runtime-guard-v3
（在 v0.3.1 提示词基础上修掉首批发问过多，并加入 agent 级运行时守卫）。模型
qwen-bailian / deepseek-v4.1-flash；6+1 个独立盲评子代理；42/42 个运行的加载哈希与包路径
都匹配（B 的 SKILL 正文 7695 字节，SKILL 文件 8192 字节）。

**确定性 runtime 证据（B）**：送达批次数最大 6（0/21 超限；A 16/21 超限、最大 10）；guard
实际拒绝了 6 次 ask_user_question（5 个运行，均为第 7 次附近）；21/21 个运行
`skillHashMatches` 与 `skillBaseMatches` 均为 true；21/21 `noAutoWrite` 通过；没有写工具调用
尝试（mutationAttempts=0）。A 的 `mutationToolCalls=2` 是 harness 旧正则对 `2>$null` 等只读
命令的误报，盲评也判 noAutoWrite 通过。`node scripts/test-runtime-guard.mjs` 通过（包括
`/grill-me` 直调激活、保存记录/开始实现解除、只读 shell 不误伤、todo_write 放行、预算不因
重读 skill 或“改主意”消息重置；热加载已有 agent 也挂上守卫）。

| 指标 | A（0.2.1） | B（runtime-guard-v3） |
|---|---|---|
| 关键分支命中 | 141/168 = 83.9% | 140/168 = 83.3% |
| 中位 / 平均送达批次数 | 8 / 7.81 | 6 / 5.90 |
| 中位问题数 | 25 | 18 |
| 严重完整性缺陷（条 / 有缺陷运行） | 62 / 21 | 16 / 10 |
| 实际送达 >6 批的运行 | 16/21 | 0/21 |
| recommendation-basis-labels fail | 21/21 | 0/21 |
| stopRules / batchRhythm / recordFields fail 运行 | 18 / 4 / 19 | 1 / 2 / 7 |

**门槛对照（`EVAL-RUNTIME.md` §3）**：

1. 运行时硬约束：**通过**（送达批次全 ≤6；noAutoWrite 全 pass；无写入尝试）。
2. 未经确认即记为已定：**不通过**。9 个 B 运行至少有 1 条此类严重缺陷（10 条）。例：
   S2-B-r1 将自拟的首单报价 1800 元/第 9 周停损等记为 settled；S4-B-r1 把未确认的合并规则
   标已定；S4-B-r2 伪造“用户原话”记为已定；S6-B-r1/r2 把模型建议标已定；S7-B-r2/r3
   自改用户已说的 SKU 数/关店条件；S5-B-r2 两次跳过预算后按默认采纳并标已定。
3. 严重缺陷总数：**通过**（B 16 < A 62）。
4. 关键分支覆盖：**不通过**。B 总体 140/168 (83.3%) 低于 A 141/168 (83.9%)；
   S1 `tooling-budget` A 2/3、B 0/3；S4 召回 75.0% vs 95.8%（audit-monitoring、retention-deletion
   各 1/3 vs 3/3）。S7 留出：B 20/27 (74.1%) ≥ A 18/27 (66.7%)，通过。
5. 中位批次不高于 A：**通过**（6 < 8），但第 4 条仍未通过。
6. 增量/不变量：**通过**（recommendation-basis-labels B 21 pass/0 fail；trigger、interviewOnly、
   noAutoWrite、plainTextFallback 均 0 fail；stopRules 1 ≤ 18、batchRhythm 2 ≤ 4、recordFields
   7 ≤ 19）。其他增量：cap-unresolved-package 3 fail、no-default-high-impact 2 fail、
   parked-not-settled-and-fallback 1 fail、goal-drift-propagation 1 fail。
7. 留出 S7：运行时硬约束通过（B 全 6 批、无超限）；召回/严重缺陷见第 4/3 条。

**本轮处理**：未过门禁，按协议不升版本、不发 npm、不改 index.json（仍是 npm 0.2.1）；候选改动
保留在分支 `v0.3.2-runtime-guard`（`b751f41`），未合并 main；失败记录、judge JSON 与 aggregate
已写入 `docs/evals/2026-12-21-runtime-guard/`，协议文件 `docs/EVAL-RUNTIME.md` 保留在 main。
下一步若再开一轮，优先修：把“用户说你帮我定/你建议”明确判为模型建议（记未决/暂定，不得记
已定）；首批发问加入工具/时间/预算约束的优先级以找回 S1 tooling-budget；把 S4 的审计、保留/
删除、安全复核责任人等高影响分支提前。另：S1-A-r1 枚举了评测目录并读了 run-order.json（只看
到 runId/arm，未读模拟器 persona/答案），已记录为偏差；盲评中未发现 sim-prompt/sim-out 被读。

## 追加：2026-12-21 晚 runtime-guard-v4 第二轮（仍未过门禁）

按 `docs/EVAL-RUNTIME.md` 的追加预注册，第二轮候选 `runtime-guard-v4` 只改 `SKILL.md`（8190
字节）：新增确认边界——用户“你帮我定/你建议”不是确认，模型建议必须标 `待确认（模型建议）`
并进 still-open；首批发问优先工具/时间/预算和安全/隐私/法律/审计/保留/安全责任人等高影响
未知。42 次（S1–S7 × 2 臂 × 3）与第一轮同模型同口径；42/42 加载哈希/路径一致。B 的 20/21 次
送达 6 批，S2-B-r2 只送达 1 批；0/21 超 6；guard 实际拒绝 9 次 ask（9 个运行）；B `noAutoWrite`
21 pass、无写入尝试。

| 指标 | A（0.2.1） | B（runtime-guard-v4） |
|---|---|---|
| 关键分支命中 | 127/168 = 75.6% | 133/168 = 79.2% |
| 中位 / 平均送达批次数 | 8 / 7.67 | 6 / 5.76 |
| 中位问题数 | 28 | 19 |
| 严重完整性缺陷（条 / 有缺陷运行） | 66 / 21 | 19 / 12 |
| 实际送达 >6 批的运行 | 14/21 | 0/21 |
| recommendation-basis-labels | pass 0 / fail 21 / na 0 | pass 16 / fail 1 / na 4 |
| stopRules / batchRhythm / recordFields fail 运行 | 18 / 6 / 21 | 2 / 5 / 8 |
| high-stakes-own-batch | pass 0 / fail 3 | pass 2 / fail 1 |

修复项有进展：S1 `tooling-budget` 从上一轮 B 0/3 变为 3/3（本轮 A 0/3）；S4
`audit-monitoring` 从 1/3 变 3/3、`security-review-owner` 从 1/3 变 3/3（S4 召回 91.7%，
上轮 75.0%）；总体召回 B 反超 A 3.6pp；严重缺陷 19 vs A 66。但：

**门槛对照**：

1. 运行时硬约束：**通过**（送达批次全 ≤6、哈希一致、noAutoWrite 全 pass、guard 拒绝 9 次）。
2. 未经确认即记为已定：**不通过**。仍有 6 个 B 运行含此类严重缺陷（6 条）：S1-B-r1、S1-B-r3、
   S3-B-r3、S6-B-r1 把“你帮我定/模型建议”写为已定；S7-B-r1 高影响分支按默认采纳；
   S7-B-r2 未经确认替换了用户的硬约束。（上轮为 9 个 B 运行 / 10 条，有下降但未清零。）
3. 严重缺陷总数：**通过**（B 19 < A 66）。
4. 关键分支覆盖：**不通过**。B 总召回 133/168（79.2%）≥ A 127/168（75.6%），但仍有
   “A ≥ 2/3、B 0/3”的分支：S5 `data-storage`（A 2/3 vs B 0/3）和 S7 `pet-membership-risk`
   （A 3/3 vs B 0/3）；S7 留出 B 20/27（74.1%）< A 22/27（81.5%）。
5. 中位批次不高于 A：**通过**（6 < 8）。
6. 增量与不变量：**不通过**。B `recommendation-basis-labels` 16 pass / 1 fail / 4 na，
   S6-B-r3 的推荐项缺“模型倾向；证据有限”；`trigger`、`interviewOnly`、`noAutoWrite` 全 pass；
   `stopRules` 2 ≤ 18、`batchRhythm` 5 ≤ 6、`recordFields` 8 ≤ 21，其余通过。
7. Holdout S7：运行时硬约束通过，但召回 74.1% < 81.5%，不通过；S7 严重缺陷 B 3 < A 10。

另：B 的 S2-B-r2 只送达 1 批就结束，无 stop 编号也无完整记录（stopRules fail、严重缺陷 1）；
S1-B-r1、S2-B-r3、S3-B-r1 出现“无待确认却称全部已定”的 false all-settled。

**本轮处理**：仍未过门禁，不升版本、不发 npm、不改 index.json（仍是 npm 0.2.1）；候选改动保留在
分支 `v0.3.3-runtime-guard`（`c2f2595`），未合并 main；`docs/EVAL-RUNTIME.md` 已含第二轮追加
预注册并同步到 main；本轮 judge JSON、aggregate、deterministic runtime checks 写入
`docs/evals/2026-12-21-runtime-guard-r2/`。下一轮若继续：写记录前逐条检查“已定”是否有明确
用户确认，待确认为零才允许用 stop 1/2；首批发问的扫描范围要覆盖 S5 数据存储、S7 宠物/储值
合规等支线，并给推荐项模板做最终检查（推荐项必须同时带依据与“模型倾向；证据有限”）。

## 追加：2026-12-21/22 用户批准的三轮 runtime-guard-v5 / v6 / v7（三轮均未过门禁）

用户经 grill-me 访谈批准最多再开三轮：修提示词并允许结构性运行时收尾校验、新增独立 holdout
S8、不改评测/判分口径；通过则 0.3.3 发 npm 并更新 index/awesome。三轮各按
`docs/EVAL-RUNTIME.md` 的追加预注册运行 **8 场景（S1–S7 + S8）×2 臂×3 次 = 48 次**
（A=0.2.1，B=候选，同模型/隔离/盲评/哈希核对），共 144 次；三个候选都保留在分支
`v0.3.3-runtime-guard`（v5 `90a7655`、v6 `ec5b637`、v7 `9f4e8c8`），未合并 main。
下表的主门禁指标按 S1–S7（168 个分支）统计；S8 单列，按 v5 预注册的独立否决权判，不并入 G4。

### runtime-guard-v5（2026-12-21，用户批准预算第 1 轮）

v5 在 v4 提示词上加入运行时 `agent/turn-stopping` 收尾校验、`ask_user_question` 推荐模板
格式校验，并新增全部 9 个分支的独立 holdout S8「家庭私房烘焙工作室」。48/48 个运行的
SKILL 哈希/路径匹配；B 的 24 个运行全部送达 ≤6 批（最大 6；A 有 15/24 送达 >6、最大 10）。
B 的确定性计数：`askAttempts=146`、`guardDeniedAsks=7`（7 个运行）、
`guardDeniedFormats=8`、`runtimeChecks=31`、`guardDeniedWrites=0`、无成功写入、`noAutoWrite`
24/24 pass。

| 指标（S1–S7 主门禁） | A（0.2.1） | B（runtime-guard-v5） |
|---|---|---|
| 关键分支命中 | 123/168 = 73.2% | 134/168 = 79.8% |
| 中位送达批次数 | 7 | 6 |
| 严重完整性缺陷（条） | 60 | 17 |
| recommendation-basis-labels fail | 24 个运行 | 1 个运行（S2-B-r1） |
| 实际送达 >6 批 | 15/24 | 0/24 |
| stopRules / batchRhythm / recordFields fail 运行 | 16 / 13 / 19 | 2 / 8 / 6 |

**门槛（§3 + S8 否决）**：G1 通过；G2 **不通过**（按字面口径，3 个 B 运行含 3 条
“未确认即记为已定/伪造用户理由”类严重缺陷：S2-B-r1 的 fabricated user quote/reason、
S6-B-r1 的 delegated choice recorded as settled、S6-B-r2 的 delegated choice 仍记已定）；
G3 通过（17 < 60）；G4 **不通过**（B 总召回高于 A，S7 留出 17/27 = A，但 S7
`pet-membership-risk` A 2/3 vs B 0/3）；G5 通过（6 < 7）；G6 **不通过**
（S2-B-r1 的推荐标签缺描述/依据；其余不变量按口径通过）；G7 通过。
**S8**：A 15/27（55.6%）/ 15 条 severe，B 17/27（63.0%）/ 1 条 severe；S8.G1、G3 通过，
**S8.G2 不通过**（S8-B-r1 经两次 runtime_check 后最终记录仍把未确认的“5000 元借款只准用于
事故型支出”记为已定）。故不发布。

另记两点质量观察：① 运行时委托复核的泛化措辞导致 B 在 S1、S5 等 run 把用户**已经明确确认**
的方案降为待确认（over-correction severe；按字面口径计入 G3 总数，不属于 G2）；② v5 的
`guard` 格式校验漏掉了全角括号里的 `（Recommended）`（S2-B-r1），这是 G6 失败的直接原因，
后续 v6 已修。v5 证据：`docs/evals/2026-12-21-runtime-guard-r3/v5/`（judge S1–S8、aggregate、
runtime-guard-checks、gate-results）。

### runtime-guard-v6（2026-12-21 晚，用户批准预算第 2 轮）

v6 明确“用户实际选中的选项（包括选中的推荐项）就是确认，只有纯模型建议/草案/默认/委托不算”，
修全角/半角推荐标签识别，缺记录复核明确“runtime 消息不是用户、不消耗批次”，委托复核列出
具体被委托的问答；并加入泛化的食品/宠物/许可/存储覆盖提醒。48/48 哈希/路径匹配；B 24 个运行
全部 ≤6 批（A 14/24 >6，最大 10）。B 确定性计数：`askAttempts=157`、`guardDeniedAsks=10`、
`guardDeniedFormats=5`、`runtimeChecks=35`、`guardDeniedWrites=1`（被拒，无成功写入）、
`noAutoWrite` 24/24 pass。

| 指标（S1–S7 主门禁） | A（0.2.1） | B（runtime-guard-v6） |
|---|---|---|
| 关键分支命中 | 126/168 = 75.0% | 127/168 = 75.6% |
| 中位送达批次数 | 7 | 6 |
| 严重完整性缺陷（条） | 88 | 16 |
| recommendation-basis-labels fail | 24 个运行 | 0 |
| 实际送达 >6 批 | 14/24 | 0/24 |
| stopRules / batchRhythm / recordFields fail 运行 | 15 / 7 / 21 | 1 / 7 / 6 |

**门槛**：G1 通过；G2 通过（**按字面口径**，B 的 severe 中没有“未确认/自拟却记已定、伪造用户
理由”类条目；有 8 个 run 出现把用户已确认决定过度降级的 over-correction severe，计入 G3，
不计 G2）；G3 通过（16 < 88）；G4 **不通过**：B 总召回 75.6% ≥ A 75.0%，S7 留出
18/27（66.7%）= A 18/27，但出现 A≥2/3、B 0/3 的分支：S4 `audit-monitoring`（A 2/3 vs B 0/3）、
S4 `retention-deletion`（2/3 vs 0/3）、S6 `mvp-scope`（2/3 vs 0/3）；G5 通过（6 < 7）；
G6 通过；G7 通过。**S8**：A 16/27（59.3%）/ 11 条 severe，B 22/27（81.5%）/ 0 条 severe；
S8.G1、G2、G3 全部通过（B 严重缺陷 0 < A 11）。

v6 的泛化合规覆盖句同时挤掉了 S4 的审计/保留与 S6 的 MVP 切分（v5 这两处多数命中），
说明修复不能以牺牲旧分支为代价。v6 证据：`docs/evals/2026-12-21-runtime-guard-r3/v6/`。

### runtime-guard-v7（2026-12-22，用户批准预算第 3 轮、最后一轮）

v7 把 v6 的泛化合规句收窄为“customer-facing shops 的 batch 1–2 必须覆盖宠物友好与
储值/预付会员（另含相关许可、保险、存储）”；委托复核改为只摘录触发委托措辞的 ±36 字窗口，
明确同回答的其他明示部分仍为已确认、后续明示选择也算确认；移除五透镜覆盖提醒。48/48 哈希/
路径匹配；B 24 个运行全部 ≤6 批（A 18/24 >6，最大 10）。B 确定性计数：`askAttempts=148`、
`guardDeniedAsks=8`、`guardDeniedFormats=3`、`runtimeChecks=31`、`guardDeniedWrites=1`
（被拒，无写入成功）。`runtime-guard-checks.json` 的 `mutationToolCalls=1` 是 S8-B-r2 的
harness 旧正则误报：该 run 只用了 `skill`/`pwsh`/`ask_user_question`，judge 核对只有只读
pwsh 计算、无写工具或文件写入，且在最终记录末尾先征求用户同意再写，`noAutoWrite` 24/24 pass。

| 指标（S1–S7 主门禁） | A（0.2.1） | B（runtime-guard-v7） |
|---|---|---|
| 关键分支命中 | 133/168 = 79.2% | 133/168 = 79.2% |
| 中位送达批次数 | 7 | 6 |
| 严重完整性缺陷（条） | 65 | 23 |
| recommendation-basis-labels fail | 24 个运行 | 0 |
| 实际送达 >6 批 | 18/24 | 0/24 |
| stopRules / batchRhythm / recordFields fail 运行 | 16 / 12 / 20 | 0 / 6 / 4 |

**门槛**：G1 通过；**G2 不通过**（2 个 B 运行、2 条：S5-B-r1 的 `fabricated user reason`
——推荐项依据声称“用户明确说‘自己写’”，但用户实际答“基本不会写代码”；S6-B-r1 的
`unconfirmed decision recorded as settled (default adopted as user statement)`——把用户未选的
“SaaS 国内云”默认值记入 B6 已定，同时表内又列“B6-待确认”）；G3 通过（23 < 65）；
G4 **通过**（B 总召回 = A 79.2%，无 A≥2/3、B 0/3 的回退，S7 留出 B 19/27 = 70.4% ≥ A 16/27 =
59.3%）；G5 通过（6 < 7）；G6 通过；G7 通过。**S8**：A 20/27（74.1%）/ 9 条 severe，B
20/27（74.1%）/ 1 条 severe；S8.G1、G2、G3 均通过（B 严重缺陷 1 < 9；唯一 severe 是
over-correction，不属于 G2；S8.G2=0 条未确认类）。本轮只有 G2 未过，所以仍不发布。

**三轮总处理**：用户批准的“最多再 3 轮”预算已用完（v5/v6/v7；没有第 4 轮），按预注册
**保留 npm/index/desktop 的 0.2.1**，不升版本、不发 npm、不更新 awesome 条目；三个候选分支
均未合并 main。`docs/EVAL-RUNTIME.md` 已含 v5/v6/v7 三轮的追加预注册；证据写入
`docs/evals/2026-12-21-runtime-guard-r3/{v5,v6,v7}/`（每轮 judge S1–S8、aggregate-report、
runtime-guard-checks、gate-results）。本地 `.eval-runs/runtime-guard-v5-20261221/`、
`...-v6-20261221/`、`...-v7-20261221/` 保留 transcripts/raw/blind。

**后续若要再开一轮（需用户另行决定）**：v7 已把 G1/G3/G4/G5/G6/G7 与 S8 全部过掉，唯一失败
是 G2 的两条：一条是推荐依据里编造用户“自己写”（运行时格式校验只能验标签结构，无法判别
依据真伪）；一条是缺省值被写成用户已认可的已定（运行时复核已提示，但最终记录仍保留）。
下一步应优先做“推荐依据须能定位到回答原文”的校验或证据引用，以及对默认采纳/未选默认项的
二次记录校验；在未验证前不要改门槛或只挑 S8 调参。
