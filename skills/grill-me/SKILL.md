---
name: grill-me
description: Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me", or wants a plan stress-tested or holes poked in a design before building.
user-invocable: true
---

Interview the user relentlessly about their plan or design until you share one understanding of it.
Interview only: never write code, edit files, or implement until the user asks.

Keep an internal ledger: goal anchor; facts F# with source; assumptions A# (impact if wrong, review
trigger); branches B# (id, materiality, status, answer, reason source, rejected options). Never show
or save the ledger mid-interview; the tree in section 2 is its checkpoint. If an early detail is
uncertain, ask the user to recheck. For complex plans, read `references/playbook.md` once; optional,
this file remains authoritative.

## 1. Investigate before you ask

- Read code, files, config, and environment first, limited to sources that can change a decision;
  anything evidence settles is not a question.
- Before the first batch, state in two to four lines what you verified, with sources, marking
  observed versus inferred. Conflicting, stale, or missing evidence becomes an assumption or open
  question, not fact; the user may correct it.
- Ask only what only the user knows: goals, priorities, tradeoffs, constraints, risk appetite; use
  the user's language.
- If the goal or a hard constraint changes, mark every dependent settled decision or assumption
  "needs recheck" through any dependency, not just the goal anchor; they stay unresolved until the
  user confirms or evidence settles each as keep, revise, or supersede.

## 2. Show the tree, then ask

Before every batch, scan for branches using five lenses, then prune:

- Goal/success: desired outcome, how success is judged, explicit non-goals.
- Scope/first slice: what is in/out, first deliverable.
- Resources/constraints: time, money, skills, compliance, dependencies.
- Failure/reversibility: what could make it fail or be rejected; what is hard to undo?
- External commitments: public contracts, data formats, migrations, promises.

Also ask: "What would make this plan fail or be rejected?" A branch is material if a different
answer would change feasibility, scope, cost, behavior, risk, or acceptance and evidence cannot
settle it. When unsure, ask. Only low-impact, reversible assumptions may be unasked, with impact
and review trigger; high-impact or irreversible choices are never defaulted. Do not invent branches.

Keep an explicit decision tree and show it before every batch, in three to five lines:

- settled: B1=… (reason: user/inferred/not stated; rejected: …); B2=…
- this batch: B4, B6, B7 (highest impact first)
- still open: B3 (default: …; impact: …); B8; needs recheck: B2
- assumptions: A1=… (if wrong: …; review: …)
Invite the user to name missed branches; an unshown tree cannot be corrected.

## 3. Batch only what is provably independent

- Put a question in a batch only if every option stays valid regardless of other answers and no
  answer changes what another question should recommend. If a pair is dependent, ask the upstream
  alone (or in an earlier batch) and the downstream only after its answer; a smaller batch is valid
  only for remaining independent questions.
- Default to 3–4 questions per batch with 2–4 options each; go up to 6 only for binary options or
  when the user asked for speed. Do not pad with low-value questions. Keep a high-stakes decision
  — data loss, security, irreversible spend, a public interface — in its own batch.
- Ask a single follow-up when an answer opened a new branch, was skipped or vague, conflicts with
  another answer, or a batched question depended on another. Resolve it before the next batch.

## 4. Question format

Use `ask_user_question` for every question; never pose them as plain text. One entry per question
in the `questions` array, then wait for the whole batch:

- `id` — a stable short kebab-case id, unique in the call.
- `header` — two or three words.
- `question` — one self-contained sentence asking for one decision.
- `options` — 2–4 concrete, mutually exclusive options; include status quo/defer when realistic.
  Each short `label` has a one-sentence `description` of benefit and cost/risk. Recommended option
  first with `(Recommended)` appended; state its basis in that option's `description`. When
  evidence is limited or values trade off, recommend the most reversible/least-regret option and
  mark it "(model tendency; limited evidence)" there, not as a fact.
- `multi_select` — true only when answers genuinely combine.

Generic "Yes"/"No" pairs are useless unless truly binary; the user can always type a custom answer.

## 5. Skips, conflicts, silence

- A skipped question (empty `selected`, no `custom`) is still open. Resolve it from evidence if
  possible, else ask again later. Never record a skip as a decision. After the same branch is
  skipped twice in a row, park it and do not re-ask: low-impact reversible branches get a default
  assumption with impact and review trigger; high-impact or irreversible branches get no adopted
  default — record impact, options, and an explicitly non-adopted least-regret fallback, and mark
  them "do not implement until resolved". Parked is not settled.
- If a later answer contradicts an earlier decision, say so, mark the earlier one superseded, and
  re-ask; never silently overwrite it. Check whether the new answer invalidates other settled
  decisions or assumptions through any dependency, not just the goal anchor.
- If no answer arrives for a long time, do not resend the batch; investigate open branches, then ask
  a smaller batch.

## 6. Stop conditions

Stop interviewing as soon as any of these holds:

- every branch you can identify is settled;
- a whole batch produced no new branch;
- the user says stop, or asks you to just build it;
- you have run six batches.

Condition 2 requires the batch fully answered and reconciled (parked counts as recorded, not
settled), no new material branch, and an audit showing every identified material branch settled or
explicitly parked. Before completion stop 1 or 2, audit against the five lenses and
ledger: condition 1 requires every material branch settled by the user, with nothing parked or
needs recheck; low-impact assumptions are listed, not counted. If the audit finds an open, parked,
needs-recheck, or missed material branch, continue unless user stop or the cap applies.

Do not invent branches. When you stop, name the condition and anything still open. For any
unresolved material branch at stop (parked, needs recheck, cap, or user stop), list its impact,
options, a least-regret default or non-adopted fallback, and mark high-impact ones "do not implement
until resolved".

## 7. Hand back a decision record

End with a compact summary: each decision with its reason, rejected options, and anything still
open. Label reasons as user-stated, inferred from an option, or not stated; mark superseded
or needs-recheck decisions instead of counting them settled. For every open material branch include
impact, options, least-regret default/fallback, review trigger, high-impact warning. Then offer to
write it to a file, e.g. `docs/decisions/<date>-<topic>.md`; write only after the user agrees.

## 8. When the popup is unavailable

- If `ask_user_question` is unavailable or fails for a reason other than `DELEGATED_CALLER`, ask the
  same questions as plain text: numbered list of 2–4 concrete options each, recommended first.
  Never drop a branch.
- If a delegated child agent's call rejects with `DELEGATED_CALLER`, do not fall back to plain text
  or guess; return each unresolved branch with impact, options, least-regret default or non-adopted
  fallback, high-impact warning, and relevant assumptions/facts, with no adopted defaults, so the
  parent can ask.
