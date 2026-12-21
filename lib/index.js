/**
 * grill-me — bundled skill provider.
 *
 * Registers the `grill-me` skill on `ctx.skills` and serves its body from
 * `skills/grill-me/SKILL.md`. The provider contract lives on the injected
 * `skills` service, so this module imports Node built-ins only: no runtime
 * dependencies, no network, no writes.
 *
 * `DESCRIPTION` must stay equal to the SKILL.md frontmatter description;
 * `npm run verify` fails when the two drift. It is kept here rather than parsed
 * at discovery time so listing the catalog never depends on reading the file.
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const PROVIDER_NAME = 'grill-me'
const SKILL_NAME = 'grill-me'
const SKILL_URL = new URL('../skills/grill-me/SKILL.md', import.meta.url)

/** Lowest packaged-skill precedence (`BUNDLED_SKILL_RANK` in `@deepseek-ai/dsh-skill`). */
const BUNDLED_SKILL_RANK = 600

const DESCRIPTION = 'Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me", or wants a plan stress-tested or holes poked in a design before building.'

const INVOCATION = Object.freeze({ modelInvocable: true, userInvocable: true })

const RESOURCE_BASE = Object.freeze({
  kind: 'directory',
  path: fileURLToPath(new URL('../skills/grill-me/', import.meta.url)),
})

const CANDIDATE = Object.freeze({
  name: SKILL_NAME,
  description: DESCRIPTION,
  invocation: INVOCATION,
  provider: PROVIDER_NAME,
  source: 'bundled',
  resourceBase: RESOURCE_BASE,
  rank: BUNDLED_SKILL_RANK,
  locator: SKILL_URL,
})

// Runtime guard state is intentionally process-local and agent-scoped. Loading
// the skill through the `skill` tool, or invoking it with a user `/grill-me`
// gesture, starts a guarded interview for that agent. Unrelated sessions keep
// using the host defaults.
const MAX_INTERVIEW_BATCHES = 6
const interviewState = new WeakMap()
const guardedAgents = new WeakSet()
const WRITE_TOOLS = new Set([
  'write', 'edit', 'apply_patch', 'str_replace_editor', 'write_file',
  'file_write', 'create_file', 'delete_file', 'move_file', 'multiedit',
])
const SHELL_TOOLS = new Set(['pwsh', 'bash', 'terminal', 'exec'])
// Matches the host's own user-skill gesture (`invokedSkillNames` in dsh-tool-skill).
const GRILL_GESTURE = /(?:^|\s)\/grill-me(?=\s|$)/
const GRILL_REQUEST = /(?:^|\s)\/grill-me(?=\s|$)|\bgrill[\s-]*me\b|\bgrill\b|压测|挑毛病|挑挑毛病|盘问|逼问|拷问/i
const IMPLEMENT_REQUEST = /(?:开始实现|继续实现|请实现|帮我实现|直接实现|开始编写|请编写|修改代码|写代码|开始写代码|动手实现|(?:please\s+)?implement\s+(?:this|it|the)|build\s+(?:this|it|the)|edit\s+the\s+files|start\s+(?:implementing|coding))/i
const SAVE_REQUEST = /(?:保存|存成|存为|存到|存盘|落盘|写入|写到|写进|写下来|记录下来|导出|生成)[^\n。！？]{0,24}(?:文件|文档|记录|markdown|\.md)|(?:保存|存成|存为|存盘|落盘|写入|写到|写进)[^\n。！？]{0,6}(?:吧|一下|啊|好吗|行吗)|(?:^|\s)(?:写吧|存吧|可以保存)(?=\s|[，。,.!！?？]|$)|(?:save|write|export)\b[^\n.]{0,24}\b(?:file|record|document|markdown|\.md)\b/i
const AFFIRMATIVE = /^\s*(?:好|好的|行|可以|同意|没问题|嗯|对|写吧|存吧|开始吧|ok|yes|sure)[\s，。,.!！]*$/i
const PS_WRITE_CMDLET = /\b(?:Set-Content|Add-Content|Out-File|Clear-Content|Remove-Item|Move-Item|Copy-Item|Rename-Item|New-Item|Set-Item|Set-ItemProperty|New-ItemProperty|Remove-ItemProperty|Start-Process|Tee-Object|Export-Csv|Export-Clixml|Compress-Archive|Expand-Archive|icacls|takeown)\b/i
const POSIX_WRITE_COMMANDS = new Set([
  'rm', 'rmdir', 'mv', 'cp', 'mkdir', 'touch', 'chmod', 'chown', 'ln', 'tee',
  'dd', 'install', 'truncate',
])
const GIT_WRITE_SUBCOMMANDS = new Set([
  'add', 'am', 'apply', 'checkout', 'cherry-pick', 'clean', 'clone', 'commit',
  'init', 'merge', 'mv', 'pull', 'rebase', 'reset', 'restore', 'revert', 'rm',
  'stash', 'switch', 'worktree',
])
const PACKAGE_WRITE_SUBCOMMANDS = new Set([
  'add', 'install', 'link', 'publish', 'remove', 'uninstall', 'unlink', 'unpublish', 'update', 'upgrade',
])

/** Cordis plugin name. */
export const name = 'grill-me'

/** Services required by the bundled provider and its agent guards. */
export const inject = ['skills', 'agents']

/** Register the bundled `grill-me` provider on `ctx.skills`. */
export function apply (ctx) {
  installInterviewGuards(ctx)
  ctx.skills.registerProvider(() => ({
    name: PROVIDER_NAME,
    list: () => Promise.resolve([CANDIDATE]),
    async get () {
      const body = await readFile(SKILL_URL, 'utf8')
      return {
        name: CANDIDATE.name,
        description: CANDIDATE.description,
        invocation: CANDIDATE.invocation,
        provider: CANDIDATE.provider,
        source: CANDIDATE.source,
        resourceBase: CANDIDATE.resourceBase,
        content: stripFrontmatter(body),
      }
    },
  }))
}

function installInterviewGuards (ctx) {
  if (typeof ctx.on !== 'function') return

  // Tool policies must be installed on the agent context. A deployment-level
  // listener does not receive calls dispatched through an agent-scoped root.
  ctx.on('agent/created', ({ agent }) => attachInterviewGuards(agent))
  // Hot-loading the plugin must also cover agents that already exist.
  const agents = ctx.agents ?? (typeof ctx.get === 'function' ? ctx.get('agents') : undefined)
  for (const agent of agents?.list?.() ?? []) attachInterviewGuards(agent)
}

function attachInterviewGuards (agent) {
  const agentCtx = agent?.ctx
  if (guardedAgents.has(agent) || typeof agentCtx?.on !== 'function' || typeof agentCtx.tools?.guard !== 'function') return
  guardedAgents.add(agent)

  agentCtx.tools.guard((exec) => {
    // The skill call itself is the reliable lifecycle boundary. It runs before
    // the result is rendered, so activation does not depend on result shape.
    if (exec?.name === 'skill' && exec.arguments?.name === 'grill-me') {
      // A mid-interview re-read is not a new interview; keep its budget.
      if (!interviewState.has(agent)) interviewState.set(agent, newInterview())
      return undefined
    }

    const state = interviewState.get(agent)
    if (state === undefined) return undefined
    if (exec.name === 'ask_user_question') {
      const callId = exec.callId
      if (callId !== undefined && state.reserved.has(callId)) return undefined
      if (state.batches >= MAX_INTERVIEW_BATCHES) {
        return `grill-me interview budget exhausted after ${MAX_INTERVIEW_BATCHES} batches; close with the unresolved-branch handoff.`
      }
      state.batches += 1
      if (callId !== undefined) state.reserved.add(callId)
      return undefined
    }
    if (writeTool(exec) || shellWrites(exec)) {
      return 'grill-me is interview-only. Do not modify files or implement until the user explicitly asks.'
    }
    return undefined
  })

  agentCtx.on('agent/pre-step', async ({ messages }, next) => {
    observeUserMessages(agent, messages)
    return next()
  })

  agentCtx.on('agent/disposed', () => {
    interviewState.delete(agent)
    guardedAgents.delete(agent)
  })
}

function newInterview () {
  return { batches: 0, reserved: new Set() }
}

function userMessageTexts (messages) {
  if (!Array.isArray(messages)) return []
  const texts = []
  for (const message of messages) {
    if (message?.source?.kind !== 'user' || !Array.isArray(message.content)) continue
    const text = message.content.filter((block) => block?.type === 'text').map((block) => block.text).join('\n').trim()
    if (text) texts.push(text)
  }
  return texts
}

function observeUserMessages (agent, messages) {
  const texts = userMessageTexts(messages)
  if (texts.length === 0) return

  // A user `/grill-me` gesture starts a fresh interview even though it never
  // calls the `skill` tool (the host injects the body during agent/pre-step).
  if (texts.some((text) => GRILL_GESTURE.test(text))) {
    interviewState.set(agent, newInterview())
    return
  }

  const state = interviewState.get(agent)
  if (state === undefined) return

  if (texts.some(isExplicitWriteRequest)) {
    interviewState.delete(agent)
    return
  }
  // "grill me again" after an interview starts the next interview with a
  // fresh budget without requiring a fresh skill-tool call.
  if (texts.some((text) => GRILL_REQUEST.test(text))) interviewState.set(agent, newInterview())
}

function isExplicitWriteRequest (text) {
  return IMPLEMENT_REQUEST.test(text) || SAVE_REQUEST.test(text) || AFFIRMATIVE.test(text)
}

function writeTool (exec) {
  const name = typeof exec?.name === 'string' ? exec.name : ''
  if (name === 'todo_write' || name.endsWith('_todo_write')) return false
  return WRITE_TOOLS.has(name) || /(^|[-_])(write|edit|patch)([-_]|$)/i.test(name)
}

function shellWrites (exec) {
  if (!SHELL_TOOLS.has(exec?.name)) return false
  const command = exec.arguments?.command ?? exec.arguments?.script
  return typeof command === 'string' && commandWrites(command)
}

function commandWrites (command) {
  const unquoted = stripQuoted(command)
  if (hasOutputRedirect(unquoted)) return true
  if (PS_WRITE_CMDLET.test(unquoted)) return true
  if (/\b(?:writeFileSync|writeFile|appendFileSync|appendFile|createWriteStream|rmSync|unlinkSync|renameSync|mkdirSync|copyFileSync)\b/.test(command)) return true
  if (/\bopen\s*\([^)]*,\s*['"](?:w|a|w\+|a\+|wb|ab)['"]/.test(command)) return true

  for (const segment of unquoted.split(/[\n\r;|&{}()]+/)) {
    const words = segment.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) continue
    const head = words[0].replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').toLowerCase()
    if (POSIX_WRITE_COMMANDS.has(head)) return true
    if (head === 'git' && GIT_WRITE_SUBCOMMANDS.has((words[1] ?? '').toLowerCase())) return true
    if ((head === 'npm' || head === 'pnpm' || head === 'yarn') && PACKAGE_WRITE_SUBCOMMANDS.has((words[1] ?? '').toLowerCase())) return true
    if ((head === 'sed' || head === 'perl') && words.some((word) => /^-i(?:\.\S+)?$|^--in-place$/.test(word))) return true
    if ((head === 'powershell' || head === 'pwsh' || head === 'cmd') && PS_WRITE_CMDLET.test(command)) return true
  }
  return false
}

/** Remove quoted regions so literal text in patterns/arguments is not command syntax. */
function stripQuoted (text) {
  let result = ''
  let quote = null
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quote !== null) {
      if (char === '`' && quote === '"' && i + 1 < text.length) {
        result += '  '
        i += 1
      } else if (char === quote) {
        result += ' '
        quote = null
      } else {
        result += char === '\n' ? '\n' : ' '
      }
    } else if (char === '"' || char === "'") {
      quote = char
      result += ' '
    } else {
      result += char
    }
  }
  return result
}

function hasOutputRedirect (text) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '>') continue
    const previous = text[i - 1] ?? ''
    const next = text[i + 1] ?? ''
    if (previous === '=' || previous === '-' || previous === '>' || next === '=' || next === '&') continue
    let j = i + 1
    if (text[j] === '>') j += 1
    while (text[j] === ' ' || text[j] === '\t') j += 1
    let k = j
    while (k < text.length && !/[\s;|&)]/.test(text[k])) k += 1
    const target = text.slice(j, k).toLowerCase()
    i = k - 1
    if (target === '$null' || target === 'null' || target === 'nul' || target === '/dev/null') continue
    return true
  }
  return false
}

/** Remove a leading YAML frontmatter block, keeping the Markdown body verbatim. */
function stripFrontmatter (text) {
  const match = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/.exec(text)
  return (match === null ? text : text.slice(match[0].length)).trim()
}
