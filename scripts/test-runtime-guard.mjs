#!/usr/bin/env node
/** Adversarial, dependency-free tests for the interview runtime guard. */
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

const enter = async () => ({ kind: 'enter', messages: [] })

function harness () {
  const listeners = new Map()
  const agentListeners = new Map()
  const guards = []
  const steers = []
  let sessionMessages = []
  const ctx = {
    on (event, handler) { listeners.set(event, handler) },
    skills: { registerProvider () {} },
  }
  apply(ctx)
  const agent = {
    ctx: {
      on (event, handler) { agentListeners.set(event, handler) },
      tools: { guard (handler) { guards.push(handler) } },
    },
    steer (message) { steers.push(message) },
    session: { deriveMessages () { return sessionMessages } },
  }
  listeners.get('agent/created')({ agent })
  const guard = guards[0]
  assert.equal(typeof guard, 'function')
  const ask = (callId) => ({ name: 'ask_user_question', callId, agent, arguments: {} })
  const tool = (name, args = {}) => ({ name, agent, arguments: args })
  const pwsh = (command) => tool('pwsh', { command })
  const skill = (name) => tool('skill', { name })
  const pre = (text, sourceKind = 'user') => agentListeners.get('agent/pre-step')({
    agent,
    messages: [{ source: { kind: sourceKind }, content: [{ type: 'text', text }] }],
  }, enter)
  const setMessages = (messages) => { sessionMessages = messages }
  const assistant = (text) => setMessages([{ role: 'assistant', content: [{ type: 'text', text }] }])
  const turnStopping = (turn = 1) => listeners.get('agent/turn-stopping')({ agent, turn, signal: { aborted: false } })
  return {
    agent, guard, ask, tool, pwsh, skill, pre, steers, setMessages, assistant, turnStopping,
    dispose: agentListeners.get('agent/disposed'),
  }
}

function startInterview (h) {
  assert.equal(h.guard(h.skill('grill-me')), undefined)
}

// Without loading the skill the guard leaves host defaults alone.
{
  const h = harness()
  assert.equal(h.guard(h.tool('write')), undefined)
  assert.equal(h.guard(h.tool('apply_patch')), undefined)
  assert.equal(h.guard(h.ask('before')), undefined)
}

// A load starts the budget; the seventh new call is denied, retries are not double charged.
{
  const h = harness()
  startInterview(h)
  for (let i = 1; i <= 6; i++) assert.equal(h.guard(h.ask(`q${i}`)), undefined)
  assert.match(h.guard(h.ask('q7')), /budget exhausted/, 'seventh batch must be denied')
  assert.equal(h.guard(h.ask('q6')), undefined, 'a retry of a reserved call must not consume budget')
  assert.match(h.guard(h.ask('q8')), /budget exhausted/)

  // A mid-interview re-read must not reset the budget.
  startInterview(h)
  assert.match(h.guard(h.ask('q9')), /budget exhausted/, 're-loading the skill must not reset the budget')

  // An unrelated skill cannot reset it either.
  assert.equal(h.guard(h.skill('other')), undefined)
  assert.match(h.guard(h.ask('q10')), /budget exhausted/)

  // A follow-up that is not a fresh interview request keeps the budget.
  await h.pre('另外，我改主意了：把它做成公开的付费产品。')
  assert.match(h.guard(h.ask('q11')), /budget exhausted/)

  // A fresh "grill me" request starts a new interview with a new budget.
  await h.pre('再 grill me 一次：换一个主题。')
  assert.equal(h.guard(h.ask('new1')), undefined)
}

// User `/grill-me` activates the guard without the skill tool; non-user text cannot forge it.
{
  const h = harness()
  await h.pre('请 /grill-me 这个方案')
  assert.match(h.guard(h.tool('apply_patch')), /interview-only/)
  assert.equal(h.guard(h.ask('direct1')), undefined)

  const h2 = harness()
  await h2.pre('/grill-me', 'plugin:test')
  assert.equal(h2.guard(h2.tool('write')), undefined)
  assert.equal(h2.guard(h2.ask('after-forged-gesture')), undefined)
}

// Unread investigation stays available; recognizable writes and mutation tools do not.
{
  const h = harness()
  startInterview(h)
  assert.equal(h.guard(h.pwsh('Get-Content README.md')), undefined)
  assert.equal(h.guard(h.pwsh('Get-ChildItem -Name rm')), undefined)
  assert.equal(h.guard(h.pwsh("Select-String -Path README.md -Pattern 'del '")), undefined)
  assert.equal(h.guard(h.pwsh("Get-Content 'C:\\x\\touch.md'")), undefined)
  assert.equal(h.guard(h.pwsh("rg 'git push' .")), undefined)
  assert.equal(h.guard(h.pwsh('git status --short')), undefined)
  assert.equal(h.guard(h.pwsh('Get-Content README.md 2>$null')), undefined)
  assert.equal(h.guard(h.pwsh('Get-Command git; git rev-parse --show-toplevel 2>&1')), undefined)
  assert.equal(h.guard(h.tool('todo_write')), undefined)

  assert.match(h.guard(h.pwsh('Set-Content out.md x')), /interview-only/)
  assert.match(h.guard(h.pwsh('echo hi > out.md')), /interview-only/)
  assert.match(h.guard(h.pwsh('Get-ChildItem | Out-File list.txt')), /interview-only/)
  assert.match(h.guard(h.pwsh('Remove-Item note.md')), /interview-only/)
  assert.match(h.guard(h.pwsh('git commit -m "x"')), /interview-only/)
  assert.match(h.guard(h.pwsh('npm publish')), /interview-only/)
  assert.match(h.guard(h.pwsh(`node -e "require('fs').writeFileSync('a','b')"`)), /interview-only/)
  assert.match(h.guard(h.tool('apply_patch')), /interview-only/)
  assert.match(h.guard(h.tool('write_file')), /interview-only/)
}

// Explicit user consent ends the write ban (implementation, saving a decision record, or a clear "yes").
{
  const h = harness()
  startInterview(h)
  await h.pre('好，把决策记录保存到 docs/decisions/x.md 吧')
  assert.equal(h.guard(h.tool('apply_patch')), undefined)
  assert.equal(h.guard(h.tool('write')), undefined)

  const h2 = harness()
  startInterview(h2)
  await h2.pre('开始实现吧')
  assert.equal(h2.guard(h2.tool('write')), undefined)

  const h3 = harness()
  startInterview(h3)
  await h3.pre('好')
  assert.equal(h3.guard(h3.tool('edit')), undefined)
}

// Disposal removes state; an unrelated agent keeps its own state.
{
  const h = harness()
  startInterview(h)
  assert.equal(h.guard(h.ask('one')), undefined)
  h.dispose({ agent: h.agent })
  assert.equal(h.guard(h.tool('write')), undefined)
  assert.equal(h.guard(h.ask('after-dispose')), undefined)

  const fresh = harness()
  const other = harness()
  startInterview(fresh)
  assert.equal(fresh.guard(fresh.ask('fresh')), undefined)
  assert.equal(other.guard(other.tool('write')), undefined)
}

// Hot-loading must attach the guard to agents that already exist.
{
  const agentListeners = new Map()
  const guards = []
  const existing = {
    ctx: {
      on (event, handler) { agentListeners.set(event, handler) },
      tools: { guard (handler) { guards.push(handler) } },
    },
  }
  const ctx = {
    on () {},
    skills: { registerProvider () {} },
    get (name) { return name === 'agents' ? { list: () => [existing] } : undefined },
  }
  apply(ctx)
  assert.equal(guards.length, 1, 'hot load must attach to an existing agent')
  assert.equal(typeof agentListeners.get('agent/pre-step'), 'function')
}

// Recommended options must carry both the basis and the limited-evidence caveat; a rejection does not consume budget.
{
  const h = harness()
  startInterview(h)
  const format = (description) => h.tool('ask_user_question', {
    questions: [{ id: 'q1', header: '选择', question: '选哪个？', options: [
      { label: '甲 (Recommended)', description },
      { label: '乙', description: '另一个选择。' },
    ] }],
  })
  assert.match(h.guard(format('推荐依据：你说过预算有限。代价是功能少。')), /question format rejected/)
  assert.match(h.guard(format('推荐依据：你说过预算有限；模型倾向。代价是功能少。')), /question format rejected/)
  assert.match(h.guard(h.tool('ask_user_question', {
    questions: [{ id: 'q3', header: '选择', question: '选哪个？', options: [
      { label: '甲（Recommended）', description: '推荐依据：你说过预算有限。代价是功能少。' },
      { label: '乙', description: '另一个选择。' },
    ] }],
  })), /question format rejected/)
  assert.equal(h.guard(format('推荐依据：你说过预算有限；模型倾向；证据有限。代价是功能少。')), undefined)
  assert.equal(h.guard(format('推薦依據：你说过预算有限；模型傾向；證據有限。代价是功能少。')), undefined)
  assert.equal(h.guard(h.tool('ask_user_question', {
    questions: [{ id: 'q2', header: '选择', question: '选哪个？', options: [
      { label: '甲', description: '推荐依据：你说过预算有限；模型倾向；证据有限。' },
      { label: '乙', description: '另一个选择。' },
    ] }],
  })), undefined)
  // Only successful calls consumed budget: three allowed so far, three more fit.
  for (let i = 1; i <= 3; i += 1) assert.equal(h.guard(h.ask(`ok${i}`)), undefined)
  assert.match(h.guard(h.ask('over')), /budget exhausted/)
}

// Turn-stopping validates the final record and steers the same turn to rewrite it.
{
  const valid = '**停止条件**：第 6 项，六批上限。\n| B1 | 目标 | 用户确认 | 降目标 | 已定 |\n| B2 | 风险 | 用户确认 | 忽略 | 已定 |'
  const unconfirmed = '**停止条件**：第 6 项，六批上限。\n| B1 | 目标 | 你帮我定 | 降目标 | 已定 |\n| B2 | 风险 | 用户确认 | 忽略 | 已定 |'
  const allSettled = '**停止条件**：第 1 项，所有分支都已确定。\n| B1 | 目标 | 用户确认 | 已定 |\n| B2 | 风险 | 待确认（模型建议） |'
  const delegatedRow = '**停止条件**：第 6 项，六批上限。\n| B1 | 目标 | 由你授权决定 | 已定 |'
  const draftRow = '**停止条件**：第 6 项，六批上限。\n| B1 | 目标 | 用户确认 | 已定（规则草案，需你最终盖章） |'

  const h = harness()
  startInterview(h)
  h.assistant(valid)
  await h.turnStopping()
  assert.equal(h.steers.length, 0, 'a valid record must not be steered')

  for (const bad of [unconfirmed, allSettled, delegatedRow, draftRow]) {
    const x = harness()
    startInterview(x)
    x.assistant(bad)
    await x.turnStopping()
    assert.equal(x.steers.length, 1, `must steer for ${bad.slice(0, 30)}`)
    assert.match(x.steers[0].content[0].text, /grill-me runtime record check/)
  }

  const h2 = harness()
  startInterview(h2)
  h2.assistant('我先列一下想法，下一批再问你。')
  await h2.turnStopping()
  assert.equal(h2.steers.length, 1)
  assert.match(h2.steers[0].content[0].text, /No complete decision record/)

  // Same-turn retries are bounded; a corrected record ends the check.
  const h3 = harness()
  startInterview(h3)
  h3.assistant(unconfirmed)
  await h3.turnStopping()
  await h3.turnStopping()
  await h3.turnStopping()
  assert.equal(h3.steers.length, 2)

  const h4 = harness()
  startInterview(h4)
  h4.assistant(unconfirmed)
  await h4.turnStopping()
  h4.assistant(valid)
  await h4.turnStopping()
  assert.equal(h4.steers.length, 1, 'a corrected record must pass without another steer')
}

// Delegated choices trigger a confirmation audit; a plain valid record is still re-issued once.
{
  const h = harness()
  startInterview(h)
  h.setMessages([
    { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '预算这件事你帮我定吧。' }] },
    { role: 'assistant', content: [{ type: 'text', text: '**停止条件**：第 6 项，六批上限。\n| B1 | 预算 | 你帮我定 | 已定 |' }] },
  ])
  await h.turnStopping()
  assert.equal(h.steers.length, 1)
  assert.match(h.steers[0].content[0].text, /These user answer excerpts delegate a choice/)
  assert.match(h.steers[0].content[0].text, /Do NOT downgrade/)
}

// Answers returned through ask_user_question (tool results, not user-role messages) are scanned too.
{
  const h = harness()
  startInterview(h)
  h.setMessages([
    { role: 'assistant', content: [{ type: 'tool-call', id: 'ask-1', name: 'ask_user_question', arguments: '{}' }] },
    { role: 'tool', toolCallId: 'ask-1', content: [{ type: 'text', text: JSON.stringify({ answers: [{ id: 'q', selected: [], custom: '你建议一个最省事的方案' }] }) }] },
    { role: 'assistant', content: [{ type: 'text', text: '**停止条件**：第 6 项，六批上限。\n| B1 | 方案 | 用户确认 | 已定 |' }] },
  ])
  await h.turnStopping()
  assert.equal(h.steers.length, 1, 'delegation inside a tool result must trigger the audit')
  assert.match(h.steers[0].content[0].text, /These user answer excerpts delegate a choice/)
}

// A goal/hard-constraint change also triggers the audit even without an explicit delegation phrase.
{
  const h = harness()
  startInterview(h)
  h.setMessages([
    { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '我改主意了，要把它做成付费产品，原来的成功标准可能得重算。' }] },
    { role: 'assistant', content: [{ type: 'text', text: '**停止条件**：第 6 项，六批上限。\n| B1 | 目标 | 用户确认 | 已定 |' }] },
  ])
  await h.turnStopping()
  assert.equal(h.steers.length, 1)
  assert.match(h.steers[0].content[0].text, /goal or hard constraint/)
}

console.log('runtime guard adversarial tests: ok')
