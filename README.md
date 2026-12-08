# grill-me（DeepSeek Harness 版）

这是一个给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用的插件包，里面装着
`grill-me` 这个技能。你说一句 **“grill me”**，它就会反过来追问你：把你的方案、设计一层层问清楚，
直到你们对这件事的理解完全一致。

**它和“一次只问一个问题”的做法有什么不一样：** 它会先把决策树摆出来给你看，然后一口气问 3–4 个
互不影响的问题（一个问题的答案不会牵连另一个）；只有你的某个回答带出新情况时，才单独追问。它有
明确的收尾条件，问完还会把结论整理成一份决策记录，你可以存成文件。来来回回更少，提问有尽头，
结果也不会关掉会话就没了。

- 没有运行时代码，也不依赖任何 npm 包——只在配置里加一行，把 DSH 自带的
  `@deepseek-ai/dsh-skill-filesystem` 指向本包里的技能文件夹。这一行只做路径解析，不联网、不写文件。
- 写明了它支持的 DSH 版本（`engines.dsh`），并且把两种出错情况都说清楚了：一种是悄悄不生效，
  一种是直接报错——不用你猜。
- 界面文字有中英文两版，还配了一个插件详情页。

## 安装

```sh
# 直接从 GitHub 装进指定的 profile
dsh plugin --profile <profile> add github:slyr-eng/dsh-grill-me
```

也可以在 Harness 界面里操作：**Plugins → Add plugin**，选中本地这个目录。或者让 agent 代劳，
用 `plugin_manager` → `install_bundle`。这个包没有发布到 npm，只能从仓库安装。

装完之后会通过热加载生效；建议再开一个新会话，这样技能目录会重建一次。然后在 **Plugins** 里
应该能看到 `Grill me` 这一行，以及它下面的 `grill-me-skill-filesystem` 条目。

**Windows 上如果 GitHub 安装失败**，报 `ERR_PNPM_GIT_RESOLVE_FAILED` / `SEC_E_NO_CREDENTIALS`，
那是因为这台机器上的 git 没法通过 HTTPS 向 github.com 认证。两种办法：配一个凭据管理器
（credential helper），或者改用本地副本安装——把仓库克隆下来（或下载一个 release 压缩包），
按本地目录 / `file:` 依赖的方式添加。

## 使用

三种触发方式：让它去压测一个方案、给设计挑毛病；直接说 **“grill me”**；或者显式输入
**`/grill-me`**——这个技能既能被模型调用，也能被你自己调用。

一轮大概是这样：

1. 先把代码库和文件里能查到的都查一遍，告诉你它核实了什么，然后亮出决策树：已定 / 本批 /
   还没覆盖。
2. 用一次提问弹窗问出接下来 3–4 个互不影响的问题——每题 2–4 个具体选项，推荐的放第一个。
   一批里只放“无论别的题怎么答，自己的选项都成立”的问题；代价大的决策（丢数据、安全、
   不可逆的花钱、要对外公开的接口）单独占一批。
3. 你答完这一批，它用一两句话确认，再抛下一批。只有出现这几种情况才单独追问：某个回答带出了
   新分支、某题被跳过、两个回答互相矛盾、某题其实依赖另一题的答案。
4. 满足以下任一条就停：所有分支都定了；某一整批没有带出新分支；你说停；或者已经问了六批。
   停的时候它会说明是哪个条件让它收尾的。
5. 最后给出一份决策记录：每个决定是什么、为什么、否掉了哪些选项、还有什么悬着。它会问你要不要
   存成文件，你同意它才写。它**不会**自己动手开始实现——下一步做什么由你决定。

如果提问弹窗用不了，它会把这些题改成纯文本，按序号列出选项继续问。被你跳过的问题永远不会被
当成你已经做过的决定。

**想临时关掉**（不用卸载）：在 **Plugins** 里把 `grill-me-skill-filesystem` 这一行关掉，或者在
profile 自己的 `cordis.patch.yml` 里给这一行设 `disabled: true`。

## 兼容性

| | |
| --- | --- |
| DSH | `>=0.2.2-rc.0`（写在 `engines.dsh` 里） |
| Node | `>=22.3`——配置里那段表达式用了 `process.getBuiltinModule`，这个 API 是 Node 22.3 才有的。DSH 自带 Node 运行时（`0.2.2-rc.5` 上是 v24），所以只有你自己直接跑 loader 时才需要考虑这一条 |
| npm 依赖 | 无 |

这个包只加了一行 `@deepseek-ai/dsh-skill-filesystem`（DSH 自带的包），用到它的
`providerName` / `includeDefaultRoots` / `bundledSkillDir` 三个配置项。

### 两种出错情况

一共就两种，长得完全不一样。

**安静的——这一行挂上了，但什么都没发布出来。** 如果以后的 DSH 把 `bundledSkillDir` /
`includeDefaultRoots` / `providerName` 改名或删掉，或者不再扫 `skills/<name>/SKILL.md`，
这个技能就会从目录里直接消失，而且不报任何错。

**吵闹的——profile 根本起不来。** 配置里用
`createRequire(baseUrl).resolve('@slyr/dsh-grill-me/package.json')` 解析本包自己的位置。如果
loader 上下文里没有 `baseUrl`，或者拿这个名字解析不到包——比如 fork 之后改了 `name` 字段、
用别名安装、目录被改名到和包名对不上——那么这段配置会在组装 profile 的时候直接抛错，
可能导致**整个 profile 起不来**，而不只是这个技能失效。所以目录名、`package.json` 里的
`name`、`cordis.patch.yml` 里的包名三者要保持一致；`package.json` 里之所以导出了
`./package.json`，就是为了让这个解析能成立。

DSH 升级后、或者安装失败时，按这个顺序查：

1. `cordis_inspect_query` → `Config.listConfigs`，`name: "@deepseek-ai/dsh-skill-filesystem"`：
   应该有一个 `include:grill-me-skill-filesystem` 条目，状态是 `schema`。如果整个 profile 都起不来，
   就改用 `--dump-config` 把组装后的配置打出来，找同一行。
2. 新会话的技能目录里应该列出 `grill-me`。
3. 用 `skill` 加载 `name: "grill-me"`，应该返回技能正文，并且资源基址指向本包的 `skills/grill-me`。
4. 如果这一行不见了、或者字段变了：改 `cordis.patch.yml` 再重装。这种情况**不需要**改 `SKILL.md`。
5. 如果 `@deepseek-ai/dsh-skill-filesystem` 整个都没了：这个包得改成一个小的 Host 插件，用
   `ctx.skills.registerProvider()` 自己注册一个 provider。

### 重名了怎么办

本包注册的 provider 用的是 `bundledSkillDir`，文件系统 provider 扫它的优先级是 **rank 600——
整张表里最低的一档**。而技能注册表遇到同名技能时是“先到先得”，被盖掉的那个不会给任何提示。
所以，如果你的项目根目录（`.dsh/skills`、`.agents/skills`）、自定义技能目录、或者个人技能目录里
已经有一个叫 `grill-me` 的技能，**赢的是它，本包就悄悄什么都不做**。别的插件也带了一个叫
`grill-me` 的技能，结果一样。

怎么确认：用 `skill` 工具加载 `grill-me`，看返回结果里的资源基址——它必须指向本包的
`skills/grill-me`。如果指向别处，把本地那个同名技能改名或删掉。

## 包里有什么

```
package.json              bundle 清单——dsh.bundle.patch、exports、files、engines
cordis.patch.yml          给本包插入那行技能 provider 配置
skills/grill-me/SKILL.md  真正的行为说明：先取证、亮决策树、批量提问、停止条件、决策记录
locale/{en,zh}.json       Plugins 里那一行和详情页的文字
docs/DETAIL.md(.zh.md)    详情文档（一张配图）
docs/preview.svg          640x300 的示意图
icon.svg / assets/*.png   36x36 矢量图标；180/512 位图，给市场卡片用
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
它的仓库现在已经访问不到了。本包不是从它派生的，区别在于批量提问、零代码交付，以及明确声明了
兼容的版本。

## 许可

MIT——见 [LICENSE](LICENSE)。这个许可只覆盖本包。
