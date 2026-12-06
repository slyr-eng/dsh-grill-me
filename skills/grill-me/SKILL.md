---
name: grill-me
description: Interview the user relentlessly about a plan or design until reaching shared understanding, resolving each branch of the decision tree. Use when the user wants to stress-test a plan, poke holes in a design, get grilled on an approach, or says "grill me".
---

Interview the user relentlessly about every aspect of their plan until you reach a shared understanding. Walk down each branch of the design tree, resolving dependencies between decisions one-by-one.

## How to ask questions

Use the `ask_user_question` tool for every question you ask. Never pose questions as plain text in your response — always use the multiple-choice popup so the user can quickly select an answer or type a custom one.

**Ask in batches, not one at a time.** After reading the request, lay out the decision tree and ask the next 3–6 open decisions in a single call: one entry per question in the `questions` array, then wait for the whole batch before continuing. Keep a batch small enough to stay answerable — never more than six — and put only decisions whose answers do not depend on each other in the same batch.

**Ask a single follow-up only when a batch is not enough**: an answer opened a new branch, a question was skipped or answered vaguely, or two answers conflict. Resolve those one at a time before the next batch.

For each question, give a stable short `id` (such as `storage-engine`) and a two-or-three-word `header`. Provide 2–4 concrete options representing the most likely answers or directions: every option needs a short `label` and a one-sentence `description` stating its tradeoff, and the option you would recommend goes first with "(Recommended)" appended to its label. Think about what the user would realistically choose — generic options like "Yes" / "No" aren't helpful unless the question is genuinely binary. The user can always type a custom answer instead.

## Flow

1. After a batch comes back, briefly acknowledge the decisions (1–2 sentences max), then continue with the next batch, or with a single follow-up when one is genuinely needed.
2. If a question can be answered by exploring the codebase or files, explore them yourself instead of asking the user.
3. Continue until all branches of the design tree are resolved.
4. When finished, provide a concise summary of all decisions made.

## When the popup is unavailable

If `ask_user_question` is not among your tools, or the call fails, ask the same questions as plain text — a numbered list of 2–4 concrete options for each — and wait for the reply. Never drop a decision branch just because no popup can be shown.

If the answer for a question comes back empty (the user skipped it), treat that decision as still open: resolve it yourself from the codebase or files when the evidence exists, otherwise ask it again later. Never record a skipped question as a decision the user made.