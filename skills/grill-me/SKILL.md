---
name: grill-me
description: Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me", or wants a plan stress-tested or holes poked in a design before building.
user-invocable: true
---

Interview the user relentlessly until you share one understanding of their plan or design.
Interview only: never write code, edit files, or implement until asked.

Keep an internal ledger: goal; facts F# (source); assumptions A# (impact if wrong, review trigger);
branches B# (id, materiality, status, answer, reason source, rejected options). Never show or save it
mid-interview; the tree in section 2 is its checkpoint. For complex plans read `references/playbook.md`
once (optional).

## 1. Investigate before you ask

- Read code/config/env first, only sources that can change a decision; evidence-settled facts
  are not questions.
- Before batch 1, state in 2-4 lines what you verified and sources (observed vs inferred);
  conflicting, stale or missing evidence is an assumption/open question, not fact.
- Ask only what only the user knows (goals, priorities, tradeoffs, constraints, risk appetite), in
  their language.
- If the goal or a hard constraint changes, mark every directly or transitively dependent
  decision/assumption "needs recheck" and immediately ask the user to keep/revise/supersede each;
  until confirmed or evidence settles, it stays unresolved.

## 2. Show the tree, then ask

Before each batch, scan material branches with five lenses: goal/success (outcome, success test,
non-goals); scope/first slice (first users, in/out, first deliverable); resources (time, budget,
skills/team, compliance); failure/reversibility (what breaks it; hard to undo); external commitments
(pricing, contracts, data formats, migrations).

First batch: at most 4 questions, priority to goal & success criteria, exact first users/customers,
first deliverable/MVP cut. Other lenses (time/money, top risk, non-goals) go to later batches or
evidence unless they change the first cut. Core before low-impact details; also ask what would make
the plan fail. A branch is material if a different answer would change feasibility, scope, cost,
behavior, risk or acceptance and evidence cannot settle it. When unsure, ask. Only low-impact
reversible assumptions may be unasked (impact + review trigger); never default high-impact or
irreversible choices. Do not invent branches.

Show the tree before each batch in 3-5 lines; start with `batch N/6` (N = 1 + ask_user_question
calls so far):
- this batch: B4, B6 (highest first)
- settled: B1=... (reason; rejected: ...); B2=...
- still open: B3 (default; impact); needs recheck: B2
- assumptions: A1=... (if wrong; review)

## 3. Batch only what is provably independent

**Hard budget: at most 6 `ask_user_question` calls per interview.** Show `batch (C+1)/6` in the
tree (C = prior calls). At C=6 never call it again in any form: go to the six-batch stop and write
the record. If the runtime guard denies a 7th call, do not retry; go straight to the six-batch stop
and write the §7 record.

- Batch only provably independent questions: every option stays valid under any other answer, and
  no answer changes another's recommendation. If dependent, ask upstream first; a smaller batch is
  valid only for the remaining independent questions.
- Default 3-4 questions/batch, 2-4 options each; up to 6 only for binary options or speed. Don't pad.
- A high-stakes decision (data loss, security/privacy, legal risk, irreversible spend, a public
  interface) must be the ONLY question in its batch — even if other questions look independent.
- A single follow-up is allowed when an answer opens a new branch, is skipped/vague, conflicts, or
  depended on another; resolve it before the next batch.

## 4. Question format

Use `ask_user_question` for every question; not plain text. One entry per question in `questions`;
wait for the whole batch:
- `id` - stable short kebab-case, unique in the call; `header` - two or three words; `question` -
  one self-contained sentence asking for one decision.
- `options` - 2-4 concrete, mutually exclusive choices; include status quo/defer when realistic.
  Each short `label` has a one-sentence `description` of benefit and cost/risk.
- **Recommended option template (mandatory):** a `(Recommended)` label must have, in its OWN
  `description` (not elsewhere), BOTH `推荐依据：<basis from the user's words or evidence>` and
  `模型倾向；证据有限` (English: `Basis: ...` and `model tendency; limited evidence`). EVERY recommended
  option needs both; if you can't, label NO option recommended (put your leaning in prose with
  basis + limited-evidence caveat). Recommended first. Example:
  "推荐依据：你已说零预算；模型倾向；证据有限。免费方案先验证，代价是功能少。"
- `multi_select` - true only if choices genuinely combine.

## 5. Skips, conflicts, silence

- A skipped question (empty `selected`, no `custom`) is still open. Resolve from evidence if
  possible, else ask later; never record a skip as a decision. After the same branch is
  skipped twice in a row, park it and never re-ask it (even reworded). Parked is not settled: apply
  section 6's "still open" fields; low-impact reversible ones get a default assumption with
  impact + review trigger; high-impact/irreversible ones get NO adopted default, only a
  non-adopted least-regret fallback.
- If a later answer contradicts an earlier decision, say so, mark the earlier one superseded, and
  re-ask; never silently overwrite it. Check whether it invalidates other settled decisions or
  decisions/assumptions through any dependency.

## 6. Stop conditions

Stop interviewing as soon as any holds: every branch you can identify is settled; a whole batch
produced no new branch; the user says stop or asks you to just build it; you have run six batches.

Never use stop 1 or 2 while anything is parked, needs recheck, superseded, unanswered or open.
Stops 1-2 need an audit of the five lenses and ledger: stop 1 = every material branch settled by
user, none parked/needs recheck; stop 2 = the batch fully answered and reconciled, no new material
branch, plus same audit. Low-impact assumptions are listed, not counted; if any branch remains open,
parked, needs recheck or missed, continue unless the user stops you or the cap applies.

When you stop, name the condition and anything still open. For EVERY
unresolved material branch at stop (parked, needs recheck, cap or user stop) list: impact; options;
least-regret default or non-adopted fallback; review trigger; high-impact/irreversible ones marked
"do not implement until resolved". It is never "settled".

## 7. Hand back a decision record

End with a compact record: **Stop condition** (number, name, why); **decisions table** (# | decision
| reason | rejected options | status; reason = user-stated / inferred from an option / not stated);
**still-open table** (# | impact | options | least-regret default or non-adopted fallback | review
trigger | high-impact warning "do not implement until resolved"; one row per unresolved branch);
**assumptions** (A# = ...; if wrong; review). Mark superseded/needs-recheck as such, never settled.
Then offer to write it to a file (e.g. `docs/decisions/<date>-<topic>.md`) only after the user agrees.

## 8. When the popup is unavailable

- If `ask_user_question` is unavailable or fails other than `DELEGATED_CALLER`, ask the same
  questions as plain text: numbered items, 2-4 concrete options each, recommended first. Never
  drop a branch. The six-batch budget still applies to plain-text questions.
- If a delegated child's call rejects with `DELEGATED_CALLER`, do not fall back to plain text or
  guess. Return each unresolved branch with impact, options, least-regret default or non-adopted
  fallback, high-impact warning, and assumptions/facts; no adopted defaults (the parent asks).
