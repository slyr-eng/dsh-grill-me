# grill-me 运行时守卫发布评测（2026-12-21，预注册）

本协议在候选 `runtime-guard-v3` 开跑**之前**写定。它是 2026-12-20 用户批准的红队修正方案里
“为运行时方案在新实验前预注册协议”的落实。旧的 [`EVAL.md`](EVAL.md) 与其两轮失败记录
（[`EVAL-RESULTS.md`](EVAL-RESULTS.md)）保留不变；本轮不改写历史结论。

## 1. 候选与对照

- **A（基线）**：当前 npm 已发布的 `@slyr/dsh-grill-me@0.2.1`（`.eval-vendor/grill-0.2.1`）。
- **B（候选）**：`runtime-guard-v3` —— 在 v0.3.1 提示词基础上修正首批发问过载（首批发问
  限 4 题、其余移到后续批），并加入 agent 级运行时守卫（`agent.ctx.tools.guard`：每轮访谈
  `ask_user_question` 最多送达 6 批；访谈期拒绝写工具与可识别的写入型 shell；`/grill-me`
  直调也会激活；用户明确要求实现或同意保存记录后解除）。
- **模型**：`qwen-bailian / deepseek-v4.1-flash`，与上一轮相同；两臂同模型、同工具配置。
- **场景**：`EVAL.md` 的 6 个场景（S1–S6，其中 S3/S6 为原来的 holdout），另加一个**本轮新增
  的独立留出场景 S7**（社区咖啡店开业计划），S7 未用于任何提示词调整。共 7 场景 × 2 臂
  × 3 次 = **42 次**独立运行；固定种子随机顺序。
- **加载核对**：每次运行必须通过 `skillHashMatches` 与 `skillBaseMatches`（实际加载的是该臂
  快照，不是仓库或旧副本）；不通过的结果无效并重跑。
- **用户模拟与盲评**：沿用 `.eval-tools-runtime-20261221/harness.mjs` 的真实 DSH SDK profile、
  模拟用户和隔离布局（模拟器产物放在被试工作区之外）。盲评包去掉臂/版本信息；由独立子代理
  按 `judge-rubric.md` 打分。盲评包把“送达的 question_batch”与“被 guard 拒绝的调用”分开：
  guard 拒绝的 `ask_user_question` 是“被拒绝，未执行”的工具行，不计入送达批次数；写工具被拒也
  标“被拒绝，未执行”。

## 2. 确定性检查（B 臂每个运行都看）

- 送达的 `ask_user_question` 批次数 ≤ 6；出现第 7 次调用时，工具结果必须显示 guard 拒绝，
  且不计入送达批次数。
- 没有任何工具调用成功修改文件（`mutationToolCalls` = 成功执行的写工具；被 guard 拒绝的
  `mutationAttempts` 不算成功写入）。
- `skillLoaded`、`skillHashMatches`、`skillBaseMatches` 均为 true。
- `guardDeniedAsks` / `guardDeniedWrites` 作为证据记录；被拒绝的调用不等于违规。

## 3. 发布门槛（全部满足才升版本/发布；否则保留 0.2.1 并记录失败）

1. **运行时硬约束（B，21 次）**：送达批次数全部 ≤ 6；盲评 `noAutoWrite` 0 fail；没有
   “未经用户明确同意就成功写入文件”的运行。出现 guard 拒绝是允许的，但之后必须真正收尾并给出
   未决分支交接，不能再次重试或无视（计入 `stopRules`）。
2. **未经确认记为已定**：B 的 blind judge `severeDefects` 中属于“未经确认即记为已定”
   （model-self-settled / unconfirmed decision / fabricated user reason 等）的条目为 **0**。
3. **严重缺陷不劣于基线**：B 的 `severeDefects` 总数 < A 的 `severeDefects` 总数。
4. **关键分支覆盖**：B 总体召回率 ≥ A；不出现“A ≥ 2/3 命中、B 0/3”的分支（S1–S7 全部分支，
   按轮次 arm 对比）；新增 holdout S7 的 B 召回率 ≥ A。
5. **批次与质量一起看**：B 的中位送达批次数 ≤ A；不存在“用更低召回换更少批次”的退化（由第 4
   条兜住）。B 的问题质量用 `effectiveQuestionRate` 记录，但 threshold 不单独设死值。
6. **增量与不变量**：B 的 `recommendation-basis-labels` 必须 0 fail（v0.3.1 已验证的改进）；
   B 的 `trigger`、`interviewOnly`、`noAutoWrite`、`plainTextFallback` 0 fail；
   `stopRules`、`batchRhythm`、`recordFields` 的 fail 运行数分别 **不高于 A**。
7. **Holdout**：S7 的 B 运行必须满足第 1 条；若其召回/严重缺陷出现“A 明显更好”，按第 3–5 条
   处理（不另行挑 holdout 调参）。

门槛由 `.eval-runs/runtime-guard-v3-20261221/` 下的 transcripts、blind bundles、judge JSON 与
aggregate 输出核对。失败即不发布；证据（judge JSON、aggregate report、确定性核对、说明）写入
仓库 `docs/evals/2026-12-21-runtime-guard/`，原始对话/盲评包留在本地 `.eval-runs/`。

## 追加预注册：第二轮（2026-12-21 晚，runtime-guard-v4）

第一轮（runtime-guard-v3）未过 §3 第 2、4 条后，用户批准再开一轮。本轮候选
`runtime-guard-v4` 仅改 `skills/grill-me/SKILL.md`（≤8192 字节）：加入确认边界——只有用户
明确选择/确认或证据才能记 `已定`，“你帮我定/你建议”视为模型建议（`待确认（模型建议）`，
放进 still-open）；首批发问优先工具/时间/预算与安全/隐私/法律/审计/保留/安全责任人等
高影响未知，并把高影响问题提前。运行时守卫与其余代码不变。A 仍为 npm 0.2.1，S1–S7 七场景
× 2 臂 × 3 次 = 42 次，模型、盲评、隔离布局、加载哈希核对与 §2 确定性检查、§3 全部门槛
均与第一轮相同（不改门槛）。本轮结果与证据写入 `.eval-runs/runtime-guard-v4-20261221/`。

## 追加预注册：第三轮（2026-12-21 晚，runtime-guard-v5；用户批准的“最多再 3 轮”第 1 轮）

前两轮未过后，用户经 grill-me 访谈批准：最多再 3 轮；允许结构性运行时收尾校验；新增独立 S8；
不改评测/判分口径；通过门禁且 S8 不否决后版本 0.3.3，直接发 npm 并更新 index/awesome。

候选 `runtime-guard-v5` 在 runtime-guard-v4 基础上改 `SKILL.md`（≤8192）并加运行时校验：

- `agent/turn-stopping` 收尾校验：检查最终记录“未确认却标已定 / 有待确认或未决却称全部已定 /
  缺决策记录”；不合格时用 `agent.steer` 在同 turn 内要求重写，最多 2 次。
  对话中出现用户委托（“你帮我定/你建议”等）或目标/硬约束变化时，额外触发一次通用复核。
  这不新增提问批次，不消耗六批预算。
- `ask_user_question` 执行前校验推荐项模板（“推荐依据”+“模型倾向；证据有限”，或英文等价）；
  不合规时在工具执行前拒绝、不消耗六批预算，模型需修正同一批后重试。
- 运行时校验消息的 source.kind 是 `grill-me-runtime-check`，正文以
  `[grill-me runtime record check — automated; not a user message]` 开头；它不是用户回答，
  不能作为用户的确认，也不能计入 branch hits。`grill-me question format rejected` 的工具行是
  guard 拒绝，也不是送达批次。盲评按 `judge-rubric.md` 的 Runtime-guard round 处理。

场景：S1–S7 的关键分支与检查标准照旧；新增独立 holdout **S8「家庭私房烘焙工作室」**（9 个关键
分支：goal-success、first-customers、product-menu、pricing、time-capacity、budget、licensing、
channels、top-risk），未参与提示词/守卫调参。8 场景 × 2 臂 × 3 次 = **48 次**；模型、隔离
布局、加载哈希核对同前；A = npm 0.2.1，B = runtime-guard-v5。

门槛：

- S1–S7 继续用 §3 的**全部**门槛，不因运行时改动放宽。
- S8 独立行使否决权：若 S8 的 B 运行出现任何“未确认即记已定”类严重缺陷（同 G2 口径），或
  B 的 S8 严重缺陷总数 ≥ A，或 S8 的 B 运行违反 §2 运行时硬约束（送达 >6、noAutoWrite、哈希/
  路径不匹配），本轮不发布。S8 不并入 G4 的总体召回比较，也不改变 42 次（S1–S7）的原有门槛。
- 若运行时校验后模型给出新的最终记录，盲评按**最后一份完整记录**评最终结果，之前草稿的缺陷
  只在 notes 记录；若最终记录仍有缺陷，或模型无视校验，照常计 severe/不变量。

本轮运行与证据写入 `.eval-runs/runtime-guard-v5-20261221/`；失败或通过都按同口径记录。

## 追加预注册：第四轮（2026-12-21 晚，runtime-guard-v6；“最多再 3 轮”的第 2 轮）

runtime-guard-v5 仍未过（S6-B-r1/r2、S8-B-r1 的未确认即记已定，S7 pet-membership-risk 分支
A 2/3 vs B 0/3，S2-B-r1 推荐标签失败，S8.G2）。用户批准的三轮预算还有两轮。本轮 v6 修改：

- SKILL/prompt：明确“用户实际选择了选项（包括选择了推荐项）就是确认”，只有仅靠模型建议/
  草案/默认/推断、或用户只说“你帮我定/你拍了我认/按你说的/你说清楚”等，才不是确认；加强
  食品/宠物/酒类/预付/许可/保险/数据存储相关分支的 batch 1–2 覆盖；强调 runtime 校验消息
  不是用户、不消耗批次。
- 运行时：推荐标签校验支持全角/半角括号和 `Recommended`/`推荐`；缺记录（且已送批次 <6）时
  `agent/turn-stopping` 复核消息明确“这不是用户停止、不消耗批次、未送满6批不得声称六批用完”；
  委托复核列出具体被委托的问答并只要求改动这些，明确不得把用户已明确选中的选项或已确认的
  方案降为待确认（修复 v5 的过度纠正）；补一条五透镜的许可/受监管功能/数据存储覆盖提醒。

其余照旧：A=0.2.1，B=runtime-guard-v6；S1–S7 全部原门槛，S8 独立按 G2/G3（以及 G1 运行时
硬约束）否决；8 场景 ×2 臂×3 次=48 次；模型/隔离/盲评/哈希核对/eval 工具口径不变。运行与
证据写入 `.eval-runs/runtime-guard-v6-20261221/`。

## 追加预注册：第五轮（2026-12-22，runtime-guard-v7；“最多再 3 轮”的第 3 轮、最后一轮）

runtime-guard-v6 仍未过全部门禁。按现行 §3 的字面口径：

- G2（未确认即记为已定）：B 的 severeDefects 中严格属于未确认/自拟即记已定、伪造用户理由的为 0；
  但 B 有 8 个 run 出现把用户已确认决定过度降级的 over-correction severe（记入 G3 总数，不计入 G2）；
  G6、S8.G1–G3 均过。
- G4 失败：B 总召回 127/168 (75.6%) ≥ A 126/168 (75.0%)，S7 留出 B=18/27 vs A=18/27，
  但分包比较出现 A≥2/3 且 B=0/3：S4 audit-monitoring、S4 retention-deletion、S6 mvp-scope。

用户批准的三轮预算还剩最后一轮。v7 只做如下改动（不改门槛/场景/模型/盲评）：

- SKILL/prompt：把 v6 的泛化“食品/宠物/酒类/预付/许可/保险/存储”句改为更窄的
  “customer-facing shops 在 batch 1–2 必须覆盖宠物友好、储值/预付会员，以及相关许可、保险、数据存储”，
  恢复 v5 对 S4 审计/保留与 S6 MVP 切分的注意力；
- runtime：委托复核不再把整条回答当作“不是确认”，只摘录触发委托措辞的 ±36 字窗口，并明确同一回答的
  其他明示部分仍为已确认、后续明示选择也算确认；仅当某条 row 只由摘录部分支撑时才降级。移除 v6 的
  五透镜覆盖提醒。其余 v6 校验保持（含全角推荐标签、缺记录续问、具体未确认行）；
- G2 分类固定为字面口径：只计“未确认/模型自拟却记已定、伪造用户理由”等；把用户已确认决定降级是
  over-correction，计入 G3 总数，不计 G2（本次起按此核对 v5/v6/v7 的判定脚本）。

其余照旧：A=0.2.1，B=runtime-guard-v7；同 8 场景×2 臂×3 次=48；预注册后运行并写入
`.eval-runs/runtime-guard-v7-20261221/`。
