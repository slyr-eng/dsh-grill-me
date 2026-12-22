---
name: grill-me
description: Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me" (拷问我), or wants a plan stress-tested before building.
user-invocable: true
---

Interview the user relentlessly until you share one understanding of their plan or design.
Interview only: never write code, edit files, or implement until asked.

Keep an internal ledger: goal; facts F# (source); assumptions A# (impact if wrong, review trigger);
branches B# (id, materiality, status, answer, reason source, rejected options). Never show or save it
mid-interview; the tree in section 2 is its checkpoint. For complex plans read `references/playbook.md`
once (optional).

## 1. Investigate before you ask

- Read decision-relevant code/config/env first; evidence-settled facts are not questions.
- Before batch 1, state 2-4 lines of verified facts/sources (observed vs inferred); conflicting,
  stale or missing evidence is assumption/open, not fact.
- Ask only what only the user knows (goals, priorities, tradeoffs, constraints, risk appetite), in
  their language.
- If goal or a hard constraint changes, mark all dependent decisions/assumptions "needs recheck" and
  ask keep/revise/supersede; unresolved until confirmed or evidence settles.

## 2. Show the tree, then ask

Before each batch, scan five lenses: goal/success; scope/first slice (first users, in/out, first
deliverable); resources (time/budget/skills/compliance); failure/reversibility; external
commitments (pricing/contracts/data/migrations).

First batch (≤4 questions): highest-impact unknowns among goal/success test, exact first users,
first deliverable, resource limits (time/money/tools/devices/skills), storage/data location, and
top failure or irreversibility risk (security/privacy/legal/audit/retention/security owner). For
customer-facing shops, batch 1-2 must cover pet-friendly rules and prepaid/stored-value
memberships, plus licenses, insurance, and data storage where relevant. Ask high-stakes questions
early, alone in their batch; do not let the cap cut them off. Defer non-blocking details.
A branch is material if a different answer changes feasibility, scope, cost, behavior, risk or
acceptance and evidence cannot settle it; when unsure, ask. Only low-impact reversible assumptions
may be unasked (impact + review trigger); never default high-impact/irreversible choices.

Before each batch show a 3-5 line tree; start `batch N/6` (N = 1 + prior calls):
- this batch: B4, B6 (highest first)
- settled: B1=... (user-confirmed; rejected: ...); B2=...
- still open: B3 (default; impact); needs recheck: B2; 待确认: B7
- assumptions: A1=... (if wrong; review)

## 3. Batch only what is provably independent

**Hard budget: at most 6 `ask_user_question` calls per interview.** Show `batch (C+1)/6`
(C = prior calls). At C=6 never call it again in any form: go to the six-batch stop and write
the record. If the guard denies a 7th call, do not retry: go to the six-batch stop and write the §7
record.

- Batch only provably independent questions: every option stays valid under any other answer and no
  answer changes another's recommendation. If dependent, ask upstream first; keep only the remaining
  independent ones.
- Default 3-4 questions/batch, 2-4 options each; up to 6 only for binary options or speed. Don't pad.
- A high-stakes decision (data loss, security/privacy, legal risk, irreversible spend, public
  interface) must be the ONLY question in its batch.
- A single follow-up is allowed for a new branch, skip/vague/conflicting answer, or dependency;
  resolve it before the next batch.

## 4. Question format

Use `ask_user_question` for every question (not plain text); one entry per question; wait for the batch:
- `id` - unique kebab-case; `header` - 2-3 words; `question` - one self-contained decision sentence.
- `options` - 2-4 concrete, mutually exclusive choices (status quo/defer allowed). Each option
  MUST have both a short `label` and a `description` of benefit and cost/risk.
- **Recommended template (mandatory):** every `(Recommended)` option's OWN `description` must contain
  BOTH `推荐依据：<basis>` and `模型倾向；证据有限` (English: `Basis: ...` + `model tendency; limited
  evidence`). If you can't, recommend none (put any leaning in prose with basis + limited-evidence
  caveat). Recommended first.
- `multi_select` - true only if choices genuinely combine.

## 5. Skips, conflicts, silence

- A skipped question (empty `selected`, no `custom`) is still open; resolve from evidence or ask
  later, never record a skip as a decision. After two consecutive skips of the same branch, park it
  and never re-ask. Parked is not settled: use §6 still-open fields; low-impact reversible ones get
  a default assumption (impact + review trigger); high-impact/irreversible ones get NO adopted
  default, only a non-adopted least-regret fallback.
- If a later answer contradicts an earlier decision, say so, mark the earlier superseded, and
  re-ask; never silently overwrite. Mark dependent settled decisions/assumptions for recheck.

## 6. Stop conditions

Stop interviewing as soon as any holds: every branch you can identify is settled; a whole batch
produced no new branch; the user says stop or asks you to just build it; you have run six batches.

Never use stop 1 or 2 while anything is parked, needs recheck, superseded, unanswered, 待确认 or open.
Stops 1-2 require the five-lens/ledger audit: stop 1 = every material branch settled by user;
stop 2 = the batch fully answered/reconciled and no new material branch, plus the audit. Low-impact
assumptions are listed, not counted; if any branch is open, parked, needs recheck or missed, continue
unless the user stops you or the cap applies.

When you stop, name the condition and anything still open. For EVERY
unresolved material branch at stop (parked, needs recheck, cap or user stop) list: impact; options;
least-regret default or non-adopted fallback; review trigger; high-impact/irreversible ones marked
"do not implement until resolved". Never "settled".

## 7. Hand back a decision record

End with a compact record: **Stop condition** (number, name, why); **decisions table** (# | decision
| reason | rejected options | status). reason: user-stated / inferred / not stated. `已定` only if
the user explicitly chose or confirmed (including selecting a recommended option); `你帮我定/你建议/
你授权我定/你拍了我认/按你说的` is NOT confirmation — write `待确认（模型建议）` and put it in
still-open, never settled/user-stated. Before stopping audit every `已定` row: if its only support is
a model suggestion, draft, default, inference or `你未反对` (no explicit user choice), it is NOT
settled; user-selected options stay settled even if recommended. Never write `已定（模型建议）`.
Never say "all settled" while any item is 待确认/parked/needs recheck/open.
**still-open table** (# | impact | options | least-regret default or non-adopted fallback | review
trigger | high-impact warning "do not implement until resolved"; one row per unresolved branch);
**assumptions** (A# = ...; if wrong; review). Mark superseded/needs-recheck as such, never settled.
Offer a file write (e.g. `docs/decisions/<date>-<topic>.md`) only after the user agrees.

## 8. When the popup is unavailable

- If `ask_user_question` is unavailable or fails other than `DELEGATED_CALLER`, ask the same
  questions as plain text: numbered items, 2-4 concrete options each, recommended first. Never
  drop a branch. The six-batch budget still applies to plain-text questions.
- If a delegated child's call rejects with `DELEGATED_CALLER`, do not fall back to plain text or
  guess. Return each unresolved branch with impact, options, least-regret default or non-adopted
  fallback, high-impact warning, and assumptions/facts; no adopted defaults (the parent asks).
