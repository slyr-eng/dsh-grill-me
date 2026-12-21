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
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const PROVIDER_NAME = 'grill-me'
const SKILL_NAME = 'grill-me'
const SKILL_URL = new URL('../skills/grill-me/SKILL.md', import.meta.url)

/** Lowest packaged-skill precedence (`BUNDLED_SKILL_RANK` in `@deepseek-ai/dsh-skill`). */
const BUNDLED_SKILL_RANK = 600

const DESCRIPTION = 'Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me" (拷问我), or wants a plan stress-tested before building.'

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
const MAX_RECORD_REVIEWS_PER_TURN = 2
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
const DELEGATION_REQUEST = /(?:你|您)(?:帮我|替我|给我)(?:建议|推荐|定|决定|拟|算|写|列|拍板|选|判断)|(?:你|您)(?:说|讲)(?:个|一个)|(?:你|您)(?:说(?:清楚|明白|说说)|建议|推荐)(?:一个|一下|个)?|(?:你|您)(?:拍(?:板|了我认)?|拿主意)|(?:你|您)给(?:个|一个)|按你说的|照你说的|按你(?:的)?(?:判断|建议|来|定)|你定就行|听你的|你看着办|你说了算|(?:别|不要|不用)替我(?:定|拍板)/i
const CHANGE_IMPACT = /(?:改主意|改目标|改成|重算|重新算|目标.{0,10}(?:变|调整)|约束.{0,10}(?:变|调整)|(?:之前|原来).{0,20}(?:作废|不算|不适用)|现在.{0,6}(?:改成|变为|要))/i
const RECOMMENDED_LABEL = /[（(\[]\s*(?:Recommended|推荐)\s*[）)\]]/i
const BASIS_MARKER = /推荐依据\s*[：:]|推薦依據\s*[：:]|Recommendation basis\s*[：:]|\bBasis\s*[：:]/i
const MODEL_CAVEAT = /模型倾向[\s\S]{0,12}?证据有限|模型傾向[\s\S]{0,12}?證據有限|model tendency[\s\S]{0,16}?limited evidence/i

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

  // Registered on the plugin context so it follows every live agent; the
  // WeakMap state keeps agents that never started an interview unaffected.
  ctx.on('agent/turn-stopping', async (payload) => {
    if (payload?.signal?.aborted) return
    reviewTurnStopping(payload?.agent, payload?.turn)
  })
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
      const questionError = questionFormatIssue(exec.arguments?.questions)
      if (questionError !== undefined) return questionError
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
  return {
    batches: 0,
    reserved: new Set(),
    reviewTurn: null,
    reviewAttempts: 0,
    delegationAuditDone: false,
    recordPassed: false,
  }
}

function questionFormatIssue (questions) {
  if (!Array.isArray(questions)) return undefined
  for (const question of questions) {
    if (!Array.isArray(question?.options)) continue
    for (const option of question.options) {
      const label = String(option?.label ?? '')
      const description = String(option?.description ?? '')
      const recommended = RECOMMENDED_LABEL.test(label) || BASIS_MARKER.test(description)
      if (!recommended) continue
      if (!BASIS_MARKER.test(description) || !MODEL_CAVEAT.test(description)) {
        return `grill-me question format rejected: recommended option "${label.slice(0, 80)}" must have BOTH a basis ("推荐依据：..." / "Basis: ...") and "模型倾向；证据有限" ("model tendency; limited evidence") inside its own description. Fix the batch and retry.`
      }
    }
  }
  return undefined
}

function readSessionMessages (agent) {
  try {
    if (typeof agent?.session?.deriveMessages !== 'function') return []
    const messages = agent.session.deriveMessages()
    return Array.isArray(messages) ? messages : []
  } catch {
    return []
  }
}

function messageText (message) {
  if (!message || !Array.isArray(message.content)) return ''
  return message.content
    .filter((block) => block?.type === 'text')
    .map((block) => block.text ?? '')
    .join('\n')
    .trim()
}

function latestAssistantText (messages) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role !== 'assistant') continue
    const text = messageText(messages[i])
    if (text) return text
  }
  return ''
}

function scanSessionRisks (messages) {
  const result = { delegated: false, delegatedAnswers: [], constraintChange: false }
  const recordDelegation = (text, id) => {
    if (!DELEGATION_REQUEST.test(text)) return
    result.delegated = true
    const clean = text.replace(/\s+/g, ' ').trim()
    if (clean && result.delegatedAnswers.length < 6 && !result.delegatedAnswers.some((item) => item.text === clean)) {
      result.delegatedAnswers.push({ id: id || 'user', text: clean.slice(0, 180) })
    }
  }
  const askIds = new Set()
  for (const message of messages) {
    if (message?.role === 'user' && message.source?.kind === 'user') {
      const text = messageText(message)
      recordDelegation(text, 'user')
      if (CHANGE_IMPACT.test(text)) result.constraintChange = true
    }
    if (message?.role === 'assistant' && Array.isArray(message.content)) {
      for (const block of message.content) {
        if (block?.type === 'tool-call' && block.name === 'ask_user_question' && typeof block.id === 'string') {
          askIds.add(block.id)
        }
      }
    }
  }
  for (const message of messages) {
    if (message?.role !== 'tool') continue
    const callId = message.toolCallId ?? message.source?.callId
    if (!askIds.has(callId)) continue
    const raw = messageText(message)
    let answers
    try { answers = raw ? JSON.parse(raw).answers : undefined } catch { answers = undefined }
    if (!Array.isArray(answers)) continue
    for (const answer of answers) {
      const parts = []
      if (typeof answer?.custom === 'string') parts.push(answer.custom)
      if (Array.isArray(answer?.selected)) parts.push(...answer.selected.map(String))
      const text = parts.join(' ')
      recordDelegation(text, answer?.id)
      if (CHANGE_IMPACT.test(text)) result.constraintChange = true
    }
  }
  return result
}

function reviewTurnStopping (agent, turn) {
  const state = interviewState.get(agent)
  if (state === undefined || state.recordPassed) return
  const messages = readSessionMessages(agent)
  if (messages.length === 0) return
  const text = latestAssistantText(messages)
  if (!text) return
  if (state.reviewTurn !== turn) {
    state.reviewTurn = turn
    state.reviewAttempts = 0
  }
  if (state.reviewAttempts >= MAX_RECORD_REVIEWS_PER_TURN) {
    state.recordPassed = true
    return
  }
  const risks = scanSessionRisks(messages)
  const issues = recordIssues(text)
  const needsAudit = (risks.delegated || risks.constraintChange) && !state.delegationAuditDone
  if (issues.length === 0 && !needsAudit) {
    state.recordPassed = true
    return
  }
  if (typeof agent.steer !== 'function') return
  state.reviewAttempts += 1
  if (needsAudit) state.delegationAuditDone = true
  agent.steer(runtimeUserMessage(reviewMessage(issues, needsAudit, risks, state)))
}

function recordIssues (text) {
  const issues = []
  if (!/停止(?:条件|原因)|stop(?:ping)?\s+(?:condition|reason)/i.test(text)) issues.push('missing-record')
  if (hasFalseAllSettled(text)) issues.push('false-all-settled')
  if (hasUnconfirmedSettled(text)) issues.push('unconfirmed-settled')
  return issues
}

function testUnnegated (text, pattern) {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
  for (const match of text.matchAll(new RegExp(pattern.source, flags))) {
    const prefix = text.slice(Math.max(0, match.index - 12), match.index)
    if (/(?:不是|并非|不等于|不代表|不能说|不一定|未必|未说)[\s“"'「『]*$/.test(prefix)) continue
    return true
  }
  return false
}

function hasFalseAllSettled (text) {
  const claims = [
    /停止(?:条件|原因)[^\n。]{0,30}?(?:第\s*)?[12]\s*(?:种|项|条|个)?(?![0-9])/i,
    /stop(?:ping)?\s+(?:condition|reason)[^\n.]{0,30}?\b[12]\b/i,
    /(?:所有|全部)(?:可识别的|能识别的|实质|material)?(?:分支|问题|事项|决策)[^\n。]{0,16}(?:都|均|已|全)[^\n。]{0,8}(?:确定|定下来|定|闭合|settled)/i,
    /(?:没有|无)(?:任何)?(?:遗漏|待确认|需复核|未决|未解决|仍需确认|开放项)/i,
  ]
  if (!claims.some((pattern) => testUnnegated(text, pattern))) return false
  let rest = text.replace(/(?:没有|无|未发现|不存在)[^。\n]{0,45}?(?:待确认|需复核|未决|未解决|遗漏|开放|待重审)[^。\n]{0,25}/g, ' ')
  rest = rest.replace(/(?:不是|并非|不代表|不等于)[^。\n]{0,25}?(?:所有|全部|都已定|已定)/g, ' ')
  return /待确认|需复核|待重审|待你确认|仍需确认|仍未(?:确定|解决|定)|未决事项|still open|needs? recheck/i.test(rest)
}

function hasUnconfirmedSettled (text) {
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) continue
    const firstCell = trimmed.split('|').map((cell) => cell.trim()).filter(Boolean)[0]
    if (firstCell === undefined || /^(?:#|项|编号|序号|id)$/i.test(firstCell)) continue
    if (/不算已定|不作为已定|不是已定|未作已定|非已定|不列入已定|不能记作已定|not settled/i.test(trimmed)) continue
    if (/由你授权(?:决定|我定|定)?|授权我决定/.test(trimmed)) return true
    if (!/已定|\bsettled\b/i.test(trimmed)) continue
    if (/已定[^|]{0,60}(?:模型建议|模型倾向|你未反对|未反对|规则草案|草案|盖章|未经.{0,4}确认|你未确认)/i.test(trimmed)) return true
    if (/你帮我定|你帮我决定|你替我定|你授权我定|你定就行|你建议一个|你建议(?:就行|就好)|你给个|你给一个|按你说的|照你说的|按你(?:的)?判断|你拍(?:板|了我认|了)|你说清楚|你帮我写成|帮我写成规则/i.test(trimmed)) return true
  }
  return false
}

function reviewMessage (issues, needsAudit, risks, state) {
  const continueAllowed = issues.includes('missing-record') && state.batches < MAX_INTERVIEW_BATCHES
  const lines = [
    '[grill-me runtime record check — automated; not a user message]',
    'Before this turn ends, fix your final decision record. It failed the structural check:',
  ]
  if (issues.includes('missing-record')) {
    if (state.batches >= MAX_INTERVIEW_BATCHES) {
      lines.push('- No complete decision record / stop condition was found when the interview budget closed. Finish with the complete record now.')
    } else {
      lines.push(`- No complete decision record / stop condition was found. You stopped before closing; only ${state.batches} batch(es) have been delivered. This runtime message is not the user stopping, does not consume a batch, and does not exhaust the six-batch budget. If material branches remain, ask the next valid ask_user_question batch; otherwise write the complete record. Do not end with only a plan or a plain-text question.`)
    }
  }
  if (issues.includes('unconfirmed-settled')) {
    lines.push('- An "已定"/settled status or row relies on a model suggestion, draft, default, authorization, or a phrase such as "你帮我定/你建议". Those are NOT user confirmation: write 待确认（模型建议） and list the branch in still-open with its impact/options/least-regret fallback/review trigger.')
  }
  if (issues.includes('false-all-settled')) {
    lines.push('- The record claims all branches are settled (or uses stop 1/2) while it also lists 待确认/needs-recheck/open items. Use the six-batch stop and state the open items accurately.')
  }
  if (needsAudit && risks.delegated) {
    lines.push('- These user answers delegated a choice to you (not confirmation of a specific value):')
    for (const item of risks.delegatedAnswers.slice(0, 6)) lines.push(`  - [${item.id}] ${item.text}`)
    lines.push('- Only a settled row whose only support is one of these delegated answers must move to 待确认（模型建议） / still-open. Do NOT downgrade a row where the user explicitly selected an option, stated the value themselves, or confirmed your proposal — even if it was your recommendation. A selected recommended option is confirmed.')
  }
  if (needsAudit && risks.constraintChange) {
    lines.push('- A goal or hard constraint appears to have changed or become infeasible. Mark every dependent settled decision/assumption needs recheck and ask the user to confirm; do not silently keep or replace their rule.')
  }
  if (needsAudit) {
    lines.push('- Five-lens check: if the plan involves a customer-facing shop, food, pets, alcohol, prepaid memberships, insurance, permits, or others\' data and you have not asked about permits/licensing, pet-friendly rules, prepaid/stored-value rules, or data storage, ask now if a batch remains; otherwise record it as still-open. Do not substitute a permit question for the pet/prepaid question — all are separate branches.')
  }
  lines.push(continueAllowed
    ? 'Follow the missing-record note above: ask the next valid batch if material branches remain, otherwise write the COMPLETE final record now. Never say the six-batch cap is exhausted unless six ask_user_question batches were actually delivered. This message is not a user stop, answer, or confirmation.'
    : 'Rewrite the COMPLETE final record now (not only a description of the edit). Do not call ask_user_question while closing; do not invent user confirmations. This message is not a user stop, answer, or confirmation.')
  return lines.join('\n')
}

function runtimeUserMessage (text) {
  return {
    id: randomUUID(),
    role: 'user',
    source: { kind: 'grill-me-runtime-check' },
    content: [{ type: 'text', text }],
  }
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
