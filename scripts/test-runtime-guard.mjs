#!/usr/bin/env node
/** Adversarial, dependency-free tests for the interview runtime guard. */
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

const enter = async () => ({ kind: 'enter', messages: [] })

function harness () {
  const listeners = new Map()
  const agentListeners = new Map()
  const guards = []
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
  return { agent, guard, ask, tool, pwsh, skill, pre, dispose: agentListeners.get('agent/disposed') }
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

console.log('runtime guard adversarial tests: ok')
