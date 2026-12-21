# 拷问我（grill-me · DeepSeek Harness 版）

> 中文正式名用「拷问我」；`grill-me` 是技能 id、包名和英文触发词，直译时请用「拷问我」。

<p align="center">
  <a href="https://www.dsh.so/artifact/dsh-grill-me-slyr-eng/?ref=badge"><img height="20" src="https://cdn.dsh.so/badge/dsh-grill-me-slyr-eng.svg" alt="dsh.so risk: low"></a>
  <a href="https://www.dsh.so/artifact/dsh-grill-me-slyr-eng/?ref=badge-install"><img height="20" src="https://cdn.dsh.so/badge/install/dsh-grill-me-slyr-eng@0.3.0-rc.1.svg" alt="dsh.so install verified (L5) on dsh 0.3.0-rc.1"></a>
</p>

> 已收录于社区目录 [dsh.so](https://www.dsh.so/artifact/dsh-grill-me-slyr-eng/)：
> npm 版 `@slyr/dsh-grill-me@0.2.1` 已在 dsh `0.3.0-rc.1` 上通过 L5 运行时验证
> （2026-12-14）；自动安全扫描为 low，0 critical / 0 high。dsh.so 是独立社区目录，
> 扫描为自动分析，不构成安全保证。

这是一个给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用的插件包，里面装着
「拷问我」（`grill-me`）这个技能。你说一句 **“拷问我”**（也可以说英文 **“grill me”**），它就会反过来
追问你：把你的方案、设计一层层问清楚，直到你们对这件事的理解完全一致。

**它和“一次只问一个问题”的做法有什么不一样：** 它先把决策树摆出来给你看，
再一口气问 3–4 个互不影响的问题；只有某个回答带出新分支、被跳过或互相矛盾时，
才单独追问。它有明确的收尾条件，问完还会整理出一份决策记录。
来回更少，提问有尽头，结论也不会关掉会话就没了。v0.3 会先区分已核实事实与假设，把关键分支和
未决项显式列出，并给决策理由标明来源。

## 它是怎么做的

一个不到 100 行、没有依赖的 Host 插件（`lib/index.js`）：在 `ctx.skills` 上注册一个 provider，把本包
`skills/grill-me/SKILL.md` 作为技能正文交出去。

- **零 npm 依赖**，只用 Node 内置模块；不联网、不写文件；
- 配置里**没有任何 `!!js` 表达式**——`cordis.patch.yml` 只插入一行普通插件引用，
  所以不会在组装 profile 时执行代码；
- 插件装载失败只会让**这一行**在 Plugins 里显示失败，不会把整个 profile 拖下水；
- 技能正文通过 `import.meta.url` 定位，不依赖包名解析，fork 改名、别名安装都不会失效。

## 安装

```sh
# 从 GitHub 装当前 v0.3.0（推荐）
dsh plugin --profile <profile> add github:slyr-eng/dsh-grill-me

# 从 npm 装（npm 上最新仍是 v0.2.1，v0.3.0 尚未发布到 npm）
dsh plugin --profile <profile> add @slyr/dsh-grill-me
```

也可以在 Harness 界面里：**Plugins → Add plugin**，选中本地这个目录；或者让 agent 用
`plugin_manager` → `install_bundle`。

### 从市场索引安装（推荐）

本仓库根目录的 `index.json` 就是一份 DSH 插件市场索引（format 1），钉在发布提交上：

```
https://raw.githubusercontent.com/slyr-eng/dsh-grill-me/main/index.json
```

在 **Plugins → Discover** 里添加这个索引地址（需要先在“实验性插件”里启用**自定义插件索引**），
就能看到 `拷问我` 并一键安装。v0.3.0 的索引钉的是精确 Git commit（仓库直发），所以装到的
就是打过 tag 的那一版；npm 上最新仍是 v0.2.1，等 0.3.0 发布后再把索引切回 npm 源。仓库直发
索引需要本机的 git 能访问 GitHub。

装完后会热加载生效；建议再开一个新会话，让技能目录重建一次。**Plugins** 里应该能看到 `拷问我`
这一行（插件 id `grill-me`）。

> 从 GitHub 安装走的是 `git+https`，需要这台机器的 git 能访问 GitHub。如果报
> `ERR_PNPM_GIT_RESOLVE_FAILED` / `SEC_E_NO_CREDENTIALS`，请先在**普通终端**里确认
> `git ls-remote https://github.com/slyr-eng/dsh-grill-me` 是否正常——有些受限环境（比如 agent
> 沙箱）拿不到 Windows 凭据，但你自己开终端是好的。走 npm 则不需要 git；v0.3.0 的仓库直发
> 索引需要 git，以后切回 npm 源则不需要。

## 使用

加载 `grill-me`（模型调用 `skill` 工具，或你输入 `/grill-me`）后，插件会为当前 agent 开启
受控访谈状态：

- `ask_user_question` 每轮访谈最多执行六批，第七批会在工具执行前被拒绝，并提示按未决分支
  收尾；同一 `callId` 的重试不重复计数。
- 推荐选项的说明必须同时包含 `推荐依据：…` 和 `模型倾向；证据有限`（或英文等价）；缺项会在
  工具执行前被拒绝，模型需修正同一批，且不消耗六批预算。
- 访谈期间会拒绝文件写入、编辑、补丁工具，以及可识别的写入型 shell 命令；只读调查仍可使用，
  `todo_write` 等计划工具不受影响。
- 你明确说要开始实现、开始写代码，或同意把决策记录存成文件后，写入限制解除；新的
  “grill me” / `/grill-me` 请求会开始一轮新访谈并重置预算；重新读取技能不会重置预算。
- 最终回答前会做记录收尾校验（`agent/turn-stopping`）：缺少决策记录、把模型建议/“你帮我定”
  写成已定、或有待确认/未决却声称全部分支已定，会插入一条自动复核消息并在同一回合要求重写；
  最多重写 2 次，不额外消耗提问批次。
- agent 释放后状态随之清除，其他会话不受影响。

这些是工具调用/收尾层面的兜底：弹窗不可用时的纯文本回退不在六批计数内。提示词里的规则
（3–4 题一批、停止条件等）仍然生效。

三种触发方式：让它去压测一个方案、给设计挑毛病；直接说 **“拷问我”**（或英文 **“grill me”**）；或者显式输入
**`/grill-me`**——这个技能既能被模型调用，也能被你自己调用。

一轮大概是这样：

1. 先把代码库和文件里能查到的都查一遍，告诉你核实了什么、哪些只是假设，然后亮出决策树：
   已定 / 本批 / 仍未定 / 关键假设。
2. 用一次提问弹窗问出接下来 3–4 个互不影响的问题——每题 2–4 个具体选项，推荐的放第一个。
   推荐要说明依据；证据有限或价值取舍时标为模型倾向。一批里只放“无论别的题怎么答，自己的
   选项都成立、且推荐不会随别题改变”的问题；代价大的决策（丢数据、安全、不可逆的花钱、
   要对外公开的接口）单独占一批。
3. 你答完这一批，它用一两句话确认，再抛下一批。只有出现这几种情况才单独追问：某个回答带出了
   新分支、某题被跳过、回答模糊、两个回答互相矛盾、某题其实依赖另一题的答案。同一分支连续
   跳过两次后不再重问，记为未决：低影响可逆分支给默认假设和影响，高影响或不可逆分支不给
   默认值，并标“未决前不要实施”。
4. 满足以下任一条就停：所有分支都定了；某一整批没有带出新分支；你说停；或者已经问了六批。
   停的时候它会说明是哪个条件收尾，并把仍未决的关键分支连同影响、选项、最小后悔默认值或
   非采纳回退列出来。
5. 最后给出一份决策记录：每个决定是什么、为什么（标明理由来源）、否掉了哪些选项、还有什么
   悬着；被推翻的旧决定不记为已定。它会问你要不要存成文件，你同意它才写。它**不会**自己
   动手开始实现——下一步做什么由你决定。

如果提问弹窗用不了，它会把这些题改成纯文本，按序号列出选项继续问。被子 agent 调用时，
`ask_user_question` 会以 `DELEGATED_CALLER` 拒绝——这时它不会猜，而是把还没定的问题带回给父 agent。
被你跳过的问题永远不会被当成你已经做过的决定；连续跳过两次会保留为显式未决。

**想临时关掉**（不用卸载）：在 **Plugins** 里把 `grill-me` 这一行关掉，或者在 profile 自己的
`cordis.patch.yml` 里给这一行设 `disabled: true`。

## 兼容性

| | |
| --- | --- |
| DSH | `>=0.2.2-rc.1`（写在 `engines.dsh` 里；作者实测 `0.2.2-rc.5`，dsh.so 对 npm `0.2.1` 在 dsh `0.3.0-rc.1` 上做过 L5 运行时验证；v0.3.0 在 `0.3.0-rc.3` 上验收） |
| Node | 跟随 DSH 自带运行时；插件只用了 `node:fs/promises` 和 `node:url` |
| npm 依赖 | 无 |

这个包没有 npm 依赖，也不要求宿主提供 `@deepseek-ai/dsh-skill`：provider 接口就在注入的
`ctx.skills` 服务上，`rank: 600` 是照 `BUNDLED_SKILL_RANK` 内联的常量。

### 出问题时

1. **Plugins 里 `grill-me` 这一行是 failed**：点开看错误。常见原因是包没装全（`skills/grill-me/
   SKILL.md` 不在），重新装一次即可。
2. **这一行是绿的，但技能目录里没有 `grill-me`**：多半被同名技能盖掉了。本包是 `bundled` 来源、
   rank 600（整张表里最低），同一层里重名时**先到先得，被忽略的一方会写一条 warn 日志**
   （`skill "grill-me" … ignored because a higher-priority skill already exists`）；跨层覆盖则是
   最近的一层直接胜出，不写日志。把本地那个同名技能改名或删掉即可。
3. **确认装的是哪一份**：用 `skill` 工具加载 `grill-me`，返回里的资源基址必须指向本包的
   `skills/grill-me`。
4. **插件本身跑不起来**：直接跑 `npm run verify`，它会检查清单、patch、技能 frontmatter、
   市场索引，并用一个桩 `ctx` 真正加载一次 provider。

### 维护者：发布与索引

```sh
npm run verify                 # 清单/索引自检 + 运行时守卫对抗测试，CI 也跑这个
npm run test:runtime-guard     # 只跑守卫对抗测试
```

**仓库直发（v0.3.0 当前方式，不发布 npm）**：提交代码并打 tag（例如 `v0.3.0`），用代码提交的完整
SHA 运行 `node scripts/build-index.mjs --commit <40位SHA> --timestamp <Unix秒>`，再提交
`index.json` 并推送 main 和 tag。索引钉的是**精确版本 + 代码提交**，DSH 按
`git+https://github.com/slyr-eng/dsh-grill-me.git#<commit>` 安装，需要客户端 git 能访问 GitHub。

**以后发布到 npm 再切回 npm 源**：`npm publish --access public` → 用
`npm view @slyr/dsh-grill-me time.<version>` 拿到 Unix 秒级发布时间 →
`node scripts/build-index.mjs --npm --timestamp <秒>` → 提交 `index.json`。索引里写的是
**精确版本 + 发布时间**，DSH 直接按 `@slyr/dsh-grill-me@<version>` 安装，不经过 git。

## 包里有什么

```
package.json              bundle 清单——dsh.bundle.patch、main/exports、files、engines
cordis.patch.yml          只插入一行：{ id: grill-me, name: '@slyr/dsh-grill-me' }
lib/index.js              Host 插件：在 ctx.skills 上注册 provider，读 SKILL.md
skills/grill-me/SKILL.md  真正的行为说明：先取证、亮决策树、批量提问、停止条件、决策记录
skills/grill-me/references/playbook.md  可选示例与边界话术（不重复规则）
index.json                DSH 市场索引（format 1），git 源钉到发布 commit
locale/{en,zh}.json       Plugins 里那一行和详情页的文字
docs/DETAIL.md(.zh.md)    详情文档（一张配图）
docs/preview.svg          640x300 的示意图
docs/EVAL.md              维护者行为评测说明（6 用例 × 2 版本 × 3 次，盲评 + holdout）
icon.svg / assets/*.png   36x36 矢量图标；180/512 位图，给市场卡片用
scripts/verify.mjs        无依赖自检
scripts/build-index.mjs   生成 index.json
.github/workflows/verify.yml  CI 上跑同一个自检
LICENSE                   MIT，只覆盖本包
NOTICE.md                 来源说明：哪些沿用了原技能的想法，哪些没有
```

## 和原版技能的关系

这套追问流程来自 [`RobMitt/grill-me-skill`](https://github.com/RobMitt/grill-me-skill)，原本是
一个 Claude Code / Cowork 技能。本包是针对 DSH 的重新实现：正文按这个宿主重写（问题走
`ask_user_question` 而不是 `AskUserQuestion`），提问节奏改成了批量提问，另外加了纯文本回退、
跳过语义、明确的停止条件和决策记录。原仓库里没有 license 文件，本包也没有从它那里复制任何文字
——详见 [NOTICE.md](NOTICE.md)。

npm 上还有一个更早的、与本包无关的 DSH 移植版 `dsh-grill-me@0.1.0`（作者 `satan9394`，MIT），
它的仓库现在已经访问不到了。本包不是从它派生的，区别在于批量提问、单插件交付，以及明确声明了
兼容的版本。

## 许可

MIT——见 [LICENSE](LICENSE)。这个许可只覆盖本包。
