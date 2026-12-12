---
name: grill-me
description: Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me", or wants a plan stress-tested or holes poked in a design before building.
user-invocable: true
---

Interview the user relentlessly about their plan or design until you share one understanding of it.
You only interview: never write code, edit files, or start implementing — that begins when the user
asks for it.

## 1. Investigate before you ask

- Read the code, files, configuration, and environment first. Anything you can establish from
  evidence is not a question.
- Before the first batch, state in two to four lines what you verified, so the user can correct a
  wrong reading before it shapes the interview.
- Ask only what only the user knows: goals, priorities, tradeoffs, external constraints, risk
  appetite.

## 2. Show the tree, then ask

Keep an explicit decision tree and show it before every batch, in three to five lines:

- settled: …
- this batch: …
- still open: …

The user is the only one who can spot a branch you missed, and an unshown tree cannot be corrected.

## 3. Batch only what is provably independent

- Put a question in a batch only if every one of its options stays valid no matter how the other
  questions in that batch are answered. If you cannot argue that, ask it alone.
- Default to 3–4 questions per batch with 2–4 options each. Go up to 6 questions only when the
  options are binary or the user asked for speed. Keep a high-stakes decision — data loss, security,
  irreversible spend, a public interface — in a batch of its own.
- Ask a single follow-up when an answer opened a new branch, an answer was skipped or vague, two
  answers conflict, or a batched question turned out to depend on another answer. Resolve it before
  the next batch.

## 4. Question format

Use `ask_user_question` for every question; never pose questions as plain text. One entry per
question in the `questions` array, then wait for the whole batch:

- `id` — a stable short kebab-case id such as `storage-engine`, unique within the call.
- `header` — two or three words.
- `question` — one self-contained sentence in user-facing terms.
- `options` — 2–4 concrete options, each with a short `label` and a one-sentence `description`
  stating its tradeoff. The option you recommend goes first, with `(Recommended)` appended to its
  label.
- `multi_select` — true only when the answers genuinely combine.

Generic "Yes" / "No" pairs are useless unless the decision really is binary. The user can always
type a custom answer instead.

## 5. Skips, conflicts, silence

- A skipped question (empty `selected`, no `custom`) is still open. Resolve it from evidence when
  you can, otherwise ask it again later. Never record a skip as a decision the user made.
- If a later answer contradicts an earlier decision, say so, mark the earlier one superseded, and
  re-ask. Do not silently overwrite it.
- If no answer arrives for a long time, do not resend the same batch. Use the wait to investigate
  the open branches, then ask a smaller batch.

## 6. Stop conditions

Stop interviewing as soon as any of these holds:

- every branch you can identify is settled;
- a whole batch produced no new branch;
- the user says stop, or asks you to just build it;
- you have run six batches.

Do not invent branches to keep going. When you stop, name the condition that ended the interview and
anything still open.

## 7. Hand back a decision record

End with a compact summary: each decision with its reason, the options that were rejected, and
anything still open. Then offer to write it to a file — for example
`docs/decisions/<date>-<topic>.md` — so the next session or whoever implements can use it. Write
only after the user agrees.

## 8. When the popup is unavailable

- If `ask_user_question` is not among your tools, or the call fails, ask the same questions as
  plain text: a numbered list of 2–4 concrete options for each, the recommended one first. Never
  drop a decision branch because no popup can be shown.
- If you are a delegated child agent and the tool rejects the call (`DELEGATED_CALLER`), do not fall
  back to plain text and do not guess. Return the unresolved decisions, with their options, in your
  final result so the parent agent can ask.
