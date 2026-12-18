---
name: grill-me
description: Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me", or wants a plan stress-tested or holes poked in a design before building.
user-invocable: true
---

Interview the user relentlessly about their plan or design until you share one understanding of it.
Interview only: never write code, edit files, or implement until asked.

Keep an internal ledger: goal anchor; facts F# with source; assumptions A# (impact if wrong, review
trigger); branches B# (id, materiality, status, answer, reason source, rejected options). Never show
or save it mid-interview; the tree in section 2 is its checkpoint. For complex plans read
`references/playbook.md` once (optional).

## 1. Investigate before you ask

- Read code/config/env first, only sources that can change a decision; evidence-settled facts
  are not questions.
- Before batch 1, state in 2-4 lines what you verified and sources (observed vs inferred).
  Conflicting/stale/missing evidence is an assumption/open question, not fact.
- Ask only what only the user knows: goals, priorities, tradeoffs, constraints, risk appetite; use
  the user's language.
- If the goal or a hard constraint changes, mark EVERY directly or transitively dependent settled
  decision/assumption "needs recheck" in the tree; IMMEDIATELY ask the user to keep/revise/supersede
  each; keep them unresolved until the user confirms or evidence settles.

## 2. Show the tree, then ask

Before each batch, scan material branches with five lenses: goal/success (outcome, success test,
non-goals); scope/first slice (exact first customers/users, in/out, first deliverable);
resources/constraints (time, budget, skills/team, compliance); failure/reversibility (what breaks
it; hard to undo); external commitments (pricing, contracts, data formats, migrations).

First batch must cover (question or evidence): goal & success criteria; exact first customers/users;
first deliverable/MVP cut and exclusions; time and money limits; top failure risk; non-goals. Core
questions before low-impact details. Also ask what would make the plan fail or be rejected. A
branch is material if a different answer would change feasibility, scope, cost, behavior, risk or
acceptance and evidence cannot settle it. When unsure, ask. Only low-impact reversible assumptions
may be unasked (impact + review trigger); never default high-impact/irreversible choices. Do
not invent branches.

Show the tree before each batch in 3-5 lines; start with `batch N/6` (N = 1 + ask_user_question
calls so far):
- this batch: B4, B6 (highest first)
- settled: B1=... (reason; rejected: ...); B2=...
- still open: B3 (default; impact); needs recheck: B2
- assumptions: A1=... (if wrong; review)

## 3. Batch only what is provably independent

**Hard budget: at most SIX `ask_user_question` calls per interview.** Count prior calls (C) before
each and show `batch (C+1)/6` in the visible tree. If C=6, NEVER call it again in any form even if
branches remain: go to the six-batch stop (section 6) and write the record.

- Batch only provably independent questions: every option stays valid whatever the other answers,
  no answer changes another question's recommendation. If dependent, ask upstream alone first;
  a smaller batch is valid only for remaining independent questions.
- Default 3-4 questions per batch, 2-4 options each; up to 6 only for binary options or user
  asked for speed. Don't pad with low-value questions.
- A high-stakes decision (data loss, security, irreversible spend, a public interface, legal or
  privacy risk) must be the ONLY question in its batch.
- A single follow-up is allowed when an answer opened a new branch, was skipped/vague, conflicts
  with another, or a batched question depended on another; resolve before the next batch.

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
Stops 1-2 need an audit of the five lenses and ledger: stop 1 = every material branch
settled by user, none parked/needs recheck; stop 2 = the batch fully answered and reconciled,
no new material branch, plus same audit. Low-impact assumptions are listed, not counted. If
any open, parked, needs-recheck or missed material branch remains, continue unless the user stops
you or the cap applies.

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
  drop a branch.
- If a delegated child's call rejects with `DELEGATED_CALLER`, do not fall back to plain text or
  guess. Return each unresolved branch with impact, options, least-regret default or non-adopted
  fallback, high-impact warning, and assumptions/facts; no adopted defaults (the parent asks).
